// Výška terénu a drobné textury efektů počítané v prohlížeči. Povrch krajiny je upečený předem,
// viz tools/grafika/krajina.py.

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
