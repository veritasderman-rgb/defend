// Geometrie mapy: projekce, města, koridory a místa pro jednotky a štítky.
// Obrys země je v zeme.ts. Dnipro a Záporoží jsou kvůli čitelnosti mírně odsunuté od sebe.

export const VW = 1000;
export const VH = 840;
export const LON0 = 21.3;
export const LAT0 = 54.0;
export const PX_LON = 49.5;
export const PX_LAT = 83;

export function projekce(lon: number, lat: number): [number, number] {
  return [(lon - LON0) * PX_LON, (LAT0 - lat) * PX_LAT];
}

export interface Mesto {
  /** klíč v texty/*.json: mesta.<id> */
  id: string;
  x: number;
  y: number;
  /** střed štítku vůči městu v px na šířce 390 */
  stitek: [number, number];
}

/** Pořadí odpovídá balance.mapa.koridory: Kyjev, Charkov, Dnipro, Záporoží, Oděsa, Lvov. */
const MESTA_LONLAT: [string, number, number, [number, number]][] = [
  ['kyjev', 30.52, 50.45, [0, 27]],
  ['charkov', 36.23, 49.99, [-43, 1]],
  ['dnipro', 34.95, 48.72, [-43, 2]],
  ['zaporozi', 35.3, 47.5, [-46, 2]],
  ['odesa', 30.73, 46.48, [-42, -2]],
  ['lvov', 24.03, 49.84, [0, 27]],
];

export const MESTA: Mesto[] = MESTA_LONLAT.map(([id, lo, la, stitek]) => {
  const [x, y] = projekce(lo, la);
  return { id, x, y, stitek };
});

/** Místo vstupu do koridoru podle skutečných odpališť (docs/KORIDORY.md). */
const ZACATKY_LONLAT: [number, number][] = [
  [33.0, 53.68],
  [37.6, 53.4],
  [40.95, 49.6],
  [40.4, 46.2],
  [34.6, 44.55],
  [27.6, 53.2],
];

export const ZACATKY: [number, number][] = ZACATKY_LONLAT.map(([lo, la]) => projekce(lo, la));

/** Na které straně koridoru stojí jednotky (1 = vlevo ve směru od města ven, −1 = opačně). */
export const STRANA: number[] = [1, -1, -1, -1, -1, -1];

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

/** Jednotkový směr letu koridorem. */
export function smerKoridoru(koridor: number): [number, number] {
  const [x0, y0] = ZACATKY[koridor] as [number, number];
  const m = MESTA[koridor] as Mesto;
  const d = Math.hypot(m.x - x0, m.y - y0);
  return [(m.x - x0) / d, (m.y - y0) / d];
}

/** Kolmice ke koridoru na straně, kde stojí jednotky. */
export function kolmice(koridor: number): [number, number] {
  const [dx, dy] = smerKoridoru(koridor);
  const s = STRANA[koridor] ?? 1;
  return [-dy * s, dx * s];
}

/** Úhel (radiány) kreslení ikony se špičkou nahoru ve směru letu. */
export function uhelKoridoru(koridor: number): number {
  const [dx, dy] = smerKoridoru(koridor);
  return Math.atan2(dy, dx) + Math.PI / 2;
}
