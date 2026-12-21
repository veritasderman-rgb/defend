import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const KOREN = join(import.meta.dirname, '..');
const SLOZKA = join(KOREN, 'zvuk', 'nahravky');
const JAZYKY = ['cs', 'uk', 'en', 'fr', 'de', 'it'];

describe('nahrávky', () => {
  it('každý jazyk má stejné hlášky', () => {
    const cs = readdirSync(join(SLOZKA, 'cs')).sort();
    expect(cs.length).toBeGreaterThan(30);
    for (const j of JAZYKY) expect(readdirSync(join(SLOZKA, j)).sort(), j).toEqual(cs);
  });

  it('každá hláška použitá v kódu existuje', () => {
    const mam = new Set(readdirSync(join(SLOZKA, 'cs')).map((f) => f.slice(2, -4)));
    const kod = ['noc', 'rozmisteni', 'brifink', 'odveta']
      .map((o) => readFileSync(join(KOREN, 'obrazovky', `${o}.ts`), 'utf8'))
      .concat(readFileSync(join(KOREN, 'ridic.ts'), 'utf8'))
      .join('\n');
    const pouzite = [
      ...[...kod.matchAll(/povel\(\s*'(\w+)'/g)].map((m) => m[1] as string),
      ...[...kod.matchAll(/jednaZ\(([^)]*)\)/g)].flatMap((m) =>
        [...(m[1] as string).matchAll(/'(\w+)'/g)].map((x) => x[1] as string),
      ),
      ...[
        ...readFileSync(join(KOREN, 'obrazovky', 'spolecne.ts'), 'utf8')
          .split('HLASKA_UKOLU: Record<string, string> = {')[1]!
          .split('};')[0]!
          .matchAll(/: '(\w+)'/g),
      ].map((m) => m[1] as string),
    ];
    expect(pouzite.length).toBeGreaterThan(20);
    for (const h of pouzite) expect(mam, h).toContain(h);
  });

  it('jeden jazyk hlášek má do 1 MB', () => {
    for (const j of JAZYKY) {
      const b = readdirSync(join(SLOZKA, j)).reduce(
        (n, f) => n + statSync(join(SLOZKA, j, f)).size,
        0,
      );
      expect(b, j).toBeLessThan(1_000_000);
    }
  });
});
