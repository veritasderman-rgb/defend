import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const KOREN = join(__dirname, '..', '..', '..');

function soubory(dir: string, pripony: string[], out: string[] = []): string[] {
  for (const f of readdirSync(dir)) {
    const cesta = join(dir, f);
    if (statSync(cesta).isDirectory()) {
      if (f !== '__tests__' && f !== 'node_modules') soubory(cesta, pripony, out);
    } else if (pripony.some((p) => f.endsWith(p))) out.push(cesta);
  }
  return out;
}

// docs/BEZPECNOST.md: žádné vkládání HTML a žádné dynamické spouštění kódu.
const ZAKAZANE: [string, RegExp][] = [
  ['innerHTML', /\binnerHTML\b/],
  ['outerHTML', /\bouterHTML\b/],
  ['insertAdjacentHTML', /\binsertAdjacentHTML\b/],
  ['document.write', /\bdocument\s*\.\s*write(ln)?\s*\(/],
  ['eval', /(^|[^\w.])eval\s*\(/],
  ['new Function', /\bnew\s+Function\s*\(/],
  ['setTimeout s řetězcem', /\bset(Timeout|Interval)\s*\(\s*['"`]/],
  ['dangerouslySetInnerHTML', /dangerouslySetInnerHTML/],
];

describe('zakázané volání ve zdrojích', () => {
  const ts = soubory(join(KOREN, 'src'), ['.ts']);

  it('našel zdrojové soubory', () => {
    expect(ts.length).toBeGreaterThan(20);
  });

  for (const [nazev, vzor] of ZAKAZANE) {
    it(`src/ neobsahuje ${nazev}`, () => {
      const nalezy = ts.filter((f) => vzor.test(readFileSync(f, 'utf8').replace(/\/\/.*$/gm, '')));
      expect(nalezy).toEqual([]);
    });
  }

  it('index.html nemá inline skripty, styly ani style=""', () => {
    const html = readFileSync(join(KOREN, 'index.html'), 'utf8');
    expect(html).not.toMatch(/<script(?![^>]*\bsrc=)[^>]*>/i);
    expect(html).not.toMatch(/<style[\s>]/i);
    expect(html).not.toMatch(/\sstyle\s*=/i);
    expect(html).not.toMatch(/\son[a-z]+\s*=/i);
  });

  it('CSP v public/_headers zakazuje cizí zdroje a nepovoluje unsafe-inline', () => {
    const h = readFileSync(join(KOREN, 'public', '_headers'), 'utf8');
    expect(h).toMatch(/style-src 'self'(;|\s*$)/m);
    expect(h).toMatch(/script-src 'self'/);
    expect(h).not.toMatch(/unsafe-inline/);
  });

  it('vercel.json posílá stejné hlavičky jako public/_headers', () => {
    // Vercel soubor _headers nečte. Bez téhle kopie by tam hra běžela bez CSP.
    const cloudflare: { source: string; headers: { key: string; value: string }[] }[] = [];
    for (const r of readFileSync(join(KOREN, 'public', '_headers'), 'utf8').split('\n')) {
      if (r.startsWith('/'))
        cloudflare.push({ source: r.trim().replace('*', '(.*)'), headers: [] });
      else if (r.trim()) {
        const d = r.indexOf(':');
        cloudflare
          .at(-1)!
          .headers.push({ key: r.slice(0, d).trim(), value: r.slice(d + 1).trim() });
      }
    }
    const vercel = JSON.parse(readFileSync(join(KOREN, 'vercel.json'), 'utf8')) as {
      headers: unknown;
    };
    expect(vercel.headers).toEqual(cloudflare);
  });
});
