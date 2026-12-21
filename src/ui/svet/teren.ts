// 3D krajina: výškové pole z reliéfu mapy, Ukrajina mírně vyvýšená, města z domů se svítícími okny.

import {
  BoxGeometry,
  BufferAttribute,
  CanvasTexture,
  Color,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshLambertMaterial,
  PlaneGeometry,
  SRGBColorSpace,
} from 'three';
import { LAT0, LON0, MESTA, PX_LAT, PX_LON, VH, VW, projekce } from '../mapa/geometrie';
import { podkladMapy, vyska } from '../mapa/podklad';
import { PEVNINA, UKRAJINA } from '../mapa/zeme';
import { postav } from './modely';

/** Převod souřadnic mapy (0 až 1000 × 0 až 840) na svět. Jeden díl světa je 10 dílků mapy. */
export function naSvet(vx: number, vy: number): [number, number] {
  return [(vx - VW / 2) / 10, (vy - VH / 2) / 10];
}

const NX = 170;
const NZ = 143;

/** Maska pevniny a Ukrajiny v rozlišení mřížky: 0 moře, 1 pevnina, 2 Ukrajina. */
function masky(): { pevnina: Uint8ClampedArray; ukrajina: Uint8ClampedArray } {
  const kresli = (mnohouhelniky: number[][]): Uint8ClampedArray => {
    const c = document.createElement('canvas');
    c.width = NX + 1;
    c.height = NZ + 1;
    const g = c.getContext('2d', { willReadFrequently: true }) as CanvasRenderingContext2D;
    g.fillStyle = '#fff';
    for (const m of mnohouhelniky) {
      g.beginPath();
      for (let i = 0; i < m.length; i += 2) {
        const [x, y] = projekce((m[i] as number) / 100, (m[i + 1] as number) / 100);
        g.lineTo((x / VW) * NX + 0.5, (y / VH) * NZ + 0.5);
      }
      g.fill();
    }
    return g.getImageData(0, 0, NX + 1, NZ + 1).data;
  };
  return { pevnina: kresli(PEVNINA), ukrajina: kresli(UKRAJINA) };
}

let vysky: Float32Array | null = null;
let uzemi: Uint8Array | null = null;

function spoctiVysky(): Float32Array {
  if (vysky) return vysky;
  const { pevnina, ukrajina } = masky();
  const v = new Float32Array((NX + 1) * (NZ + 1));
  uzemi = new Uint8Array(v.length);
  for (let j = 0; j <= NZ; j++)
    for (let i = 0; i <= NX; i++) {
      const k = j * (NX + 1) + i;
      const ua = (ukrajina[k * 4 + 3] as number) / 255;
      (uzemi as Uint8Array)[k] = ua > 0.6 ? 1 : 0;
      const pe = Math.max(ua, (pevnina[k * 4 + 3] as number) / 255);
      const h = vyska(LON0 + (i / NX) * (VW / PX_LON), LAT0 - (j / NZ) * (VH / PX_LAT));
      v[k] = pe * (Math.max(0, h - 0.12) * 2.6 + ua * 0.9);
    }
  vysky = v;
  return v;
}

/** Výška země v bodě světa. */
export function vyskaZeme(x: number, z: number): number {
  const v = spoctiVysky();
  const fx = Math.max(0, Math.min(NX - 0.001, ((x * 10 + VW / 2) / VW) * NX));
  const fz = Math.max(0, Math.min(NZ - 0.001, ((z * 10 + VH / 2) / VH) * NZ));
  const i = Math.floor(fx);
  const j = Math.floor(fz);
  const a = fx - i;
  const b = fz - j;
  const k = j * (NX + 1) + i;
  const h = (n: number): number => v[n] as number;
  return (
    (h(k) * (1 - a) + h(k + 1) * a) * (1 - b) + (h(k + NX + 1) * (1 - a) + h(k + NX + 2) * a) * b
  );
}

/** Leží bod světa na ukrajinské pevnině? */
export function jeUkrajina(x: number, z: number): boolean {
  spoctiVysky();
  const i = Math.round(((x * 10 + VW / 2) / VW) * NX);
  const j = Math.round(((z * 10 + VH / 2) / VH) * NZ);
  if (i < 0 || j < 0 || i > NX || j > NZ) return false;
  return (uzemi as Uint8Array)[j * (NX + 1) + i] === 1;
}

/** Průhlednost okrajů, aby mapa přecházela do tmy bez viditelné hrany. */
function okraje(): CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d') as CanvasRenderingContext2D;
  const d = g.createImageData(128, 128);
  for (let j = 0; j < 128; j++)
    for (let i = 0; i < 128; i++) {
      const o = Math.min(i, j, 127 - i, 127 - j) / 13;
      const a = 255 * Math.min(1, o) ** 2 * (3 - 2 * Math.min(1, o));
      const k = (j * 128 + i) * 4;
      d.data[k] = d.data[k + 1] = d.data[k + 2] = a;
      d.data[k + 3] = 255;
    }
  g.putImageData(d, 0, 0);
  return new CanvasTexture(c);
}

export function krajina(): Mesh {
  const g = new PlaneGeometry(VW / 10, VH / 10, NX, NZ);
  g.rotateX(-Math.PI / 2);
  const p = g.getAttribute('position') as BufferAttribute;
  const v = spoctiVysky();
  for (let i = 0; i < p.count; i++) p.setY(i, v[i] as number);
  g.computeVertexNormals();
  const zdroj = podkladMapy(VW, VH, window.innerWidth > 900 ? 1.9 : 1.5);
  const t = new CanvasTexture(zdroj);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 8;
  const m = new Mesh(
    g,
    new MeshLambertMaterial({
      map: t,
      emissiveMap: t,
      emissive: 0xffffff,
      emissiveIntensity: 0.7,
      alphaMap: okraje(),
      transparent: true,
    }),
  );
  return m;
}

/** Okna domů: náhodně rozsvícená mřížka. */
export function texturaOken(sloupcu = 6, pater = 12, podil = 0.5): CanvasTexture {
  const c = document.createElement('canvas');
  c.width = sloupcu * 10;
  c.height = pater * 10;
  const g = c.getContext('2d') as CanvasRenderingContext2D;
  g.fillStyle = '#000';
  g.fillRect(0, 0, c.width, c.height);
  let n = 5;
  const r = (): number => (n = (n * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < sloupcu; i++)
    for (let j = 0; j < pater; j++) {
      if (r() > podil) continue;
      g.fillStyle = r() > 0.25 ? '#ffc777' : '#ffe9c4';
      g.globalAlpha = 0.55 + 0.45 * r();
      g.fillRect(i * 10 + 2, j * 10 + 2, 6, 5);
    }
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

export class Mesto3D {
  readonly skupina = new Group();
  readonly x: number;
  readonly y: number;
  readonly z: number;
  /** místo energetického uzlu vůči městu */
  readonly uzel: [number, number];
  private readonly domy: InstancedMesh;
  private readonly matDomy: MeshLambertMaterial;
  private readonly matUzel: MeshLambertMaterial;

  constructor(index: number, okna: CanvasTexture) {
    const m = MESTA[index]!;
    [this.x, this.z] = naSvet(m.x, m.y);
    this.y = vyskaZeme(this.x, this.z);
    const velke = index === 0;
    const pocet = velke ? 64 : 42;
    this.matDomy = new MeshLambertMaterial({
      color: 0x5a7099,
      emissive: 0xffffff,
      emissiveMap: okna,
    });
    this.domy = new InstancedMesh(new BoxGeometry(1, 1, 1), this.matDomy, pocet);
    let n = 31 + index * 97;
    const r = (): number => (n = (n * 16807) % 2147483647) / 2147483647;
    r();
    const mat = new Matrix4();
    const c = new Color();
    for (let i = 0; i < pocet; i++) {
      const a = r() * 6.283;
      const d = Math.sqrt(r()) * (velke ? 3.7 : 3);
      const h = (0.4 + r() ** 2.4 * 2.3) * (1.3 - d / 5) * (velke ? 1.2 : 1);
      const w = 0.42 + r() * 0.4;
      mat.makeRotationY(Math.floor(r() * 4) * 0.4);
      const px = this.x + Math.cos(a) * d;
      const pz = this.z + Math.sin(a) * d;
      mat.scale({ x: w, y: h, z: w * (0.8 + r() * 0.7) } as never);
      mat.setPosition(px, vyskaZeme(px, pz) + h / 2 - 0.05, pz);
      this.domy.setMatrixAt(i, mat);
      this.domy.setColorAt(i, c.setScalar(0.7 + r() * 0.5));
    }
    // elektrárna stojí na opačné straně, než odkud vede koridor
    this.uzel = [index === 5 ? -4.6 : -4.4, 2.6];
    this.matUzel = new MeshLambertMaterial({ vertexColors: true });
    const e = new Mesh(postav('energie', false).naGeometrii(0.17), this.matUzel);
    const ex = this.x + this.uzel[0];
    const ez = this.z + this.uzel[1];
    e.position.set(ex, vyskaZeme(ex, ez), ez);
    e.rotation.y = 0.5;
    this.skupina.add(this.domy, e);
  }

  /** `jas` 0 až 1 je světlo oken, `hpUzlu` 0 až 1 stav elektrárny. */
  nastav(jas: number, hpUzlu: number, svitani: number): void {
    this.matDomy.emissiveIntensity = jas * (1 - 0.6 * svitani);
    this.matUzel.color
      .setRGB(1, 0.35 + 0.65 * hpUzlu, 0.3 + 0.7 * hpUzlu)
      .multiplyScalar(0.5 + 0.5 * hpUzlu);
  }
}
