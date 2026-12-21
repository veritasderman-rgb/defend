// Podklad mapy: noční pohled z výšky. Všechno se počítá v prohlížeči z obrysů v zeme.ts,
// žádné obrázky se nestahují.

import { LAT0, LON0, PX_LAT, PX_LON, VH, VW } from './geometrie';
import { HRANICE, PEVNINA, UKRAJINA } from './zeme';

/** Větší sídla mimo šest herních měst: délka, šířka, velikost záře. */
const SIDLA: [number, number, number][] = [
  // Ukrajina
  [34.6, 48.5, 5],
  [33.4, 47.91, 7],
  [32.0, 46.97, 6],
  [28.47, 49.23, 6],
  [34.55, 49.59, 6],
  [34.8, 50.91, 5],
  [31.29, 51.5, 5],
  [28.66, 50.25, 5],
  [27.0, 49.42, 5],
  [25.6, 49.55, 5],
  [24.71, 48.92, 5],
  [25.94, 48.29, 5],
  [22.29, 48.62, 4],
  [25.33, 50.75, 4],
  [26.25, 50.62, 5],
  [32.06, 49.44, 5],
  [32.26, 48.51, 5],
  [32.62, 46.63, 5],
  [33.4, 49.07, 5],
  [30.11, 49.8, 4],
  [37.55, 48.72, 4],
  [36.25, 49.45, 2],
  [30.22, 48.75, 3],
  [26.58, 48.68, 3],
  [28.85, 45.35, 3],
  [23.85, 49.35, 3],
  [31.45, 48.67, 2],
  [29.24, 48.3, 2],
  [31.18, 47.83, 2],
  [33.6, 50.6, 2],
  [32.9, 51.2, 2],
  [35.7, 49.3, 2],
  [36.3, 48.52, 3],
  [27.6, 50.6, 2],
  [24.0, 51.0, 2],
  [37.8, 48.0, 7],
  [39.3, 48.57, 5],
  [37.54, 47.1, 5],
  [34.1, 44.95, 6],
  [33.52, 44.6, 5],
  [36.47, 45.35, 3],
  [34.16, 44.5, 3],
  [35.37, 46.85, 3],
  [36.8, 46.75, 2],
  // okolí
  [27.56, 53.9, 9],
  [30.98, 52.43, 6],
  [23.7, 52.1, 5],
  [23.83, 53.68, 4],
  [28.86, 47.01, 6],
  [27.6, 47.16, 6],
  [26.1, 44.43, 11],
  [23.6, 46.77, 6],
  [25.6, 45.65, 5],
  [28.65, 44.18, 5],
  [28.05, 45.44, 5],
  [22.0, 50.04, 6],
  [22.57, 51.25, 6],
  [21.26, 48.72, 5],
  [21.63, 47.53, 5],
  [36.19, 51.73, 5],
  [36.58, 50.6, 5],
  [34.37, 53.24, 5],
  [36.08, 52.97, 4],
  [39.2, 51.66, 7],
  [39.7, 47.23, 9],
  [38.97, 45.04, 7],
  [37.77, 44.72, 4],
  [38.9, 47.2, 4],
  [32.05, 54.78, 4],
  [39.6, 52.6, 5],
  [27.9, 43.2, 5],
  [24.6, 45.8, 4],
  [21.23, 45.75, 5],
  [31.0, 52.0, 2],
];

const DNIPRO = [
  30.75, 51.95, 30.6, 51.3, 30.5, 50.95, 30.58, 50.4, 31.4, 49.85, 32.0, 49.48, 33.0, 49.12, 33.6,
  48.95, 34.3, 48.68, 34.95, 48.7, 35.2, 48.25, 35.28, 47.55, 34.5, 47.35, 33.4, 46.78, 32.6, 46.6,
  32.2, 46.55,
];
const REKY = [
  [24.2, 49.2, 25.7, 48.7, 27.5, 48.45, 29.0, 47.85, 29.9, 46.6, 30.3, 46.2],
  [28.4, 49.3, 30.2, 48.2, 31.3, 47.6, 31.95, 46.95, 31.8, 46.65],
  [36.95, 50.1, 36.9, 49.4, 37.6, 49.0, 39.0, 48.78, 40.0, 48.35],
];

function hash(x: number, y: number): number {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function sum2(x: number, y: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const fx = x - xi;
  const fy = y - yi;
  const u = fx * fx * (3 - 2 * fx);
  const v = fy * fy * (3 - 2 * fy);
  const a = hash(xi, yi);
  const b = hash(xi + 1, yi);
  const c = hash(xi, yi + 1);
  const d = hash(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

/** Výška terénu: zvlněná rovina, Karpaty a Krymské hory. */
export function vyska(lon: number, lat: number): number {
  let h = 0;
  let amp = 0.5;
  let f = 0.55;
  for (let i = 0; i < 5; i++) {
    h += amp * sum2(lon * f + 17, lat * f * 1.5 + 5);
    amp *= 0.5;
    f *= 2.1;
  }
  // Karpaty: hřeben od (22,3; 49,2) k (25,2; 47,7) a dál na jih
  const t = Math.max(0, Math.min(1.6, ((lon - 22.3) * 2.9 + (49.2 - lat) * 1.5) / 10.7));
  const dk = Math.hypot((lon - (22.3 + 2.9 * t)) * 0.7, lat - (49.2 - 1.5 * t));
  const dr = Math.hypot((lon - 25.6) * 0.7, (lat - 46.4) * 0.8);
  const krym = Math.hypot((lon - 34.3) * 0.5, (lat - 44.68) * 2.4);
  const hory =
    Math.exp(-dk * dk * 3.2) + 0.8 * Math.exp(-dr * dr * 1.6) + 0.6 * Math.exp(-krym * krym * 3);
  return h * (0.3 + 1.9 * hory);
}

export function podkladMapy(sirka: number, vyskaPx: number, dpr: number): HTMLCanvasElement {
  const W = Math.round(sirka * dpr);
  const H = Math.round(vyskaPx * dpr);
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d') as CanvasRenderingContext2D;
  const sx = (W / VW) * PX_LON;
  const sy = (H / VH) * PX_LAT;
  const X = (lon: number): number => (lon - LON0) * sx;
  const Y = (lat: number): number => (LAT0 - lat) * sy;
  const k = W / 390;

  const cesta = (r: number[], uzavrit: boolean, meritko = 100): void => {
    for (let i = 0; i < r.length; i += 2) {
      const x = X((r[i] as number) / meritko);
      const y = Y((r[i + 1] as number) / meritko);
      if (i === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    if (uzavrit) g.closePath();
  };
  const cesty = (rr: number[][], uzavrit: boolean): void => {
    g.beginPath();
    for (const r of rr) cesta(r, uzavrit);
  };

  // moře
  const more = g.createLinearGradient(0, 0, 0, H);
  more.addColorStop(0, '#0a1730');
  more.addColorStop(1, '#0d2140');
  g.fillStyle = more;
  g.fillRect(0, 0, W, H);

  // pobřežní mělčina
  g.save();
  cesty(PEVNINA, true);
  g.shadowColor = 'rgba(70,140,190,0.55)';
  g.shadowBlur = 16 * k;
  g.fillStyle = '#0a121f';
  g.fill();
  g.restore();

  // terén: stínovaný reliéf ve čtvrtinovém rozlišení
  const rw = Math.max(160, Math.round(W / 2.2));
  const rh = Math.round((rw * H) / W);
  const rel = document.createElement('canvas');
  rel.width = rw;
  rel.height = rh;
  const rg = rel.getContext('2d') as CanvasRenderingContext2D;
  const img = rg.createImageData(rw, rh);
  const pole = new Float32Array((rw + 1) * (rh + 1));
  for (let y = 0; y <= rh; y++) {
    const lat = LAT0 - (y / rh) * (VH / PX_LAT);
    for (let x = 0; x <= rw; x++)
      pole[y * (rw + 1) + x] = vyska(LON0 + (x / rw) * (VW / PX_LON), lat);
  }
  const sklon = rw / 13;
  for (let y = 0; y < rh; y++) {
    for (let x = 0; x < rw; x++) {
      const h = pole[y * (rw + 1) + x] as number;
      const hx = (pole[y * (rw + 1) + x + 1] as number) - h;
      const hy = (pole[(y + 1) * (rw + 1) + x] as number) - h;
      const sv = (hx + hy) * sklon;
      const i = (y * rw + x) * 4;
      const jas = sv > 0;
      img.data[i] = jas ? 150 : 0;
      img.data[i + 1] = jas ? 185 : 3;
      img.data[i + 2] = jas ? 235 : 12;
      img.data[i + 3] = Math.min(120, Math.abs(sv) * (jas ? 85 : 150));
    }
  }
  rg.putImageData(img, 0, 0);

  // Ukrajina: světlejší plocha
  cesty(UKRAJINA, true);
  const ua = g.createLinearGradient(0, H * 0.15, W * 0.3, H);
  ua.addColorStop(0, '#1a2f50');
  ua.addColorStop(1, '#223a5c');
  g.fillStyle = ua;
  g.fill();

  g.save();
  cesty(PEVNINA, true);
  g.clip();
  g.imageSmoothingEnabled = true;
  g.imageSmoothingQuality = 'high';
  g.drawImage(rel, 0, 0, W, H);
  g.restore();

  // hranice sousedů
  cesty(HRANICE, false);
  g.strokeStyle = 'rgba(140,165,200,0.22)';
  g.lineWidth = 0.8 * k;
  g.stroke();

  // řeky
  g.save();
  cesty(UKRAJINA, true);
  g.clip();
  g.lineJoin = 'round';
  g.lineCap = 'round';
  for (const r of REKY) {
    g.beginPath();
    cesta(r, false, 1);
    g.strokeStyle = 'rgba(84,140,200,0.35)';
    g.lineWidth = 0.9 * k;
    g.stroke();
  }
  g.beginPath();
  cesta(DNIPRO, false, 1);
  g.strokeStyle = 'rgba(10,26,50,0.9)';
  g.lineWidth = 3.6 * k;
  g.stroke();
  g.strokeStyle = 'rgba(98,160,220,0.6)';
  g.lineWidth = 1.7 * k;
  g.stroke();
  g.restore();

  // hranice Ukrajiny
  g.save();
  cesty(UKRAJINA, true);
  g.lineJoin = 'round';
  g.shadowColor = 'rgba(120,180,255,0.9)';
  g.shadowBlur = 9 * k;
  g.strokeStyle = 'rgba(160,200,255,0.85)';
  g.lineWidth = 1.1 * k;
  g.stroke();
  g.restore();

  // světla sídel
  g.save();
  g.globalCompositeOperation = 'lighter';
  let n = 1;
  for (const [lo, la, v] of SIDLA) {
    const x = X(lo);
    const y = Y(la);
    const r = v * 1.35 * k;
    const z = g.createRadialGradient(x, y, 0, x, y, r);
    z.addColorStop(0, 'rgba(255,196,110,0.5)');
    z.addColorStop(0.35, 'rgba(255,160,70,0.16)');
    z.addColorStop(1, 'rgba(255,140,50,0)');
    g.fillStyle = z;
    g.fillRect(x - r, y - r, 2 * r, 2 * r);
    for (let i = 0; i < v * 3; i++) {
      n += 1;
      const uh = hash(n, 3) * 6.283;
      const d = hash(n, 7) ** 1.7 * v * 0.95 * k;
      g.fillStyle = `rgba(255,${200 + Math.round(40 * hash(n, 9))},150,${0.35 + 0.5 * hash(n, 11)})`;
      const s = (0.5 + 0.5 * hash(n, 13)) * k;
      g.fillRect(x + Math.cos(uh) * d, y + Math.sin(uh) * d * 0.8, s, s);
    }
  }
  g.restore();

  // ztmavení k okrajům
  const vin = g.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, W * 0.72);
  vin.addColorStop(0, 'rgba(3,7,16,0)');
  vin.addColorStop(1, 'rgba(3,7,16,0.62)');
  g.fillStyle = vin;
  g.fillRect(0, 0, W, H);
  return c;
}

/** Měkká kruhová záře, bílá. Obarvuje se až při kreslení. */
export function texturaZare(px = 128): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = c.height = px;
  const g = c.getContext('2d') as CanvasRenderingContext2D;
  const z = g.createRadialGradient(px / 2, px / 2, 0, px / 2, px / 2, px / 2);
  z.addColorStop(0, 'rgba(255,255,255,1)');
  z.addColorStop(0.18, 'rgba(255,255,255,0.62)');
  z.addColorStop(0.45, 'rgba(255,255,255,0.18)');
  z.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = z;
  g.fillRect(0, 0, px, px);
  return c;
}

/** Obláček kouře s nepravidelným okrajem. */
export function texturaKoure(px = 96): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = c.height = px;
  const g = c.getContext('2d') as CanvasRenderingContext2D;
  for (let i = 0; i < 26; i++) {
    const u = hash(i, 21) * 6.283;
    const d = hash(i, 22) * px * 0.25;
    const r = px * (0.1 + 0.14 * hash(i, 23));
    const x = px / 2 + Math.cos(u) * d;
    const y = px / 2 + Math.sin(u) * d;
    const z = g.createRadialGradient(x, y, 0, x, y, r);
    z.addColorStop(0, 'rgba(255,255,255,0.2)');
    z.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = z;
    g.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  return c;
}

/** Světla velkého města z výšky: ulice jako tečky kolem středu. */
export function texturaMesta(seminko: number, px = 160): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = c.height = px;
  const g = c.getContext('2d') as CanvasRenderingContext2D;
  g.globalCompositeOperation = 'lighter';
  const s = px / 2;
  const z = g.createRadialGradient(s, s, 0, s, s, s);
  z.addColorStop(0, 'rgba(255,205,125,0.85)');
  z.addColorStop(0.2, 'rgba(255,170,80,0.34)');
  z.addColorStop(0.55, 'rgba(255,140,60,0.09)');
  z.addColorStop(1, 'rgba(255,140,60,0)');
  g.fillStyle = z;
  g.fillRect(0, 0, px, px);
  const paprsku = 5;
  for (let i = 0; i < 420; i++) {
    const a = hash(i, seminko);
    const b = hash(i, seminko + 50);
    const naTride = hash(i, seminko + 90) < 0.24;
    const uh = naTride
      ? (Math.floor(a * paprsku) / paprsku) * 6.283 + seminko * 1.7 + (b - 0.5) * 0.5
      : a * 6.283;
    const d = (naTride ? b : b ** 1.35) * s * (0.42 + 0.2 * Math.sin(uh * 3 + seminko) ** 2);
    const v = 0.7 + 0.9 * hash(i, seminko + 70);
    g.fillStyle = `rgba(255,${205 + Math.round(45 * a)},${140 + Math.round(70 * b)},${0.35 + 0.6 * hash(i, seminko + 30)})`;
    g.fillRect(s + Math.cos(uh) * d, s + Math.sin(uh) * d * 0.82, v, v);
  }
  return c;
}
