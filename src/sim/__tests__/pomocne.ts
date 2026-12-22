import { command, createGame, step, vychoziBalance } from '../index';
import type { Balance, Command, DruhHrozby, GameState, Koridor, Spawn, Threat } from '../types';

export const B: Balance = vychoziBalance;

export function kopieBalance(): Balance {
  return structuredClone(B);
}

export function novaHra(seed = 1, balance: Balance = B): GameState {
  return createGame(seed, balance);
}

export function ok(s: GameState, c: Command): void {
  const r = command(s, c);
  if (!r.ok) throw new Error(`Příkaz ${c.typ} odmítnut: ${r.duvod}`);
}

/** Brífink → rozmístění → začátek noci. */
export function zacniNoc(s: GameState): void {
  ok(s, { typ: 'dokoncitBrifink' });
  ok(s, { typ: 'zacitNoc' });
}

/** Začne noc bez náletu: fronta i mapa jsou prázdné. */
export function zacniPrazdnouNoc(s: GameState): void {
  zacniNoc(s);
  s.spawnQueue = [];
}

export function odehrajNoc(s: GameState): number {
  let kroku = 0;
  while (s.phase === 'noc') {
    step(s);
    kroku++;
    if (kroku > 10000) throw new Error('Noc se neuzavřela');
  }
  return kroku;
}

/** Vloží hrozbu přímo do stavu na zadanou polohu. */
export function vloz(
  s: GameState,
  o: {
    druh: DruhHrozby;
    koridor?: Koridor;
    poloha?: number;
    cil?: 'obytna' | 'energeticky';
    kusu?: number;
  },
): Threat {
  const doba = Math.round(B.hrozby[o.druh].casPruletu / B.casovani.dt);
  const poloha = o.poloha ?? 0;
  const t: Threat = {
    id: s.nextThreatId++,
    druh: o.druh,
    koridor: o.koridor ?? 0,
    poloha,
    vek: Math.round((poloha / B.mapa.pocetUseku) * doba),
    dobaPruletu: doba,
    kusu: o.kusu ?? B.hrozby[o.druh].kusuNaIkonu,
    cil: o.cil ?? 'obytna',
    odhaleno: false,
    zakaz: false,
    rebHodil: [],
    bezMunice: false,
  };
  s.threats.push(t);
  return t;
}

/** Vypne všechny jednotky (nerozmístěné) a vrátí stav po zásobách do nuly. */
export function bezJednotek(s: GameState): void {
  for (const u of s.units) u.koridor = null;
}

export function jednotka(s: GameState, id: string) {
  const u = s.units.find((x) => x.id === id);
  if (!u) throw new Error(`Jednotka ${id} neexistuje`);
  return u;
}

/** Přeskočí noc: nastaví fázi ráno bez odehrání (pro testy ekonomiky a konců). */
export function jakoRano(s: GameState, noc: 1 | 2 | 3 | 4 | 5): void {
  s.night = noc;
  s.phase = 'rano';
}

/** Nahradí frontu zrodů vlastní a přepočítá celkové počty noci. */
export function nastavFronu(s: GameState, fronta: Spawn[]): void {
  s.spawnQueue = fronta;
  const st = s.nightStats;
  st.kusuCelkem = 0;
  st.skupinCelkem = 0;
  st.navnadKusu = 0;
  for (const sp of fronta) {
    if (sp.druh === 'navnada') st.navnadKusu += sp.kusu;
    else {
      st.kusuCelkem += sp.kusu;
      st.skupinCelkem += 1;
    }
  }
}
