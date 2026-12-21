import { describe, expect, it } from 'vitest';
import { vychoziBalance } from '../../sim';
import { ROBOTI } from '../roboti';
import { odehrajHru } from '../runner';

describe('roboti', () => {
  it('každý robot dohraje hru do konce a stav jde uložit do JSON', () => {
    for (const r of ROBOTI) {
      const s = odehrajHru(1, r.tovarna, vychoziBalance);
      expect(s.phase).toBe('konec');
      expect(s.history).toHaveLength(5);
      expect(s.ending).not.toBeNull();
      expect(JSON.parse(JSON.stringify(s))).toEqual(s);
    }
  });

  it('stejné semínko dá stejnou hru', () => {
    for (const r of ROBOTI) {
      const a = JSON.stringify(odehrajHru(7, r.tovarna, vychoziBalance));
      const b = JSON.stringify(odehrajHru(7, r.tovarna, vychoziBalance));
      expect(a).toBe(b);
    }
  });

  it('žádný robot nedosáhne 100 % ani v jedné ze 40 her a aktivní hráči porazí pasivního', () => {
    const prumer: number[] = [];
    for (const r of ROBOTI) {
      let soucet = 0;
      for (let seed = 1; seed <= 40; seed++) {
        const s = odehrajHru(seed, r.tovarna, vychoziBalance);
        const celkem = s.history.reduce((a, h) => a + h.kusuCelkem, 0);
        const zn = s.history.reduce((a, h) => a + h.kusuZneskodneno, 0);
        expect(zn).toBeLessThan(celkem);
        soucet += (100 * zn) / celkem;
      }
      prumer.push(soucet / 40);
    }
    expect(prumer[1]).toBeGreaterThan(prumer[0]!);
    expect(prumer[2]).toBeGreaterThan(prumer[0]!);
    expect(prumer[2]).toBeLessThan(95);
  });
});
