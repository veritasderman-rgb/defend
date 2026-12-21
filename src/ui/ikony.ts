// Jednoduché siluety techniky na mřížce 24 × 24. Stejné tvary kreslí Pixi na mapě i SVG v rozhraní.
// Hrozby jsou kreslené špičkou nahoru, otáčí se podle směru koridoru.

import type { DruhHrozby, DruhJednotky } from '../sim';
import { svg } from './dom';

export type Tvar = number[][];

export const IKONY_JEDNOTEK: Record<DruhJednotky, Tvar> = {
  mobilni: [
    [2, 13, 22, 13, 22, 19, 2, 19],
    [15, 9, 21, 9, 22, 13, 15, 13],
    [4, 7, 12, 7, 12, 13, 4, 13],
  ],
  zachytne: [
    [3, 5, 5, 3, 21, 19, 19, 21],
    [19, 3, 21, 5, 5, 21, 3, 19],
    [1, 1, 7, 1, 7, 7, 1, 7],
    [17, 1, 23, 1, 23, 7, 17, 7],
    [1, 17, 7, 17, 7, 23, 1, 23],
    [17, 17, 23, 17, 23, 23, 17, 23],
    [9, 9, 15, 9, 15, 15, 9, 15],
  ],
  protidronove: [
    [3, 18, 21, 18, 21, 22, 3, 22],
    [5, 17, 8, 17, 14, 3, 11, 2],
    [11, 17, 14, 17, 20, 3, 17, 2],
  ],
  reb: [
    [10, 2, 14, 2, 14, 6, 10, 6],
    [11, 6, 13, 6, 13, 20, 11, 20],
    [6, 20, 18, 20, 18, 23, 6, 23],
    [3, 11, 6, 4, 9, 5, 6, 12],
    [21, 11, 18, 4, 15, 5, 18, 12],
  ],
  stredni: [
    [2, 18, 22, 18, 22, 22, 2, 22],
    [8, 8, 16, 8, 16, 18, 8, 18],
    [8, 8, 12, 1, 16, 8],
  ],
  stihacka: [
    [
      12, 1, 14, 9, 23, 15, 23, 18, 14, 16, 13, 22, 15, 23, 15, 24, 9, 24, 9, 23, 11, 22, 10, 16, 1,
      18, 1, 15, 10, 9,
    ],
  ],
  patriot: [
    [2, 19, 22, 19, 22, 23, 2, 23],
    [5, 12, 19, 12, 19, 19, 5, 19],
    [6, 12, 9, 12, 13, 3, 10, 2],
    [10, 12, 13, 12, 17, 3, 14, 2],
    [14, 12, 17, 12, 21, 3, 18, 2],
  ],
};

export const IKONY_HROZEB: Record<DruhHrozby, Tvar> = {
  vrtulovy: [
    [12, 1, 14, 5, 23, 18, 23, 22, 14, 19, 14, 21, 10, 21, 10, 19, 1, 22, 1, 18, 10, 5],
    [8, 22, 16, 22, 16, 23.5, 8, 23.5],
  ],
  proudovy: [
    [12, 0, 14, 5, 22, 17, 22, 21, 14, 18, 10, 18, 2, 21, 2, 17, 10, 5],
    [10.5, 18, 13.5, 18, 13.5, 24, 10.5, 24],
  ],
  navnada: [
    [12, 1, 14, 5, 23, 18, 23, 22, 14, 19, 14, 21, 10, 21, 10, 19, 1, 22, 1, 18, 10, 5],
    [8, 22, 16, 22, 16, 23.5, 8, 23.5],
  ],
  plocha: [
    [11, 0, 13, 0, 14, 8, 23, 15, 23, 17, 14, 16, 13, 23, 11, 23, 10, 16, 1, 17, 1, 15, 10, 8],
  ],
  balisticka: [[12, 0, 15, 6, 15, 17, 19, 23, 12, 20, 5, 23, 9, 17, 9, 6]],
};

function body(t: number[]): string {
  const out: string[] = [];
  for (let i = 0; i < t.length; i += 2) out.push(`${t[i]},${t[i + 1]}`);
  return out.join(' ');
}

/** Silueta jednotky jako SVG (barva podle currentColor). */
export function ikonaJednotky(druh: DruhJednotky, velikost = 24): SVGSVGElement {
  const s = svg('svg', {
    viewBox: '0 0 24 24',
    width: String(velikost),
    height: String(velikost),
    'aria-hidden': 'true',
    focusable: 'false',
  });
  for (const t of IKONY_JEDNOTEK[druh]) {
    s.appendChild(svg('polygon', { points: body(t), fill: 'currentColor' }));
  }
  return s;
}

export function ikonaHrozby(druh: DruhHrozby, velikost = 20): SVGSVGElement {
  const s = svg('svg', {
    viewBox: '0 0 24 24',
    width: String(velikost),
    height: String(velikost),
    'aria-hidden': 'true',
    focusable: 'false',
  });
  for (const t of IKONY_HROZEB[druh]) {
    s.appendChild(svg('polygon', { points: body(t), fill: 'currentColor' }));
  }
  return s;
}

export const BARVY_JEDNOTEK: Record<DruhJednotky, number> = {
  mobilni: 0x9ccc65,
  zachytne: 0x4dd0e1,
  protidronove: 0xffb74d,
  reb: 0xce93d8,
  stredni: 0x64b5f6,
  stihacka: 0xeceff1,
  patriot: 0xef9a9a,
};

export const BARVY_HROZEB: Record<DruhHrozby, number> = {
  vrtulovy: 0xffd54f,
  proudovy: 0xff7043,
  navnada: 0x90a4ae,
  plocha: 0xff5252,
  balisticka: 0xff1744,
};

export function css(barva: number): string {
  return `#${barva.toString(16).padStart(6, '0')}`;
}
