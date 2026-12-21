import { describe, expect, it } from 'vitest';
import { command, step } from '../index';
import type { BojovaUdalost, GameState } from '../types';
import { novaHra } from './pomocne';

function noc(seed: number, udalosti?: BojovaUdalost[]): GameState {
  const s = novaHra(seed);
  command(s, { typ: 'dokoncitBrifink' });
  command(s, { typ: 'koupit', druh: 'zachytne', pocetZasahu: 20 });
  command(s, { typ: 'zacitNoc' });
  while (s.phase === 'noc') step(s, udalosti);
  return s;
}

describe('události boje pro vykreslování', () => {
  it('nemění průběh hry ani náhodu', () => {
    for (const seed of [1, 7, 42]) expect(noc(seed, [])).toEqual(noc(seed));
  });

  it('počet zásahů a dopadů sedí se statistikou noci', () => {
    const u: BojovaUdalost[] = [];
    const s = noc(5, u);
    const kusu = (typ: 'zasah' | 'dopad'): number =>
      u.reduce((n, x) => {
        if (typ === 'dopad') return n + (x.typ === 'dopad' ? x.kusu : 0);
        return n + (x.typ === 'vystrel' && x.zasah && x.druh !== 'navnada' ? x.kusu : 0);
      }, 0);
    const h = s.history[0]!;
    expect(kusu('dopad')).toBe(h.kusuProslo);
    expect(kusu('zasah')).toBe(h.kusuZneskodneno);
  });
});
