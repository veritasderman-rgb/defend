// Odolnost uložené hry: náhodně pozměněná uložení, která projdou ověřením, se musí dát
// dohrát do konce bez výjimky, bez zaseknutí a bez NaN (docs/BEZPECNOSTNI-REVIZE.md, bod 7).
import { expect, it } from 'vitest';
import {
  command,
  createGame,
  step,
  briefing,
  souhrnHry,
  visibleThreats,
  vychoziBalance,
} from '../../sim';
import type { GameState } from '../../sim';
import { ROBOTI } from '../../bots/roboti';
import { overStav } from '../uloziste';

const B = vychoziBalance;
function snap(s: GameState): unknown {
  const { balance: _b, ...r } = s;
  void _b;
  return JSON.parse(JSON.stringify(r));
}
function dohraj(s: GameState, seed: number): string | null {
  const bot = ROBOTI[1]!.tovarna(seed);
  let z = 0;
  while (s.phase !== 'konec') {
    if (++z > 60) return 'zaseknuto faze ' + s.phase;
    briefing(s);
    souhrnHry(s);
    switch (s.phase) {
      case 'brifink':
        bot.brifink(s);
        command(s, { typ: 'dokoncitBrifink' });
        break;
      case 'rozmisteni':
        bot.rozmisteni(s);
        command(s, { typ: 'zacitNoc' });
        break;
      case 'noc': {
        let k = 0;
        while (s.phase === 'noc') {
          if (++k > 200000) return 'nekonecna noc';
          bot.tick(s);
          step(s);
          visibleThreats(s);
        }
        break;
      }
      case 'rano':
        bot.rano(s);
        command(s, { typ: 'dalsiNoc' });
        break;
      case 'odveta':
        bot.odveta(s);
        if (s.phase === 'odveta') command(s, { typ: 'zaverecnaOdveta', cil: 'sklad' });
        if (s.phase === 'odveta') return 'odveta nejde';
        break;
    }
    if (!Number.isFinite(s.budget)) return 'NaN budget';
  }
  const sh = souhrnHry(s);
  for (const [k, v] of Object.entries(sh))
    if (typeof v === 'number' && !Number.isFinite(v)) return 'souhrn ' + k + '=' + v;
  return null;
}
const HODNOTY: unknown[] = [
  0,
  1,
  -1,
  2,
  3,
  4,
  5,
  1e9,
  100000,
  1000,
  100,
  null,
  true,
  false,
  [],
  [0, 0, 0, 0, 0, 0],
  'patriot',
  'stredni',
  'zachytne',
  'sklad',
  'odveta',
  'ubraneno',
  'rano',
  'konec',
  'brifink',
  'odveta',
  0.5,
  0.999,
  4294967295,
];
function cesty(
  x: unknown,
  p: (string | number)[] = [],
  out: (string | number)[][] = [],
): (string | number)[][] {
  out.push(p);
  if (Array.isArray(x)) x.forEach((v, i) => cesty(v, [...p, i], out));
  else if (x && typeof x === 'object')
    for (const [k, v] of Object.entries(x)) cesty(v, [...p, k], out);
  return out;
}
function nastav(o: unknown, p: (string | number)[], v: unknown): void {
  let c = o as Record<string | number, unknown>;
  for (let i = 0; i < p.length - 1; i++) c = c[p[i]!] as Record<string | number, unknown>;
  c[p[p.length - 1]!] = v;
}
it('pozměněná uložení, která projdou ověřením, jdou dohrát bez pádu a zaseknutí', () => {
  const snimky: unknown[] = [];
  for (let seed = 1; seed <= 4; seed++) {
    const s = createGame(seed, B);
    const bot = ROBOTI[2]!.tovarna(seed);
    while (s.phase !== 'konec') {
      if (s.phase !== 'noc') snimky.push(snap(s));
      switch (s.phase) {
        case 'brifink':
          bot.brifink(s);
          command(s, { typ: 'dokoncitBrifink' });
          break;
        case 'rozmisteni':
          bot.rozmisteni(s);
          command(s, { typ: 'zacitNoc' });
          break;
        case 'noc':
          while (s.phase === 'noc') {
            bot.tick(s);
            step(s);
          }
          break;
        case 'rano':
          bot.rano(s);
          command(s, { typ: 'dalsiNoc' });
          break;
        case 'odveta':
          bot.odveta(s);
          if (s.phase === 'odveta') command(s, { typ: 'zaverecnaOdveta', cil: 'sklad' });
          break;
      }
    }
    snimky.push(snap(s));
  }
  let r = 12345;
  const rnd = (n: number) => {
    r = (r * 1103515245 + 12345) >>> 0;
    return r % n;
  };
  const chyby = new Map<string, string>();
  let prijato = 0;
  for (let i = 0; i < 3000; i++) {
    const base = JSON.parse(JSON.stringify(snimky[rnd(snimky.length)]));
    const cs = cesty(base).filter((p) => p.length > 0);
    const nMut = 1 + rnd(2);
    const popis: string[] = [];
    for (let m = 0; m < nMut; m++) {
      const p = cs[rnd(cs.length)]!;
      const v = HODNOTY[rnd(HODNOTY.length)];
      try {
        nastav(base, p, JSON.parse(JSON.stringify(v)));
        popis.push(p.join('.') + '=' + JSON.stringify(v));
      } catch {
        /* */
      }
    }
    let st: GameState | null;
    try {
      st = overStav(base);
    } catch (e) {
      chyby.set('overStav hodil: ' + String(e), popis.join(' '));
      continue;
    }
    if (!st) continue;
    prijato++;
    try {
      const e = dohraj(st, i);
      if (e) chyby.set(e, popis.join(' ') + ' faze=' + (base as { phase: string }).phase);
    } catch (e) {
      chyby.set(
        String(e).slice(0, 120),
        popis.join(' ') + ' faze=' + (base as { phase: string }).phase,
      );
    }
  }
  expect(prijato).toBeGreaterThan(100);
  expect([...chyby].map(([k, v]) => `${k} <= ${v}`)).toEqual([]);
}, 600000);

it('každé skutečné uložení z odehraných her projde ověřením', () => {
  let pocet = 0;
  for (const R of ROBOTI)
    for (let seed = 1; seed <= 5; seed++) {
      const s = createGame(seed, B);
      const bot = R.tovarna(seed);
      const over = (x: GameState): void => {
        pocet++;
        expect(overStav(snap(x)), `${R.nazev} ${seed} ${x.phase} ${x.night}`).not.toBeNull();
      };
      while (s.phase !== 'konec') {
        if (s.phase !== 'noc') over(s);
        switch (s.phase) {
          case 'brifink':
            bot.brifink(s);
            command(s, { typ: 'dokoncitBrifink' });
            break;
          case 'rozmisteni':
            bot.rozmisteni(s);
            command(s, { typ: 'zacitNoc' });
            break;
          case 'noc':
            while (s.phase === 'noc') {
              bot.tick(s);
              step(s);
            }
            break;
          case 'rano':
            bot.rano(s);
            command(s, { typ: 'dalsiNoc' });
            break;
          case 'odveta':
            bot.odveta(s);
            if (s.phase === 'odveta') command(s, { typ: 'zaverecnaOdveta', cil: 'sklad' });
            break;
        }
      }
      over(s);
    }
  expect(pocet).toBeGreaterThan(100);
});
