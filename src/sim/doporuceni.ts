// Doporučené rozmístění a nákup podle brífinku. Používá ho tlačítko „Připravit za mě“ i roboti.

import { podilyKoridoru } from './scenar';
import type { DruhBalicku, DruhJednotky, DruhNakupu, GameState } from './types';

export interface Misto {
  unitId: string;
  koridor: number;
  usek: number;
}

/** Úsek, kde jednotka u svého města obvykle stojí. Hráč vybírá jen město. */
export function obvyklyUsek(state: GameState, druh: DruhJednotky): number {
  if (druh === 'reb') return 0;
  return state.balance.mapa.pocetUseku - (druh === 'patriot' ? 1 : 2);
}

/** Patriot na hlavní směry, ostatní jednotky podle vah koridorů (D'Hondtovo rozdělení). */
export function doporuceneRozmisteni(state: GameState, usek?: number): Misto[] {
  const b = state.balance;
  const w = podilyKoridoru(b, state.brief.hlavniSmery);
  const pocet = w.map(() => 0);
  const out: Misto[] = [];
  for (const druh of [
    'patriot',
    'reb',
    'stredni',
    'protidronove',
    'zachytne',
    'mobilni',
  ] as const) {
    for (let i = 1; i <= b.jednotky[druh].pocet; i++) {
      let k = 0;
      let nej = -1;
      w.forEach((vaha, x) => {
        // dvě baterie Patriot v jednom městě by nechaly druhý hlavní směr bez ochrany
        const uzTam =
          druh === 'patriot' && out.some((m) => m.unitId.startsWith('patriot') && m.koridor === x);
        const h = uzTam ? 0 : vaha / (1 + (pocet[x] as number));
        if (h > nej) {
          nej = h;
          k = x;
        }
      });
      pocet[k] = (pocet[k] as number) + 1;
      out.push({
        unitId: `${druh}-${i}`,
        koridor: k,
        usek:
          druh === 'reb' || druh === 'patriot'
            ? obvyklyUsek(state, druh)
            : (usek ?? obvyklyUsek(state, druh)),
      });
    }
  }
  return out;
}

/**
 * Kolik munice koupit na dnešní noc. Strop je rovnoměrný díl rozpočtu, spodek čekaná spotřeba:
 * na pomalou skupinu počet výstřelů podle účinnosti, na proudovou jeden záchytný dron a k tomu
 * rakety. Munice navíc by zůstala ležet, ušetřené peníze jdou na úder do týlu.
 */
export function doporucenyNakup(state: GameState): Record<DruhNakupu, number> {
  const b = state.balance;
  const ceka = b.scenare[state.night - 1]?.ikony;
  if (!ceka) return { zachytne: 0, protidronove: 0 };
  let castka = state.budget / (b.casovani.pocetNoci - state.night + 1);
  const kup = (druh: DruhNakupu, spotreba: number): number => {
    const cena = b.jednotky[druh].cenaZasahu;
    const n = Math.min(Math.ceil(spotreba - state.stock[druh]), Math.floor(castka / cena));
    castka -= Math.max(0, n) * cena;
    return Math.max(0, n);
  };
  // záchytné drony napřed: na zneškodněný cíl vyjdou nejlevněji i proti proudovým dronům
  const zachytne = kup(
    'zachytne',
    (ceka.vrtulovy + ceka.navnada) / b.ucinnost.zachytne.vrtulovy + ceka.proudovy,
  );
  return {
    zachytne,
    protidronove: kup('protidronove', ceka.proudovy / b.ucinnost.protidronove.proudovy),
  };
}

/** Jednotky, které zůstaly v záloze, a města, kde je jich nejvíc potřeba. */
export function doplneniZalohy(state: GameState): Misto[] {
  const w = podilyKoridoru(state.balance, state.brief.hlavniSmery);
  const pocet = w.map((_, k) => state.units.filter((u) => u.koridor === k).length);
  return state.units
    .filter((u) => u.koridor === null && u.druh !== 'stihacka')
    .map((u) => {
      const potreba = w.map((vaha, k) => vaha / (1 + (pocet[k] as number)));
      const k = potreba.indexOf(Math.max(...potreba));
      pocet[k] = (pocet[k] as number) + 1;
      return { unitId: u.id, koridor: k, usek: obvyklyUsek(state, u.druh) };
    });
}

/**
 * Který balíček pomoci se hodí: Patriot, když by nezbyla ani jedna salva na každou balistickou
 * střelu příští noci. Jinak střely středního dosahu, dokud jich není dost na proudové drony
 * a řízené střely, které ještě přijdou; koupit se nedají. Pak záchytné drony.
 * Poslední noc vrací null, pomoc už nemá kam dorazit.
 */
export function doporucenaPomoc(state: GameState): DruhBalicku | null {
  const dalsi = state.balance.scenare.slice(state.night);
  if (!dalsi[0]) return null;
  const salva = state.balance.pomoc.balicky.patriot.strely;
  if (state.stock.patriot < dalsi[0].kusy.balisticka * salva) return 'patriot';
  const tezkych = dalsi.reduce((a, n) => a + n.ikony.proudovy + n.ikony.plocha, 0);
  return state.stock.stredni < tezkych ? 'stredni' : 'zachytne';
}
