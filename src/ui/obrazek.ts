// Obrázek výsledku ke sdílení. Kreslí se v prohlížeči hráče, nikam se neposílá.
// Počty obětí na něm schválně nejsou.

import { t } from '../i18n';
import type { NightStats } from '../sim';

const SIRKA = 1200;
const VYSKA = 630;
const BARVY = { vlastni: '#7ea6e6', pomoc: '#ffd046', proslo: '#ff7a68' } as const;
const PISMO = "system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif";

/** Text zmenší tak, aby se vešel na danou šířku. */
function napis(
  c: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  velikost: number,
  sirka: number,
  barva: string,
  vaha = 700,
): void {
  let v = velikost;
  do c.font = `${vaha} ${v}px ${PISMO}`;
  while (c.measureText(text).width > sirka && --v > 12);
  c.fillStyle = barva;
  c.fillText(text, x, y);
}

export function obrazekVysledku(
  uspesnost: number,
  skutecna: number,
  noci: NightStats[],
  adresa: string,
): HTMLCanvasElement {
  const platno = document.createElement('canvas');
  platno.width = SIRKA;
  platno.height = VYSKA;
  const c = platno.getContext('2d');
  if (!c) return platno;
  const nebe = c.createLinearGradient(0, 0, 0, VYSKA);
  nebe.addColorStop(0, '#081120');
  nebe.addColorStop(1, '#1d3157');
  c.fillStyle = nebe;
  c.fillRect(0, 0, SIRKA, VYSKA);
  napis(c, t('hra.nazev'), 64, 100, 46, 500, '#edf3ff', 800);
  napis(c, t('hra.podtitul'), 64, 146, 28, 1070, '#a5b6d3', 500);
  napis(c, t('sdilet.obrazekNadpis', { uspesnost }), 64, 296, 104, 1070, BARVY.pomoc, 800);
  napis(c, t('sbirka.cisloSkutecnost', { skutecna }), 64, 348, 30, 1070, '#edf3ff', 500);

  // pět nocí v pruzích, stejně jako v závěru hry
  const nejvic = Math.max(1, ...noci.map((n) => n.kusuCelkem));
  noci.forEach((n, i) => {
    let x = 64;
    const y = 386 + i * 30;
    for (const [druh, kusu] of [
      ['vlastni', n.kusuZneskodneno - n.kusuPomoci],
      ['pomoc', n.kusuPomoci],
      ['proslo', n.kusuProslo],
    ] as const) {
      const w = (1072 * kusu) / nejvic;
      if (w <= 0) continue;
      c.fillStyle = BARVY[druh];
      c.fillRect(x, y, Math.max(1, w - 3), 23);
      x += w;
    }
  });
  let x = 64;
  for (const [druh, klic] of [
    ['vlastni', 'sbirka.grafVlastni'],
    ['pomoc', 'sbirka.grafPomoc'],
    ['proslo', 'sbirka.grafProslo'],
  ] as const) {
    c.fillStyle = BARVY[druh];
    c.fillRect(x, 555, 16, 16);
    napis(c, t(klic), x + 24, 570, 20, 300, '#a5b6d3', 500);
    x += c.measureText(t(klic)).width + 56;
  }
  napis(c, adresa, 64, 608, 24, 1070, '#edf3ff', 700);
  return platno;
}

export function doSouboru(platno: HTMLCanvasElement): Promise<File | null> {
  return new Promise((ok) => {
    platno.toBlob(
      (b) => ok(b ? new File([b], 'defend-ukraine.png', { type: 'image/png' }) : null),
      'image/png',
    );
  });
}

/** Uloží soubor do stažených. */
export function stahni(soubor: File): void {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(soubor);
  a.download = soubor.name;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}
