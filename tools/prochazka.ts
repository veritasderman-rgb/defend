// Automatická procházka celou hrou v headless prohlížeči na viewportu 390 × 844
// s CSP hlavičkami z public/_headers. Ukládá snímky do docs/screenshots/ a hlásí chyby v konzoli.
// Spuštění: npm run build && npx tsx tools/prochazka.ts

import { chromium, type Page } from 'playwright';
import { mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { nactiHlavicky, spustServer } from './server';
import { ZACATKY, MESTA } from '../src/ui/mapa/geometrie';
import { VW } from '../src/ui/mapa/geometrie';

const ROOT = join(import.meta.dirname, '..');
const SNIMKY = join(ROOT, 'docs', 'screenshots');
mkdirSync(SNIMKY, { recursive: true });
const PORT = 4173;
const chyby: string[] = [];

function texty(jazyk: string): Record<string, string> {
  const j = JSON.parse(readFileSync(join(ROOT, 'texty', `${jazyk}.json`), 'utf8')) as Record<string, unknown>;
  const out: Record<string, string> = {};
  const rozloz = (o: Record<string, unknown>, p: string): void => {
    for (const [k, v] of Object.entries(o)) {
      if (typeof v === 'string') out[p + k] = v;
      else if (v && typeof v === 'object') rozloz(v as Record<string, unknown>, `${p}${k}.`);
    }
  };
  rozloz(j, '');
  return out;
}

const pauza = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

async function snimek(page: Page, jmeno: string, plna = false): Promise<void> {
  // Snímek potřebuje běžící snímkování stránky, proto na okamžik pustíme hodiny.
  await page.clock.resume();
  await page.screenshot({ path: join(SNIMKY, `${jmeno}.png`), fullPage: plna, timeout: 60000 });
  const ted = await page.evaluate(() => Date.now());
  await page.clock.pauseAt(new Date(ted + 5000));
  console.log('snímek', jmeno);
}

async function bezSbirky(page: Page): Promise<void> {
  await page.waitForSelector('.karta');
}

async function main(): Promise<void> {
  const hlavicky = nactiHlavicky(join(ROOT, 'public', '_headers'));
  const server = await spustServer(join(ROOT, 'dist'), PORT, hlavicky);
  const prohlizec = await chromium.launch({
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
  });
  const ctx = await prohlizec.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 1,
    hasTouch: true,
    isMobile: true,
  });
  const page = await ctx.newPage();
  page.on('console', (m) => {
    if (m.type() === 'error' || m.type() === 'warning') chyby.push(`[${m.type()}] ${m.text()}`);
  });
  page.on('pageerror', (e) => chyby.push(`[pageerror] ${e.message}`));
  page.on('requestfailed', (r) => chyby.push(`[requestfailed] ${r.url()}`));
  await page.clock.install({ time: new Date() });
  const t = texty('cs');
  if (process.env.JEN_KONEC) {
    await page.goto(`http://127.0.0.1:${PORT}/?lang=cs`);
    await page.waitForSelector('.karta');
    await page.getByText(t['zjednoduseni.nadpis'] as string).click();
    await snimek(page, '09-zjednoduseni');
    await page.keyboard.press('Escape');
    await page.getByText(t['zjednoduseni.cisla'] as string).first().click();
    await snimek(page, '09b-cisla');
    await page.goto(`http://127.0.0.1:${PORT}/?lang=uk`);
    await page.waitForSelector('.karta');
    await snimek(page, '10-uk-uvod');
    console.log(chyby.length ? chyby.join('\n') : 'Bez chyb v konzoli.');
    await prohlizec.close();
    server.close();
    process.exit(chyby.length ? 1 : 0);
  }

  await page.goto(`http://127.0.0.1:${PORT}/?lang=cs`);
  await bezSbirky(page);
  await snimek(page, '01-uvod');
  await page.getByText(t['hra.start'] as string).click();

  for (let noc = 1; noc <= 5; noc++) {
    // ---- brífink
    await page.waitForSelector('.mapa-platno', { state: 'visible' });
    await page.clock.runFor(500);
    if (noc === 1) await snimek(page, '02-brifink');
    if (noc === 1 || noc === 5) {
      await page.getByText(t['brifink.pomocTlacitko'] as string).click();
      await page.locator('.balicek').first().click();
      await page.getByText(t['pomoc.potvrdit'] as string).click();
      await page.waitForSelector('.sbirka-blok');
      if (noc === 1) await snimek(page, '03-karta-sbirky');
      await page.getByText(t['sbirka.zpet'] as string).first().click();
    }
    await page.getByText(t['brifink.dal'] as string).click();
    // ---- rozmístění
    await page.waitForSelector('.nakup');
    if (noc >= 2) {
      // koupit záchytné drony a protidronové zásahy, co rozpočet dovolí
      for (let i = 0; i < 5; i++) {
        const tl = page.locator('.nakup-radek').nth(i % 2).locator('button').nth(1);
        if (await tl.isEnabled()) await tl.click();
      }
    }
    await page.clock.runFor(300);
    if (noc === 1) {
      // vybrat jednotku a přesunout ji klepnutím na úsek
      await page.locator('.cip').first().click();
      await page.locator('.bunka[data-k="3"][data-u="1"]').click();
      await snimek(page, '04-rozmisteni');
    }
    await page.getByText(t['rozmisteni.start'] as string).click();
    // ---- noc
    await page.waitForSelector('.hud');
    if (noc === 1) {
      await page.clock.runFor(400);
      await snimek(page, '05a-tutorial');
      for (let i = 0; i < 4; i++) await page.locator('.tutorial .tl-hlavni').click();
    }
    let ukazanePanel = false;
    let ukazanaBalistika = false;
    let snimekNoci = false;
    for (let s = 0; s < 150; s++) {
      await page.clock.runFor(1000);
      if ((await page.locator('.okno.faze-noc').count()) === 0) break;
      if (s === 55 && noc === 3) {
        await snimek(page, '05-noc');
        snimekNoci = true;
      }
      if (!ukazanePanel && s > 10 && s % 2 === 0) {
        // zkusit klepnout na hrozbu na mapě: body podél koridorů
        const mapa = await page.locator('.mapa-platno').boundingBox();
        if (mapa) {
          const k = (s / 2) % 6;
          const pomer = mapa.width / VW;
          const [x0, y0] = ZACATKY[k] as [number, number];
          const m = MESTA[k]!;
          for (let q = 1; q < 10 && !ukazanePanel; q++) {
            const f = q / 10;
            await page.mouse.click(mapa.x + (x0 + (m.x - x0) * f) * pomer, mapa.y + (y0 + (m.y - y0) * f) * pomer);
            if ((await page.locator('.panel-hrozby:not(.skryto)').count()) > 0) {
              ukazanePanel = true;
              if (noc === 1 || noc === 3) await snimek(page, `05b-noc-rozkaz-${noc}`);
              await page.locator('.panel-akce .tl-hlavni').click({ timeout: 1500 }).catch(() => undefined);
            }
          }
        }
      }
      if (!ukazanaBalistika && (await page.locator('.baner-balisticka:not(.skryto)').count()) > 0) {
        ukazanaBalistika = true;
        await snimek(page, `05c-balisticka-${noc}`);
        const tl = page.locator('.baner-balisticka .tl-nebezpeci').first();
        if ((await tl.count()) > 0) await tl.click({ timeout: 1500 }).catch(() => undefined);
      }
      if (s === 8 && noc === 2) {
        // přesun mobilní skupiny
        await page.locator('.karta-ovladani .cip').first().click();
        await page.locator('.bunka[data-k="2"][data-u="0"]').click();
      }
      if (s === 20 && noc === 2) await page.locator('.hud-pauza').click();
    }
    void snimekNoci;
    // ---- ráno
    await page.waitForSelector('.hlaseni');
    if (noc === 1 || noc === 4) await snimek(page, `06-rano-${noc}`, true);
    if (noc === 1) {
      const uder = page.locator('.uder .tl').first();
      if (await uder.isEnabled()) await uder.click();
      // test uložení: znovu načíst stránku a pokračovat
      await page.reload();
      await page.waitForSelector('.karta');
      await snimek(page, '01b-uvod-pokracovat');
      await page.getByText(t['hra.pokracovat'] as string).click();
      await page.waitForSelector('.hlaseni');
    }
    await page.locator('.obsah > .tl-hlavni').click();
  }
  // ---- odveta nebo konec
  await page.waitForSelector('.odveta-volby, .zaver', { timeout: 5000 }).catch(() => undefined);
  if ((await page.locator('.odveta-volby').count()) > 0) {
    await snimek(page, '07a-odveta');
    await page.locator('.odveta-volby .tl-hlavni:enabled').last().click();
    await page.clock.runFor(2500);
    await snimek(page, '07b-odveta-animace');
    await page.locator('.obsah > .tl-hlavni').click();
  }
  await page.waitForSelector('.zaver');
  await snimek(page, '08-konec', true);
  await page.getByText(t['sbirka.sdilet'] as string).click();
  await page.clock.runFor(200);
  await page.getByText(t['sbirka.znovu'] as string).click();
  await page.waitForSelector('.mapa-platno', { state: 'visible', timeout: 10000 }).catch(() => undefined);
  await page.getByText(t['zjednoduseni.nadpis'] as string).click();
  await snimek(page, '09-zjednoduseni');
  await page.keyboard.press('Escape');
  await page.getByText(t['zjednoduseni.cisla'] as string).first().click();
  await snimek(page, '09b-cisla');

  // ---- ukrajinština: úvod a brífink
  await page.goto(`http://127.0.0.1:${PORT}/?lang=uk`);
  await page.waitForSelector('.karta');
  await snimek(page, '10-uk-uvod');
  const tu = texty('uk');
  await page.getByText(tu['hra.start'] as string).click();
  await page.waitForSelector('.mapa-platno', { state: 'visible' });
  await page.clock.runFor(500);
  await snimek(page, '11-uk-brifink');

  console.log(chyby.length ? `CHYBY (${chyby.length}):\n${chyby.join('\n')}` : 'Bez chyb v konzoli.');
  await prohlizec.close();
  server.close();
  await pauza(50);
  process.exit(chyby.length ? 1 : 0);
}

void main();
