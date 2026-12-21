// Doporučené rozmístění a nákup podle brífinku. Používá ho tlačítko „Připravit za mě“ i roboti.

import { podilyKoridoru } from './scenar';
import type { DruhNakupu, GameState } from './types';

export interface Misto {
  unitId: string;
  koridor: number;
  usek: number;
}

/** Patriot na hlavní směry, ostatní jednotky podle vah koridorů (D'Hondtovo rozdělení). */
export function doporuceneRozmisteni(state: GameState, usek = 2): Misto[] {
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
        usek: druh === 'reb' ? 0 : druh === 'patriot' ? b.mapa.pocetUseku - 1 : usek,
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
