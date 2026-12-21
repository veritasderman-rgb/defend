import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  JAZYKY,
  POTREBNE_PRIPONY,
  rozdelKlic,
  vyberJazyk,
  vytvorPrekladac,
  zplosti,
  type Jazyk,
  type Slovnik,
} from '../prekladac';

const KOREN = join(__dirname, '..', '..', '..');

function nacti(j: Jazyk): Slovnik {
  return zplosti(JSON.parse(readFileSync(join(KOREN, 'texty', `${j}.json`), 'utf8')));
}
const slovniky = Object.fromEntries(JAZYKY.map((j) => [j, nacti(j)])) as Record<Jazyk, Slovnik>;

/** Základy klíčů; množné tvary se sloučí pod jeden základ s množinou přípon. */
function zaklady(s: Slovnik): Map<string, Set<string>> {
  const m = new Map<string, Set<string>>();
  for (const k of Object.keys(s)) {
    const { zaklad, pripona } = rozdelKlic(k);
    const mnozina = m.get(zaklad) ?? new Set<string>();
    mnozina.add(pripona ?? '');
    m.set(zaklad, mnozina);
  }
  return m;
}

const promenne = (text: string): string[] =>
  [...text.matchAll(/\{([A-Za-z0-9_]+)\}/g)].map((x) => x[1] as string).sort();

describe('texty: shoda jazykových souborů', () => {
  const cs = zaklady(slovniky.cs);

  for (const j of JAZYKY) {
    it(`${j} má stejné základy klíčů jako cs`, () => {
      expect([...zaklady(slovniky[j]).keys()].sort()).toEqual([...cs.keys()].sort());
    });

    it(`${j} má u množných tvarů právě potřebné přípony`, () => {
      const potrebne = [...POTREBNE_PRIPONY[j]].sort();
      for (const [zaklad, pripony] of zaklady(slovniky[j])) {
        if (pripony.has('') && pripony.size === 1) continue;
        expect(pripony.has(''), `${zaklad}: obyčejný i množný tvar zároveň`).toBe(false);
        expect([...pripony].sort(), zaklad).toEqual(potrebne);
      }
    });

    it(`${j} má stejné proměnné jako cs (v každém tvaru)`, () => {
      for (const [klic, text] of Object.entries(slovniky[j])) {
        const { zaklad } = rozdelKlic(klic);
        // porovnání s týmž tvarem v cs, jinak s libovolným tvarem téhož základu
        const ref =
          slovniky.cs[klic] ??
          slovniky.cs[`${zaklad}_other`] ??
          slovniky.cs[zaklad];
        expect(ref, klic).toBeDefined();
        expect(promenne(text), klic).toEqual(promenne(ref as string));
      }
    });

    it(`${j} nemá prázdné texty`, () => {
      for (const [k, v] of Object.entries(slovniky[j])) expect(v.trim(), k).not.toBe('');
    });
  }

  it('věty s počtem jsou ve všech jazycích rozdělené na množné tvary', () => {
    for (const j of JAZYKY) {
      for (const zakl of ['rano.obeti', 'rano.zranenych', 'sbirka.zaverPomoc', 'noc.pauzZbyva']) {
        for (const p of POTREBNE_PRIPONY[j]) {
          expect(slovniky[j][`${zakl}_${p}`], `${j} ${zakl}_${p}`).toBeDefined();
        }
      }
    }
  });
});

describe('překladač', () => {
  it('češtinu skloňuje podle počtu', () => {
    const t = vytvorPrekladac('cs', [slovniky.cs]).t;
    expect(t('rano.obeti', { n: 1 })).not.toMatch(/1 lidí/);
    const tvary = new Set([1, 3, 5].map((n) => t('rano.obeti', { n })));
    expect(tvary.size).toBe(3);
  });

  it('ukrajinština rozlišuje one/few/many', () => {
    const t = vytvorPrekladac('uk', [slovniky.uk]).t;
    const tvary = new Set([1, 3, 5].map((n) => t('rano.obeti', { n })));
    expect(tvary.size).toBe(3);
  });

  it('neznámý klíč vrátí klíč a chybějící proměnná zůstane ve složených závorkách', () => {
    const p = vytvorPrekladac('en', [{ a: 'x {y}' }]);
    expect(p.t('neexistuje')).toBe('neexistuje');
    expect(p.t('a')).toBe('x {y}');
  });

  it('text proměnné se nikdy nevykládá jako značky ani další proměnná', () => {
    const p = vytvorPrekladac('en', [{ a: 'x {y}' }]);
    expect(p.t('a', { y: '<b>{z}</b>' })).toBe('x <b>{z}</b>');
  });

  it('výběr jazyka: parametr, uložená volba, prohlížeč, angličtina', () => {
    expect(vyberJazyk('de', 'fr', ['uk'])).toBe('de');
    expect(vyberJazyk('xx', 'fr', ['uk'])).toBe('fr');
    expect(vyberJazyk(null, '<script>', ['uk-UA'])).toBe('uk');
    expect(vyberJazyk(null, null, ['ja', 'it-IT'])).toBe('it');
    expect(vyberJazyk(null, null, ['ja'])).toBe('en');
    expect(vyberJazyk('__proto__', null, [])).toBe('en');
  });
});

describe('texty používané v rozhraní', () => {
  function zdroje(dir: string, out: string[] = []): string[] {
    for (const f of readdirSync(dir)) {
      const cesta = join(dir, f);
      if (statSync(cesta).isDirectory()) {
        if (f !== '__tests__') zdroje(cesta, out);
      } else if (f.endsWith('.ts')) out.push(cesta);
    }
    return out;
  }

  it('každý klíč t(...) v src/ui existuje v cs.json', () => {
    const cs = zaklady(slovniky.cs);
    const chybi: string[] = [];
    for (const soubor of zdroje(join(KOREN, 'src', 'ui'))) {
      const text = readFileSync(soubor, 'utf8');
      for (const m of text.matchAll(/\bt\(\s*'([A-Za-z0-9_.]+)'/g)) {
        if (!cs.has(m[1] as string)) chybi.push(`${soubor}: ${m[1]}`);
      }
    }
    expect(chybi).toEqual([]);
  });

  it('všechny důvody odmítnutí příkazu mají překlad', () => {
    const typy = readFileSync(join(KOREN, 'src', 'sim', 'types.ts'), 'utf8');
    const blok = /export type Duvod =([\s\S]*?);/.exec(typy)?.[1] ?? '';
    const duvody = [...blok.matchAll(/'([a-z-]+)'/g)].map((m) => m[1] as string);
    expect(duvody.length).toBeGreaterThan(20);
    for (const d of duvody) expect(slovniky.cs[`duvody.${d}`], d).toBeDefined();
  });
});
