// Detailní modely z Blenderu (tools/blender/detaily.py). Každý je zvláštní soubor, který se načte až s první kartou.
// Barvy vrcholů obsahují kamufláž, opotřebení a zapečené stíny.

import {
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshStandardMaterial,
} from 'three';
import { postavVrtuli, type DruhModelu, type Vrtule } from './modely';

interface Soubor {
  n: number;
  od: number[];
  rozsah: number;
  /** bajtů na index */
  sirka: number;
  /** drsnost, kov, svit, začátek, počet */
  skupiny: number[][];
  vrtule: Vrtule[];
  poloha: string;
  normala: string;
  barva: string;
  index: string;
}

const SOUBORY = import.meta.glob<{ default: Soubor }>('./blender/*.json');

export function bajty(b64: string): ArrayBuffer {
  const s = atob(b64);
  const u = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
  return u.buffer;
}

export function maDetail(druh: DruhModelu): boolean {
  return `./blender/${druh}.json` in SOUBORY;
}

const slibene = new Map<DruhModelu, Promise<Group | null>>();

/** Načte detailní model, nebo vrátí null, když pro stroj není. */
export function detailniModel(druh: DruhModelu): Promise<Group | null> {
  let p = slibene.get(druh);
  if (!p) {
    const nacti = SOUBORY[`./blender/${druh}.json`];
    p = nacti
      ? nacti()
          .then((m) => sestav(m.default))
          .catch(() => null)
      : Promise.resolve(null);
    slibene.set(druh, p);
  }
  return p;
}

function sestav(s: Soubor): Group {
  const q = new Uint16Array(bajty(s.poloha));
  const poloha = new Float32Array(q.length);
  for (let i = 0; i < q.length; i++)
    poloha[i] = (s.od[i % 3] as number) + ((q[i] as number) / 65535) * s.rozsah;
  // barvy jsou uložené pod odmocninou, aby tmavé odstíny neztratily jemnost
  const c = new Uint8Array(bajty(s.barva));
  const barva = new Float32Array(c.length);
  for (let i = 0; i < c.length; i++) barva[i] = ((c[i] as number) / 255) ** 2;
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(poloha, 3));
  g.setAttribute('normal', new BufferAttribute(new Int8Array(bajty(s.normala)), 3, true));
  g.setAttribute('color', new BufferAttribute(barva, 3));
  const ix = bajty(s.index);
  g.setIndex(new BufferAttribute(s.sirka === 2 ? new Uint16Array(ix) : new Uint32Array(ix), 1));
  const materialy = s.skupiny.map(([drsnost, kov, svit, od, pocet], i) => {
    g.addGroup(od as number, pocet as number, i);
    const m = new MeshStandardMaterial({
      vertexColors: true,
      roughness: drsnost as number,
      metalness: kov as number,
      side: DoubleSide,
    });
    if ((svit as number) > 0) {
      m.color.setScalar(1 + (svit as number));
      m.toneMapped = false;
    }
    return m;
  });
  const mesh = new Mesh(g, materialy);
  mesh.castShadow = mesh.receiveShadow = true;
  const skupina = new Group();
  skupina.add(mesh);
  for (const v of s.vrtule) skupina.add(postavVrtuli(v));
  return skupina;
}
