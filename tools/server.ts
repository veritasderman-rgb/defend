// Malý statický server pro ověření: servíruje dist/ a přidává hlavičky z public/_headers.
// Slouží jen k ručnímu a automatickému ověření, do produkčního nasazení nepatří.

import { createServer, type Server } from 'node:http';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';

const TYPY: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
};

/** Hlavičky z bloku `/*` souboru _headers. */
export function nactiHlavicky(soubor: string): Record<string, string> {
  const out: Record<string, string> = {};
  let blok = '';
  for (const radek of readFileSync(soubor, 'utf8').split('\n')) {
    if (radek.trim() === '') continue;
    if (!radek.startsWith(' ') && !radek.startsWith('\t')) {
      blok = radek.trim();
      continue;
    }
    if (blok !== '/*') continue;
    const i = radek.indexOf(':');
    if (i > 0) out[radek.slice(0, i).trim()] = radek.slice(i + 1).trim();
  }
  return out;
}

export function spustServer(koren: string, port: number, hlavicky: Record<string, string>): Promise<Server> {
  const server = createServer((req, res) => {
    const url = new URL(req.url ?? '/', 'http://localhost');
    // skript měření přidává až Vercel, při ověření stačí prázdný
    if (url.pathname === '/_vercel/insights/script.js') {
      res.writeHead(200, { ...hlavicky, 'Content-Type': 'text/javascript; charset=utf-8' });
      res.end('');
      return;
    }
    let cesta = normalize(decodeURIComponent(url.pathname)).replace(/^(\.\.[/\\])+/, '');
    if (cesta.endsWith('/')) cesta += 'index.html';
    const soubor = join(koren, cesta);
    if (!soubor.startsWith(koren) || !existsSync(soubor) || !statSync(soubor).isFile()) {
      res.writeHead(404, hlavicky);
      res.end('nenalezeno');
      return;
    }
    res.writeHead(200, { ...hlavicky, 'Content-Type': TYPY[extname(soubor)] ?? 'application/octet-stream' });
    res.end(readFileSync(soubor));
  });
  return new Promise((ok) => server.listen(port, '127.0.0.1', () => ok(server)));
}
