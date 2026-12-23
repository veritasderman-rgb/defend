// Automatická procházka hrou v prohlížeči bez okna, s CSP hlavičkami z public/_headers.
// První noc hraje podle pokynů v pruhu, pozdější fáze načte z partie, kterou odehrál robot.
// Ukládá snímky do docs/screenshots/ a skončí chybou, když se něco objeví v konzoli.
// Spuštění: npm run build && npx tsx tools/prochazka.ts [jazyk]
// Cestu k prohlížeči jde zadat proměnnou CHROMIUM.

import { chromium, type Page } from 'playwright';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { ROBOTI } from '../src/bots/roboti';
import { command, createGame, step, vychoziBalance } from '../src/sim';
import type { GameState } from '../src/sim';
import { KLIC, VERZE } from '../src/ui/uloziste';
import { nactiHlavicky, spustServer } from './server';

const ROOT = join(import.meta.dirname, '..');
const SNIMKY = join(ROOT, 'docs', 'screenshots');
const PORT = 4173;
const JAZYK = process.argv[2] ?? 'cs';
const MAPA = '.mapa-platno';
const chyby: string[] = [];

/** Partie robota dovedená do rozmístění dané noci, nebo do odvety. */
function partie(cil: number | 'odveta'): GameState {
  for (let seed = 1; seed < 80; seed++) {
    const s = createGame(seed, vychoziBalance);
    const bot = ROBOTI[2]!.tovarna(seed);
    while (s.phase !== 'odveta' && s.phase !== 'konec') {
      if (s.phase === 'brifink') {
        bot.brifink(s);
        command(s, { typ: 'dokoncitBrifink' });
      } else if (s.phase === 'rozmisteni') {
        bot.rozmisteni(s);
        if (s.night === cil) return s;
        command(s, { typ: 'zacitNoc' });
      } else if (s.phase === 'noc') {
        bot.tick(s);
        step(s);
      } else {
        bot.rano(s);
        command(s, { typ: 'dalsiNoc' });
      }
    }
    if (s.phase === cil) return s;
  }
  throw new Error(`Robot nedohrál do fáze ${cil}`);
}

async function snimek(page: Page, jmeno: string): Promise<void> {
  await page.screenshot({ path: join(SNIMKY, `${jmeno}.png`), timeout: 90000 });
  console.log('snímek', jmeno);
}

async function nahraj(page: Page, s: GameState): Promise<void> {
  const { balance: _balance, ...stav } = s;
  const data = JSON.stringify({ v: VERZE, stav });
  await page.evaluate(`localStorage.setItem(${JSON.stringify(KLIC)}, ${JSON.stringify(data)})`);
  await page.reload();
  await page.waitForSelector('.uvod .tl-hlavni');
  await page.click('.uvod .tl-hlavni');
  await page.waitForTimeout(3000);
}

/** Klepne na místo, kam ukazuje šipka. */
async function klepniNaCil(page: Page): Promise<boolean> {
  const cil = await page.locator(MAPA).first().getAttribute('data-cil');
  const b = await page.locator(MAPA).first().boundingBox();
  if (!cil || !b) return false;
  const [x = -1, y = -1] = cil.split(',').map(Number);
  if (x < 0 || y < 0 || x > b.width || y > b.height) return false;
  await page.touchscreen.tap(b.x + x, b.y + y);
  return true;
}

async function prvniNoc(page: Page): Promise<void> {
  await snimek(page, '01-uvod');
  await page.click('.uvod .tl-hlavni');
  await page.waitForTimeout(3500);
  await snimek(page, '02-brifink');
  await page.locator('.hrozba-detail').scrollIntoViewIfNeeded();
  await page.waitForTimeout(2500);
  await snimek(page, '03-karta-hrozby');
  await page.click('.obsah > .tl-lepkavy');
  await page.waitForTimeout(2000);
  await page.locator('.krok-plus').first().click();
  await page.locator('.zalozky').evaluate((e) => e.scrollIntoView());
  await page.waitForTimeout(1500);
  await snimek(page, '04-rozmisteni');
  await page.click('.tl-pripravit');
  await page.click('.tl-lepkavy');
  await page.waitForTimeout(2500);
  await snimek(page, '05-navod');
  await page.click('.tutorial .tl-hlavni');
  let klepnuti = 0;
  let vyfoceno = false;
  for (const konec = Date.now() + 240000; Date.now() < konec; await page.waitForTimeout(600)) {
    if (!(await page.locator('.faze-noc').count())) break;
    // pokyn s vlastním tlačítkem: poslat auto nebo stíhačky
    const tl = page.locator('.tl-posli-auto:not(.skryto), .tl-stihacky.pulzuje').first();
    if (await tl.count()) {
      await tl.click({ timeout: 1500 }).catch(() => undefined);
      continue;
    }
    const ukazuje = (await page.locator('.ukol[data-uroven="klid"]').count()) === 0;
    if (ukazuje && klepnuti === 0 && !vyfoceno) {
      vyfoceno = true;
      await snimek(page, '06-pokyn');
    }
    if (ukazuje && (await klepniNaCil(page))) klepnuti++;
    if (klepnuti === 1) {
      klepnuti++;
      await page.click('.tl-strelec');
      await page.waitForTimeout(2500);
      await snimek(page, '07-u-kulometu');
      await page.locator('.strelec-tl .tl').first().click();
    }
  }
  await page.waitForSelector('.hlaseni', { timeout: 60000 });
  await snimek(page, '08-rano');
  console.log('Noc 1:', await page.locator('.hlaseni-hlavni').textContent());
}

async function balistika(page: Page): Promise<void> {
  const s = partie(4);
  // Baterie do prvních měst, ať má hráč čím odpovědět.
  s.units
    .filter((u) => u.druh === 'patriot')
    .forEach((u, i) => (u.koridor = [0, 2][i % 2] as 0 | 2));
  await nahraj(page, s);
  await page.click('.tl-lepkavy');
  // čtvrtá noc začíná vysvětlením balistických střel
  await page.click('.tutorial .tl-hlavni');
  const tl = page.locator('.baner-balisticka .tl-nebezpeci').first();
  await tl.waitFor({ timeout: 240000 });
  await snimek(page, '09-balisticka');
  await tl.click({ timeout: 3000 });
  await page.waitForTimeout(400);
  await snimek(page, '10-patriot');
}

async function zaver(page: Page): Promise<void> {
  await nahraj(page, partie('odveta'));
  await page.locator('.odveta-volby .tl-hlavni:enabled').last().click();
  await page.waitForTimeout(2500);
  await snimek(page, '11-odveta');
  const dal = page.locator('.obsah > .tl-hlavni:not(.skryto)');
  await dal.waitFor({ timeout: 60000 });
  await dal.click();
  await page.waitForSelector('.zaver');
  await snimek(page, '12-konec');
}

async function main(): Promise<void> {
  mkdirSync(SNIMKY, { recursive: true });
  const server = await spustServer(
    join(ROOT, 'dist'),
    PORT,
    nactiHlavicky(join(ROOT, 'public', '_headers')),
  );
  const prohlizec = await chromium.launch({
    ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}),
    args: [
      '--use-gl=angle',
      '--use-angle=swiftshader',
      '--enable-unsafe-swiftshader',
      '--ignore-gpu-blocklist',
    ],
  });
  const ctx = await prohlizec.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  const page = await ctx.newPage();
  page.on('console', (m) => {
    // Hlášky o softwarovém vykreslování patří prohlížeči bez grafické karty, ne hře.
    if (['error', 'warning'].includes(m.type()) && !/GPU stall|swiftshader/i.test(m.text()))
      chyby.push(`[${m.type()}] ${m.text()}`);
  });
  page.on('pageerror', (e) => chyby.push(`[pageerror] ${e.message}`));
  page.on('requestfailed', (r) => chyby.push(`[requestfailed] ${r.url()}`));
  await page.goto(`http://127.0.0.1:${PORT}/?lang=${JAZYK}`);
  await page.waitForSelector('.uvod .tl-hlavni');
  await page.waitForTimeout(5000);
  await prvniNoc(page);
  await balistika(page);
  await zaver(page);
  await prohlizec.close();
  server.close();
}

main()
  .catch((e: unknown) => {
    chyby.push(`Procházka selhala: ${String(e)}`);
  })
  .finally(() => {
    console.log(
      chyby.length ? `CHYBY (${chyby.length}):\n${chyby.join('\n')}` : 'Bez chyb v konzoli.',
    );
    process.exit(chyby.length ? 1 : 0);
  });
