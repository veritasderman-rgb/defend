// Sestaví celou hru do jednoho souboru zkusebni/index.html, aby šla vyzkoušet bez nasazení
// (například jako soukromá stránka). Do produkce nepatří: má vložený skript, takže neplatí CSP z public/_headers.
// Spuštění: npm run zkusebni

import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { build } from 'vite';

const ROOT = join(import.meta.dirname, '..');
const vysledek = await build({
  root: ROOT,
  logLevel: 'warn',
  build: {
    write: false,
    // nahrávky a hudba musí být přímo v souboru, nic se k němu nepřikládá
    assetsInlineLimit: 20_000_000,
    modulePreload: false,
    cssCodeSplit: false,
    rollupOptions: { output: { inlineDynamicImports: true } },
  },
});
const { output } = (Array.isArray(vysledek) ? vysledek[0] : vysledek) as {
  output: { type: string; fileName: string; code?: string; source?: string | Uint8Array }[];
};
const js = output.filter((o) => o.type === 'chunk').map((o) => o.code ?? '');
if (js.length !== 1) throw new Error(`Čekal jsem jeden skript, je jich ${js.length}`);
const css = output
  .filter((o) => o.fileName.endsWith('.css'))
  .map((o) => String(o.source))
  .join('\n');
const html = `<!DOCTYPE html>
<html lang="cs">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Defend Ukraine: zkušební verze</title>
<meta name="claude:search" content="Hratelná zkušební verze strategické hry o protivzdušné obraně Ukrajiny. Hráč pět nocí rozmisťuje jednotky na noční mapě, brání šest měst před drony a střelami a ráno vidí následky.">
<style>${css}</style>
</head>
<body>
<div id="app"></div>
<script type="module">${(js[0] as string).replace(/<\/script/gi, '<\\/script')}</script>
</body>
</html>
`;
mkdirSync(join(ROOT, 'zkusebni'), { recursive: true });
writeFileSync(join(ROOT, 'zkusebni', 'index.html'), html);
console.log(`zkusebni/index.html: ${Math.round(html.length / 1024)} kB`);
