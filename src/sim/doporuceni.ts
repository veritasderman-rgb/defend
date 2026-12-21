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
        const h = vaha / (1 + (pocet[x] as number));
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

/** Rovnoměrný díl rozpočtu na dnešní noc. Když letí proudové drony, jde většina na rakety. */
export function doporucenyNakup(state: GameState): Record<DruhNakupu, number> {
  const b = state.balance;
  const castka = state.budget / (b.casovani.pocetNoci - state.night + 1);
  const naRakety = state.brief.typy.includes('proudovy') ? castka * 0.6 : 0;
  const cenaR = b.jednotky.protidronove.cenaZasahu;
  const protidronove = Math.floor(naRakety / cenaR);
  return {
    protidronove,
    zachytne: Math.floor((castka - protidronove * cenaR) / b.jednotky.zachytne.cenaZasahu),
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
 * Který balíček pomoci se hodí na příští noc: Patriot, když by nezbyla ani jedna salva na každou
 * čekanou balistickou střelu, střely středního dosahu proti řízeným střelám, jinak záchytné drony.
 * Poslední noc vrací null, pomoc už nemá kam dorazit.
 */
export function doporucenaPomoc(state: GameState): DruhBalicku | null {
  const dalsi = state.balance.scenare[state.night];
  if (!dalsi) return null;
  const salva = state.balance.pomoc.balicky.patriot.strely;
  if (state.stock.patriot < dalsi.kusy.balisticka * salva) return 'patriot';
  if (state.stock.stredni < dalsi.kusy.plocha) return 'stredni';
  return 'zachytne';
}
