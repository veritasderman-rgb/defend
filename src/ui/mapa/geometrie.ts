// Zjednodušená mapa Ukrajiny. Obrys je ručně sepsaný z přibližných zeměpisných souřadnic (bez externích dat).
// Svislá osa je pro čitelnost na telefonu natažená (viz ROZTAZENI_Y), polohy měst jsou přibližné
// a u Dnipra a Záporoží kvůli čitelnosti mírně od sebe odsunuté.

export const VW = 1020;
export const VH = 960;
const LON0 = 21.9;
const LAT0 = 52.9;
const PX_LON = 54.3;
const ROZTAZENI_Y = 1.35;
const PX_LAT = 81.4 * ROZTAZENI_Y;

export function projekce(lon: number, lat: number): [number, number] {
  return [(lon - LON0) * PX_LON, (LAT0 - lat) * PX_LAT];
}

const OBRYS_LONLAT: [number, number][] = [
  [23.6, 51.55],
  [24.3, 51.75],
  [25.8, 51.93],
  [27.0, 51.65],
  [28.2, 51.6],
  [29.3, 51.4],
  [30.6, 51.35],
  [31.8, 52.1],
  [32.6, 52.3],
  [33.5, 52.37],
  [34.1, 52.15],
  [34.4, 51.7],
  [35.0, 51.2],
  [35.9, 50.6],
  [36.6, 50.2],
  [37.5, 50.4],
  [38.0, 49.9],
  [39.0, 49.7],
  [40.15, 49.6],
  [39.9, 48.9],
  [39.7, 48.3],
  [38.9, 47.95],
  [38.2, 47.4],
  [37.55, 47.1],
  [36.8, 46.8],
  [36.0, 46.65],
  [35.2, 46.4],
  [34.8, 46.15],
  [35.1, 45.95],
  [35.5, 45.45],
  [36.4, 45.45],
  [36.6, 45.3],
  [35.4, 45.0],
  [34.2, 44.5],
  [33.5, 44.5],
  [32.9, 44.9],
  [32.5, 45.35],
  [33.0, 45.75],
  [33.6, 46.1],
  [32.5, 46.2],
  [31.6, 46.55],
  [30.8, 46.45],
  [30.2, 46.2],
  [29.8, 45.8],
  [29.65, 45.2],
  [28.85, 45.35],
  [28.25, 45.45],
  [28.35, 46.45],
  [29.2, 46.55],
  [29.7, 47.3],
  [29.2, 47.95],
  [28.1, 48.25],
  [27.0, 48.4],
  [26.2, 48.25],
  [25.3, 47.95],
  [24.4, 47.95],
  [23.5, 47.95],
  [22.9, 47.95],
  [22.15, 48.4],
  [22.55, 49.08],
  [22.7, 49.55],
  [23.5, 50.4],
  [24.0, 50.8],
];

export const OBRYS: number[] = OBRYS_LONLAT.flatMap(([lo, la]) => projekce(lo, la));

export interface Mesto {
  /** klíč v texty/*.json: mesta.<id> */
  id: string;
  x: number;
  y: number;
}

/** Pořadí odpovídá balance.mapa.koridory: Kyjev, Charkov, Dnipro, Záporoží, Oděsa, Lvov. */
const MESTA_LONLAT: [string, number, number][] = [
  ['kyjev', 30.52, 50.45],
  ['charkov', 36.23, 49.99],
  ['dnipro', 34.95, 48.75],
  ['zaporozi', 35.3, 47.5],
  ['odesa', 30.73, 46.48],
  ['lvov', 24.03, 49.84],
];

export const MESTA: Mesto[] = MESTA_LONLAT.map(([id, lo, la]) => {
  const [x, y] = projekce(lo, la);
  return { id, x, y };
});

/** Místo vstupu do koridoru (u hranice nebo na moři) pro každý koridor. */
const ZACATKY_LONLAT: [number, number][] = [
  [31.4, 52.75],
  [37.1, 52.75],
  [40.55, 49.75],
  [40.2, 46.75],
  [33.9, 44.7],
  [27.2, 52.75],
];

export const ZACATKY: [number, number][] = ZACATKY_LONLAT.map(([lo, la]) => projekce(lo, la));

export const POCET_USEKU = 4;

/** Bod na koridoru, t = 0 (začátek) až 1 (město). */
export function bodKoridoru(koridor: number, t: number): [number, number] {
  const [x0, y0] = ZACATKY[koridor] as [number, number];
  const m = MESTA[koridor] as Mesto;
  return [x0 + (m.x - x0) * t, y0 + (m.y - y0) * t];
}

/** Poloha hrozby 0 až 4 → bod na koridoru. */
export function bodHrozby(koridor: number, poloha: number): [number, number] {
  return bodKoridoru(koridor, Math.max(0, Math.min(1, poloha / POCET_USEKU)));
}

export function stredUseku(koridor: number, usek: number): [number, number] {
  return bodKoridoru(koridor, (usek + 0.5) / POCET_USEKU);
}

/** Úhel (radiány) kreslení ikony se špičkou nahoru ve směru letu. */
export function uhelKoridoru(koridor: number): number {
  const [x0, y0] = ZACATKY[koridor] as [number, number];
  const m = MESTA[koridor] as Mesto;
  return Math.atan2(m.y - y0, m.x - x0) + Math.PI / 2;
}
