// Pomocné součty nad stavem. Čistě čtecí funkce.

import { pocetCiluNadHranici } from './prikazy';
import type { GameState, NightStats } from './types';

/** Úspěšnost zneškodnění v % ve skutečných kusech, návnady se nepočítají. */
export function uspesnostNoci(s: NightStats): number {
  return s.kusuCelkem === 0 ? 100 : (100 * s.kusuZneskodneno) / s.kusuCelkem;
}

export interface Souhrn {
  kusuCelkem: number;
  kusuZneskodneno: number;
  uspesnost: number;
  mrtvi: number;
  zranenych: number;
  municeUSD: number;
  rozpocet: number;
  cileNad50: number;
  baliciku: number;
  kusuPomoci: number;
  kusuBezMunice: number;
}

export function souhrnHry(state: GameState): Souhrn {
  let kusuCelkem = 0;
  let kusuZneskodneno = 0;
  let mrtvi = 0;
  let zranenych = 0;
  let municeUSD = 0;
  let kusuPomoci = 0;
  let kusuBezMunice = 0;
  for (const s of state.history) {
    kusuCelkem += s.kusuCelkem;
    kusuZneskodneno += s.kusuZneskodneno;
    mrtvi += s.mrtvi;
    zranenych += s.zranenych;
    municeUSD += s.municeUSD;
    kusuPomoci += s.kusuPomoci;
    kusuBezMunice += s.kusuBezMunice;
  }
  return {
    kusuCelkem,
    kusuZneskodneno,
    uspesnost: kusuCelkem === 0 ? 100 : (100 * kusuZneskodneno) / kusuCelkem,
    mrtvi,
    zranenych,
    municeUSD,
    rozpocet: state.budget,
    cileNad50: pocetCiluNadHranici(state),
    baliciku: state.aid.delivered,
    kusuPomoci,
    kusuBezMunice,
  };
}
