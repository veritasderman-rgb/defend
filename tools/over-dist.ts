// Bezpečnostní kontrola hotového sestavení. Spouští se jako poslední krok `npm run build`,
// takže selže i nasazení, které nespouští testy (například build na Cloudflare Pages).
// Ověřuje: odkaz na sbírku v config/sbirka.json, čisté dist/index.html bez inline kódu,
// přítomnost CSP v dist/_headers a to, že sestavení neobsahuje zdrojové mapy.

import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { overAdresuSbirky, POVOLENE_HOSTY } from '../src/ui/sbirka';

const ROOT = join(import.meta.dirname, '..');
const DIST = join(ROOT, 'dist');
const chyby: string[] = [];

// 1. Konfigurace sbírky
interface Polozka {
  enabled?: unknown;
  nazev?: unknown;
  url?: unknown;
}
const cfg = JSON.parse(readFileSync(join(ROOT, 'config', 'sbirka.json'), 'utf8')) as {
  jazyky?: Record<string, Polozka>;
};
for (const [jazyk, p] of Object.entries(cfg.jazyky ?? {})) {
  if (p.enabled === true) {
    if (!overAdresuSbirky(p.url))
      chyby.push(
        `sbirka.json ${jazyk}: adresa není https na povoleném hostu (${POVOLENE_HOSTY.join(', ') || 'seznam je prázdný'})`,
      );
    if (typeof p.nazev !== 'string' || p.nazev.trim() === '')
      chyby.push(`sbirka.json ${jazyk}: chybí jméno partnera`);
  } else if (p.enabled !== false) {
    chyby.push(`sbirka.json ${jazyk}: enabled musí být true nebo false`);
  } else if (p.url !== '' || p.nazev !== '') {
    chyby.push(`sbirka.json ${jazyk}: vypnutá položka nesmí mít jméno ani adresu`);
  }
}

// 2. dist/index.html
const index = join(DIST, 'index.html');
if (!existsSync(index)) chyby.push('dist/index.html chybí');
else {
  const html = readFileSync(index, 'utf8');
  if (/<script(?![^>]*\bsrc=)[^>]*>/i.test(html)) chyby.push('index.html: inline <script>');
  if (/<style[\s>]/i.test(html)) chyby.push('index.html: <style>');
  if (/\sstyle\s*=/i.test(html)) chyby.push('index.html: atribut style');
  if (/\son[a-z]+\s*=/i.test(html)) chyby.push('index.html: obsluha události v atributu');
  for (const m of html.matchAll(/\s(?:src|href)\s*=\s*["']([^"']*)["']/gi)) {
    const adresa = m[1] ?? '';
    if (/^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(adresa))
      chyby.push(`index.html: zdroj mimo vlastní doménu: ${adresa}`);
  }
}

// 3. Hlavičky
const hlavicky = join(DIST, '_headers');
if (!existsSync(hlavicky)) chyby.push('dist/_headers chybí');
else {
  const h = readFileSync(hlavicky, 'utf8');
  const csp = /Content-Security-Policy:\s*(.+)/.exec(h)?.[1] ?? '';
  if (!csp) chyby.push('_headers: chybí Content-Security-Policy');
  if (/unsafe-inline|unsafe-eval|unsafe-hashes|wasm-unsafe-eval/.test(csp))
    chyby.push('_headers: CSP povoluje unsafe-*');
  for (const d of [
    "default-src 'none'",
    "base-uri 'none'",
    "form-action 'none'",
    "frame-ancestors 'none'",
  ])
    if (!csp.includes(d)) chyby.push(`_headers: CSP postrádá ${d}`);
  for (const direktiva of csp.split(';')) {
    const [nazev = '', ...zdroje] = direktiva.trim().split(/\s+/);
    if (zdroje.some((z) => z === '*' || z === 'https:' || z === 'http:' || z.includes('*')))
      chyby.push(`_headers: ${nazev} obsahuje zástupný zdroj`);
    if (nazev === 'script-src' && zdroje.some((z) => z === 'data:' || z === 'blob:'))
      chyby.push('_headers: script-src povoluje data: nebo blob:');
  }
}

// 4. Zdrojové mapy
const assets = join(DIST, 'assets');
if (existsSync(assets))
  for (const f of readdirSync(assets))
    if (f.endsWith('.map')) chyby.push(`dist/assets/${f}: zdrojová mapa v sestavení`);

if (chyby.length) {
  console.error(`Kontrola sestavení selhala:\n- ${chyby.join('\n- ')}`);
  process.exit(1);
}
console.log('Kontrola sestavení: v pořádku.');
