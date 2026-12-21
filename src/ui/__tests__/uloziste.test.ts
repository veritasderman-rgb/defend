import { describe, expect, it } from 'vitest';
import { createGame, vychoziBalance } from '../../sim';
import { overStav } from '../uloziste';

const B = vychoziBalance;
const cista = (): Record<string, unknown> => {
  const { balance: _b, ...rest } = createGame(42, B);
  void _b;
  return JSON.parse(JSON.stringify(rest)) as Record<string, unknown>;
};

describe('ověření uložené hry', () => {
  it('platné uložení projde a použije balance z kódu', () => {
    const s = overStav(cista());
    expect(s).not.toBeNull();
    expect(s?.balance).toBe(B);
  });

  it('podvržená balance v uložení se ignoruje', () => {
    const raw = { ...cista(), balance: { cile: { odolnost: 99999 } } };
    expect(overStav(raw)?.balance).toBe(B);
  });

  it.each([
    ['null', null],
    ['pole', []],
    ['řetězec', 'x'],
  ])('odmítne %s', (_n, raw) => {
    expect(overStav(raw)).toBeNull();
  });

  it('odmítne neznámou fázi, mimo rozsah a záporné hodnoty', () => {
    expect(overStav({ ...cista(), phase: 'hacknuto' })).toBeNull();
    expect(overStav({ ...cista(), phase: 'noc' })).toBeNull();
    expect(overStav({ ...cista(), night: 9 })).toBeNull();
    expect(overStav({ ...cista(), budget: -5 })).toBeNull();
    expect(overStav({ ...cista(), budget: 1e30 })).toBeNull();
    expect(overStav({ ...cista(), budget: Number.NaN })).toBeNull();
    expect(overStav({ ...cista(), rng: 2 ** 40 })).toBeNull();
  });

  it('odmítne poškozené cíle a jednotky', () => {
    const a = cista();
    (a['targets'] as { hp: number }[])[0]!.hp = 999;
    expect(overStav(a)).toBeNull();
    const b = cista();
    (b['targets'] as unknown[]).pop();
    expect(overStav(b)).toBeNull();
    const c = cista();
    (c['units'] as { usek: number }[])[0]!.usek = 77;
    expect(overStav(c)).toBeNull();
    const d = cista();
    (d['units'] as { id: string }[])[0]!.id = '<img src=x>';
    expect(overStav(d)).toBeNull();
  });

  it('nové vlastnosti navíc se do stavu nepřenesou', () => {
    const s = overStav({ ...cista(), __proto__: { x: 1 }, navic: 'x' });
    expect(s).not.toBeNull();
    expect(Object.keys(s as object)).not.toContain('navic');
  });
});
