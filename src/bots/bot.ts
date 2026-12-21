// Společné rozhraní robotů. Roboti hrají přes stejné veřejné rozhraní jako UI:
// command, step, visibleThreats a briefing, plus čtení stavu, které vidí i hráč
// (rozpočet, zásoby, jednotky, cíle). Skrytá pravda (state.threats, state.plan,
// state.brief) se nepoužívá.

import type { GameState } from '../sim';

export interface Bot {
  nazev: string;
  brifink(s: GameState): void;
  rozmisteni(s: GameState): void;
  /** Volá se před každým krokem noci. */
  tick(s: GameState): void;
  rano(s: GameState): void;
  odveta(s: GameState): void;
}

export type TovarnaBota = (seed: number) => Bot;
