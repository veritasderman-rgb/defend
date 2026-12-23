// Technika vymodelovaná kódem, příď míří na +Z, rozměry v metrech, pozemní stroje stojí na y = 0.
// Proporce jsou přibližné podle veřejně známých celkových rozměrů. Bez značek, čísel a nápisů.

import {
  BoxGeometry,
  BufferGeometry,
  CircleGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  Euler,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Group,
  LatheGeometry,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Quaternion,
  Shape,
  SphereGeometry,
  SplineCurve,
  TorusGeometry,
  Vector2,
  Vector3,
} from 'three';
import type { DruhHrozby, DruhJednotky, DruhUderu } from '../../sim';

export type DruhModelu =
  | DruhHrozby
  | DruhJednotky
  | 'zachytnyDron'
  | 'raketa'
  | 'kulomet'
  | 'fp1'
  | `cil-${DruhUderu}`
  | 'energie';

interface Dil {
  geo: BufferGeometry;
  barva: number;
  drsnost: number;
  kov: number;
  svit: number;
}

export interface Vrtule {
  listy: number;
  r: number;
  misto: [number, number, number];
  smer: number;
}

type V3 = [number, number, number];
const NULA: V3 = [0, 0, 0];

/** Skládačka jednoho stroje. Na mapu se slije do jedné geometrie, do karty rozloží podle materiálů. */
export class Stavba {
  readonly dily: Dil[] = [];
  readonly vrtule: Vrtule[] = [];
  /** jemný model do karty, nebo hrubý na mapu */
  constructor(readonly jemny: boolean) {}

  /** počet dílků kružnice */
  n(jemne: number, hrube: number): number {
    return this.jemny ? jemne : hrube;
  }

  dej(
    geo: BufferGeometry,
    barva: number,
    misto: V3 = NULA,
    uhel: V3 = NULA,
    m: { drsnost?: number; kov?: number; svit?: number } = {},
  ): this {
    geo.applyMatrix4(
      new Matrix4().compose(
        new Vector3(...misto),
        new Quaternion().setFromEuler(new Euler(...uhel)),
        new Vector3(1, 1, 1),
      ),
    );
    this.dily.push({
      geo,
      barva,
      drsnost: m.drsnost ?? 0.75,
      kov: m.kov ?? 0.1,
      svit: m.svit ?? 0,
    });
    return this;
  }

  kvadr(a: number, b: number, c: number, barva: number, misto: V3, uhel: V3 = NULA, m = {}): this {
    return this.dej(new BoxGeometry(a, b, c), barva, misto, uhel, m);
  }

  /** Válec podél osy z (od zádi k přídi: r1 vpředu, r2 vzadu). */
  trubka(r1: number, r2: number, delka: number, barva: number, misto: V3, m = {}, hran = 24): this {
    const g = new CylinderGeometry(r1, r2, delka, this.n(hran, Math.min(hran, 8)));
    g.rotateX(Math.PI / 2);
    return this.dej(g, barva, misto, NULA, m);
  }

  /** Stojící válec. */
  sloup(r1: number, r2: number, vyska: number, barva: number, misto: V3, uhel: V3 = NULA, m = {}) {
    return this.dej(new CylinderGeometry(r1, r2, vyska, this.n(24, 7)), barva, misto, uhel, m);
  }

  /** Rotační trup podle obrysu [poloměr, z] od přídě k zádi. */
  trup(obrys: [number, number][], barva: number, misto: V3 = NULA, m = {}, hran = 36): this {
    const body = obrys.map(([r, z]) => new Vector2(r, z)).reverse();
    const hladke = this.jemny
      ? new SplineCurve(body).getPoints(52).map((v) => new Vector2(Math.max(0, v.x), v.y))
      : body;
    const g = new LatheGeometry(hladke, this.n(hran, 8));
    g.rotateX(Math.PI / 2);
    return this.dej(g, barva, misto, NULA, m);
  }

  /** Vodorovná deska (křídlo) z bodů [x, z], volitelně i zrcadlově. */
  deska(body: [number, number][], tloustka: number, barva: number, y = 0, zrcadlit = true, m = {}) {
    for (const s of zrcadlit ? [1, -1] : [1]) {
      const g = new ExtrudeGeometry(new Shape(body.map(([x, z]) => new Vector2(x * s, z))), {
        depth: tloustka,
        bevelEnabled: this.jemny,
        bevelSize: tloustka * 0.6,
        bevelThickness: tloustka * 0.5,
        bevelSegments: 3,
      });
      g.rotateX(Math.PI / 2);
      this.dej(g, barva, [0, y + tloustka / 2, 0], NULA, m);
    }
    return this;
  }

  /** Těleso z bočního obrysu [z, y] vytažené do šířky. Slouží i na svislé ploutve. */
  profil(body: [number, number][], sirka: number, barva: number, x = 0, uhel: V3 = NULA, m = {}) {
    const zk = this.jemny ? Math.min(0.05, sirka * 0.2) : 0;
    const g = new ExtrudeGeometry(new Shape(body.map(([z, y]) => new Vector2(z, y))), {
      depth: sirka - 2 * zk,
      bevelEnabled: zk > 0,
      bevelSize: zk,
      bevelThickness: zk,
      bevelSegments: 2,
    });
    g.translate(0, 0, -(sirka - 2 * zk) / 2);
    g.rotateY(-Math.PI / 2);
    return this.dej(g, barva, [x, 0, 0], uhel, m);
  }

  kolo(x: number, z: number, r: number, s: number): this {
    this.dej(
      new CylinderGeometry(r, r, s, this.n(30, 9)),
      0x17191c,
      [x, r, z],
      [0, 0, Math.PI / 2],
      { drsnost: 0.95 },
    );
    return this.dej(
      new CylinderGeometry(r * 0.52, r * 0.52, s * 1.06, this.n(20, 6)),
      0x4a5340,
      [x, r, z],
      [0, 0, Math.PI / 2],
    );
  }

  /** Slije stroj do jedné geometrie s barvami ve vrcholech. */
  naGeometrii(meritko = 1): BufferGeometry {
    const pos: number[] = [];
    const nor: number[] = [];
    const col: number[] = [];
    const c = new Color();
    for (const d of this.dily) {
      const g = d.geo.index ? d.geo.toNonIndexed() : d.geo;
      const p = g.getAttribute('position');
      const n = g.getAttribute('normal');
      c.setHex(d.barva).multiplyScalar(1 + d.svit);
      for (let i = 0; i < p.count; i++) {
        pos.push(p.getX(i) * meritko, p.getY(i) * meritko, p.getZ(i) * meritko);
        nor.push(n.getX(i), n.getY(i), n.getZ(i));
        col.push(c.r, c.g, c.b);
      }
    }
    const out = new BufferGeometry();
    out.setAttribute('position', new Float32BufferAttribute(pos, 3));
    out.setAttribute('normal', new Float32BufferAttribute(nor, 3));
    out.setAttribute('color', new Float32BufferAttribute(col, 3));
    return out;
  }

  /** Sestaví stroj do karty: jeden mesh na materiál a otáčivé vrtule zvlášť. */
  naSkupinu(): Group {
    const g = new Group();
    const podle = new Map<string, Dil[]>();
    for (const d of this.dily) {
      const k = `${d.drsnost}|${d.kov}|${d.svit}`;
      const p = podle.get(k);
      if (p) p.push(d);
      else podle.set(k, [d]);
    }
    for (const dily of podle.values()) {
      const s = new Stavba(true);
      s.dily.push(...dily.map((d) => ({ ...d, svit: 0 })));
      const prvni = dily[0] as Dil;
      const m = new Mesh(
        s.naGeometrii(),
        new MeshStandardMaterial({
          vertexColors: true,
          roughness: prvni.drsnost,
          metalness: prvni.kov,
          side: DoubleSide,
          ...(prvni.svit > 0 ? { emissive: prvni.barva, emissiveIntensity: prvni.svit } : {}),
        }),
      );
      m.castShadow = m.receiveShadow = true;
      g.add(m);
    }
    for (const v of this.vrtule) g.add(postavVrtuli(v));
    return g;
  }
}

export function postavVrtuli(v: Vrtule): Group {
  const g = new Group();
  const { r } = v;
  const mat = new MeshStandardMaterial({ color: 0x15171c, roughness: 0.5 });
  for (let i = 0; i < v.listy; i++) {
    const s = new Shape();
    s.moveTo(0, -0.1 * r);
    s.quadraticCurveTo(r * 0.55, -r * 0.13, r, -r * 0.03);
    s.lineTo(r, r * 0.03);
    s.quadraticCurveTo(r * 0.5, r * 0.09, 0, r * 0.06);
    const list = new Mesh(new ExtrudeGeometry(s, { depth: 0.04 * r, bevelEnabled: false }), mat);
    list.rotation.z = (i / v.listy) * Math.PI * 2;
    g.add(list);
  }
  g.add(
    new Mesh(
      new CircleGeometry(r, 40),
      new MeshBasicMaterial({
        color: 0xaec4e6,
        transparent: true,
        opacity: 0.09,
        side: DoubleSide,
        depthWrite: false,
      }),
    ),
  );
  g.position.set(...v.misto);
  g.userData['toci'] = v.smer;
  return g;
}

// ---------- barvy ----------

const ZEL = 0x59654a;
const ZEL_T = 0x434d39;
const PISEK = 0x77805f;
const TMAVA = 0x23272e;
const KOV = 0x8c939c;
const SKLO = 0x0d1622;
const SEDA = 0x8a94a3;
const LESK = { drsnost: 0.38, kov: 0.75 };
const OKNO = { drsnost: 0.08, kov: 0.6 };
const SVETLO = { drsnost: 0.3, kov: 0, svit: 2.2 };

// ---------- hrozby ----------

function delta(s: Stavba, kuze: number): void {
  s.deska(
    [
      [0, 1.32],
      [0.3, 0.82],
      [1.2, -0.98],
      [1.2, -1.3],
      [0.42, -1.18],
      [0, -1.18],
    ],
    0.07,
    kuze,
  );
  for (const x of [-1.215, 1.215])
    s.profil(
      [
        [-0.92, 0],
        [-1.12, 0.36],
        [-1.36, 0.36],
        [-1.34, -0.3],
        [-1.14, -0.3],
      ],
      0.045,
      kuze,
      x,
    );
}

function vrtulovy(s: Stavba): void {
  const kuze = 0x5b626b;
  s.trup(
    [
      // délka 3,5 m, rozpětí 2,5 m; tlustý trup s tupým nosem podle fotek z výstav
      [0, 1.78],
      [0.09, 1.75],
      [0.16, 1.66],
      [0.212, 1.48],
      [0.24, 1.2],
      [0.25, 0.7],
      [0.25, -0.6],
      [0.22, -1.1],
      [0.16, -1.4],
      [0.12, -1.46],
      [0, -1.46],
    ],
    kuze,
    NULA,
    { drsnost: 0.82 },
  );
  // trup přechází do křídla plynule, ne pod ostrým úhlem
  s.trup(
    [
      [0, 1.3],
      [0.12, 1.05],
      [0.21, 0.5],
      [0.235, -0.6],
      [0.17, -1.2],
      [0, -1.3],
    ],
    kuze,
    NULA,
    { drsnost: 0.82 },
  );
  s.dily.at(-1)?.geo.scale(1.95, 0.5, 1);
  delta(s, kuze);
  s.trubka(0.1, 0.13, 0.2, TMAVA, [0, 0, -1.52]);
  if (s.jemny) {
    for (const x of [-1, 1]) {
      s.kvadr(0.62, 0.012, 0.16, 0x2b3037, [x * 0.8, 0.062, -1.1], [0, x * 0.15, 0]);
      s.sloup(0.062, 0.07, 0.17, KOV, [x * 0.19, 0.03, -1.53], [0, 0, Math.PI / 2], LESK);
      for (let i = 0; i < 4; i++)
        s.sloup(
          0.082,
          0.082,
          0.008,
          KOV,
          [x * (0.14 + i * 0.03), 0.03, -1.53],
          [0, 0, Math.PI / 2],
          LESK,
        );
    }
    for (const z of [1.12, 0.5, -0.45, -1.05])
      s.dej(new TorusGeometry(z > 1 ? 0.2445 : z < -1 ? 0.226 : 0.2515, 0.0035, 6, 48), 0x2b3037, [
        0,
        0,
        z,
      ]);
    s.kvadr(0.2, 0.02, 0.34, 0x2b3037, [0, 0.245, 0.15]);
    s.sloup(0.035, 0.035, 0.03, 0x111418, [0, 0.26, 0.7]);
    s.dej(new ConeGeometry(0.055, 0.12, 20), TMAVA, [0, 0, -1.72], [-Math.PI / 2, 0, 0]);
  }
  s.vrtule.push({ listy: 2, r: 0.4, misto: [0, 0, -1.67], smer: 1 });
}

function proudovy(s: Stavba): void {
  const kuze = 0x3a3f49;
  s.trup(
    [
      [0, 1.95],
      [0.04, 1.86],
      [0.1, 1.62],
      [0.16, 1.2],
      [0.2, 0.6],
      [0.2, -0.8],
      [0.17, -1.3],
      [0, -1.34],
    ],
    kuze,
  );
  delta(s, kuze);
  // proudový motor na hřbetě: vstup, plášť a rozžhavená tryska
  s.trubka(0.13, 0.12, 0.95, 0x565d69, [0, 0.29, -1.05], { drsnost: 0.45, kov: 0.5 });
  s.trubka(0.1, 0.1, 0.02, 0x07090c, [0, 0.29, -0.57]);
  s.trubka(0.085, 0.085, 0.03, 0xff8a3c, [0, 0.29, -1.53], { svit: 2.5 });
  s.kvadr(0.05, 0.12, 0.7, kuze, [0, 0.2, -1.0]);
}

function navnada(s: Stavba): void {
  // levná pěnová napodobenina: hranatý trup, žádné detaily
  const pena = 0xaeb6bd;
  s.profil(
    [
      [1.25, 0],
      [0.9, 0.14],
      [-1.0, 0.16],
      [-1.1, 0],
      [-1.0, -0.12],
      [0.9, -0.12],
    ],
    0.3,
    pena,
  );
  s.deska(
    [
      [0, 0.75],
      [1.15, -0.72],
      [1.15, -1.0],
      [0, -0.95],
    ],
    0.06,
    pena,
  );
  for (const x of [-1.15, 1.15])
    s.profil(
      [
        [-0.7, 0],
        [-0.85, 0.28],
        [-1.05, 0.28],
        [-1.0, 0],
      ],
      0.03,
      pena,
      x,
    );
  s.trubka(0.06, 0.08, 0.16, TMAVA, [0, 0, -1.16]);
  if (s.jemny) for (const z of [0.5, -0.2]) s.kvadr(0.31, 0.02, 0.05, 0xc9a24a, [0, 0.16, z]);
  s.vrtule.push({ listy: 2, r: 0.28, misto: [0, 0, -1.26], smer: 1 });
}

function plocha(s: Stavba): void {
  const kuze = 0x7d8793;
  s.trup(
    [
      [0, 3.72],
      [0.16, 3.55],
      [0.29, 3.1],
      [0.36, 2.4],
      [0.37, -2.7],
      [0.28, -3.4],
      [0.12, -3.7],
      [0, -3.7],
    ],
    kuze,
    NULA,
    { drsnost: 0.55, kov: 0.3 },
  );
  s.deska(
    [
      [0.2, 0.55],
      [2.3, 0.05],
      [2.3, -0.28],
      [0.2, 0.05],
    ],
    0.06,
    0x69727e,
  );
  s.deska(
    [
      [0.1, -2.9],
      [0.95, -3.25],
      [0.95, -3.5],
      [0.1, -3.4],
    ],
    0.05,
    0x69727e,
  );
  s.profil(
    [
      [-2.85, 0.2],
      [-3.2, 0.95],
      [-3.5, 0.95],
      [-3.45, 0.1],
    ],
    0.05,
    0x69727e,
  );
  s.trubka(0.17, 0.15, 1.1, 0x4b525d, [0, -0.52, -2.4], { drsnost: 0.45, kov: 0.5 });
  s.trubka(0.1, 0.1, 0.04, 0xffa050, [0, -0.52, -2.97], { svit: 2.5 });
  if (s.jemny)
    for (const z of [2.6, 1.3, -1.2, -2.5])
      s.dej(new TorusGeometry(0.37, 0.006, 6, 48), 0x2b3037, [0, 0, z]);
}

function balisticka(s: Stavba): void {
  s.trup(
    [
      [0, 3.65],
      [0.1, 3.3],
      [0.25, 2.5],
      [0.38, 1.5],
      [0.46, 0.4],
      [0.46, -3.2],
      [0.42, -3.6],
      [0, -3.6],
    ],
    0x8b8f7a,
    NULA,
    { drsnost: 0.6, kov: 0.2 },
  );
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + (i * Math.PI) / 2;
    const g = new ExtrudeGeometry(
      new Shape([
        new Vector2(0.4, -2.7),
        new Vector2(0.95, -3.35),
        new Vector2(0.95, -3.62),
        new Vector2(0.4, -3.6),
      ]),
      { depth: 0.04, bevelEnabled: false },
    );
    g.rotateX(Math.PI / 2);
    s.dej(g, 0x5a5e4d, NULA, [0, 0, a]);
  }
  s.trubka(0.3, 0.34, 0.06, 0xffc070, [0, 0, -3.62], { svit: 2.6 });
  if (s.jemny)
    for (const z of [1.5, 0.4, -1.4, -3.1])
      s.dej(new TorusGeometry(z > 1 ? 0.385 : 0.463, 0.008, 6, 48), 0x3b3e33, [0, 0, z]);
}

// ---------- jednotky ----------

function terenniAuto(s: Stavba, barva: number): void {
  for (const z of [1.55, -1.45]) for (const x of [-0.82, 0.82]) s.kolo(x, z, 0.42, 0.28);
  s.profil(
    [
      [2.5, 0.5],
      [2.5, 0.98],
      [1.3, 1.12],
      [0.75, 1.72],
      [-0.55, 1.78],
      [-0.62, 1.05],
      [-2.45, 1.05],
      [-2.45, 0.5],
    ],
    1.78,
    barva,
  );
  s.kvadr(1.5, 0.44, 0.04, SKLO, [0, 1.42, 1.06], [-0.75, 0, 0], OKNO);
  for (const x of [-0.9, 0.9]) {
    s.kvadr(0.03, 0.38, 0.95, SKLO, [x, 1.42, 0.05], NULA, OKNO);
    s.kvadr(0.08, 0.34, 1.8, barva, [x * 0.95, 1.16, -1.5]);
    s.sloup(0.11, 0.11, 0.05, 0xfff0cf, [x * 0.72, 0.82, 2.52], [Math.PI / 2, 0, 0], SVETLO);
  }
  s.kvadr(1.7, 0.16, 0.16, TMAVA, [0, 0.55, 2.55]);
  s.kvadr(1.6, 0.05, 1.8, TMAVA, [0, 1.06, -1.5]);
}

function mobilni(s: Stavba): void {
  terenniAuto(s, ZEL);
  s.sloup(0.09, 0.16, 0.95, TMAVA, [0, 1.5, -1.35]);
  s.kvadr(0.55, 0.3, 0.6, ZEL_T, [0, 2.05, -1.35], [-0.42, 0, 0]);
  for (const x of [-0.13, 0.13]) {
    const g = new CylinderGeometry(0.035, 0.045, 1.7, s.n(16, 6));
    g.rotateX(Math.PI / 2);
    s.dej(g, 0x1a1d21, [x, 2.42, -0.4], [-0.42, 0, 0], LESK);
    s.kvadr(0.12, 0.34, 0.34, PISEK, [x * 3.1, 2.0, -1.4], [-0.42, 0, 0]);
  }
  // světlomet na střeše kabiny
  s.sloup(0.2, 0.16, 0.22, TMAVA, [0.5, 1.98, 0.1], [Math.PI / 2 - 0.5, 0, 0]);
  s.sloup(0.17, 0.17, 0.03, 0xfff6dd, [0.5, 2.04, 0.21], [Math.PI / 2 - 0.5, 0, 0], SVETLO);
}

function zachytnyDron(s: Stavba, x = 0, y = 0, z = 0, mer = 1, svisle = false): void {
  const t = new Stavba(s.jemny && !svisle);
  t.trup(
    [
      [0, 0.3],
      [0.03, 0.292],
      [0.055, 0.262],
      [0.07, 0.215],
      [0.076, 0.14],
      [0.076, -0.12],
      [0.066, -0.19],
      [0.04, -0.235],
      [0, -0.24],
    ],
    0xdfe4ea,
    NULA,
    { drsnost: 0.5 },
  );
  t.dej(new SphereGeometry(0.036, t.n(28, 8), t.n(18, 6)), 0x0b0d11, [0, 0, 0.27], NULA, OKNO);
  if (t.jemny) t.dej(new TorusGeometry(0.0765, 0.0045, 8, 48), 0xffc928, [0, 0, 0.1]);
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + (i * Math.PI) / 2;
    const cx = Math.cos(a) * 0.205;
    const cy = Math.sin(a) * 0.205;
    const g = new ExtrudeGeometry(
      new Shape([
        new Vector2(0.06, 0.1),
        new Vector2(0.2, -0.045),
        new Vector2(0.2, -0.13),
        new Vector2(0.06, -0.12),
      ]),
      { depth: 0.012, bevelEnabled: false },
    );
    g.rotateX(Math.PI / 2);
    t.dej(g, TMAVA, NULA, [0, 0, a]);
    t.trubka(0.021, 0.021, 0.07, TMAVA, [cx, cy, -0.09]);
    if (t.jemny) t.trubka(0.022, 0.022, 0.012, 0xffc928, [cx, cy, -0.07]);
    if (mer === 1 && !svisle)
      s.vrtule.push({ listy: 3, r: 0.088, misto: [cx, cy, -0.13], smer: i % 2 ? 1 : -1 });
  }
  for (const d of t.dily) {
    if (mer !== 1) d.geo.scale(mer, mer, mer);
    if (svisle) d.geo.rotateX(-Math.PI / 2);
    d.geo.translate(x, y, z);
    s.dily.push(d);
  }
}

function zachytne(s: Stavba): void {
  terenniAuto(s, 0x6b7350);
  // rampa s připravenými drony na korbě a dva na zemi
  s.kvadr(1.5, 0.1, 1.7, TMAVA, [0, 1.28, -1.5]);
  for (const [x, z] of [
    [-0.42, -1.05],
    [0.42, -1.05],
    [-0.42, -1.95],
    [0.42, -1.95],
  ] as const)
    zachytnyDron(s, x, 1.75, z, 1.7, true);
  s.sloup(0.02, 0.03, 1.8, KOV, [-0.75, 2.4, -0.4], NULA, LESK);
  s.kvadr(0.34, 0.24, 0.04, 0x30363f, [-0.75, 3.3, -0.4]);
}

function nakladak(s: Stavba, delka: number): void {
  const zad = -delka / 2;
  const osy =
    delka > 8
      ? [zad + 0.9, zad + 2.1, delka / 2 - 2.5, delka / 2 - 1.2]
      : [zad + 1, delka / 2 - 1.2];
  for (const z of osy) for (const x of [-1, 1]) s.kolo(x, z, 0.55, 0.38);
  s.kvadr(1.0, 0.3, delka - 0.4, ZEL_T, [0, 1.0, 0]);
  const p = delka / 2;
  s.profil(
    [
      [p - 2.1, 1.1],
      [p, 1.1],
      [p + 0.12, 1.6],
      [p - 0.12, 2.6],
      [p - 0.4, 2.75],
      [p - 2.1, 2.75],
    ],
    2.3,
    ZEL,
  );
  for (const x of [-0.54, 0.54])
    s.kvadr(0.95, 0.66, 0.03, SKLO, [x, 2.15, p + 0.03], [-0.23, 0, 0], OKNO);
  for (const x of [-1.16, 1.16]) {
    s.kvadr(0.02, 0.56, 0.75, SKLO, [x, 2.2, p - 0.85], NULA, OKNO);
    s.sloup(0.11, 0.11, 0.06, 0xfff0cf, [x * 0.7, 1.32, p + 0.08], [Math.PI / 2, 0, 0], SVETLO);
  }
  s.kvadr(2.2, 0.3, 0.2, ZEL_T, [0, 0.95, p + 0.12]);
}

function protidronove(s: Stavba): void {
  terenniAuto(s, PISEK);
  s.sloup(0.18, 0.26, 0.6, TMAVA, [0, 1.35, -1.4]);
  for (const x of [-0.42, 0.42]) {
    const g = new CylinderGeometry(0.3, 0.3, 1.5, s.n(28, 8));
    g.rotateX(Math.PI / 2);
    s.dej(g, ZEL_T, [x, 2.0, -1.25], [-0.5, 0, 0]);
    for (let i = 0; i < (s.jemny ? 7 : 3); i++) {
      const a = (i / 6) * Math.PI * 2;
      const r = i === 6 ? 0 : 0.18;
      // ústí raketnic na čelní ploše nakloněného válce
      const y = Math.sin(a) * r;
      s.dej(
        new CylinderGeometry(0.06, 0.06, 0.03, s.n(14, 6)),
        0xd8b060,
        [
          x + Math.cos(a) * r,
          2.0 + 0.755 * Math.sin(0.5) + y * Math.cos(0.5),
          -1.25 + 0.755 * Math.cos(0.5) - y * Math.sin(0.5),
        ],
        [Math.PI / 2 - 0.5, 0, 0],
      );
    }
  }
  s.kvadr(0.3, 0.3, 0.35, 0x30363f, [0, 2.25, -1.3], [-0.5, 0, 0]);
}

function reb(s: Stavba): void {
  nakladak(s, 6.4);
  s.kvadr(2.2, 1.5, 3.6, ZEL, [0, 1.95, -1.3]);
  if (s.jemny)
    for (let i = 0; i < 5; i++) s.kvadr(0.03, 0.07, 1.4, ZEL_T, [1.11, 1.7 + i * 0.16, -1.4]);
  s.sloup(0.07, 0.11, 3.6, KOV, [0, 4.4, -1.6], NULA, LESK);
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + 0.4;
    s.kvadr(
      0.75,
      1.15,
      0.09,
      0xb7c0b0,
      [Math.sin(a) * 0.5, 5.7, -1.6 + Math.cos(a) * 0.5],
      [0, a, 0],
    );
  }
  for (const [x, z] of [
    [-0.9, 0.2],
    [0.9, 0.2],
    [-0.9, -2.8],
    [0.9, -2.8],
  ] as const)
    s.sloup(0.025, 0.04, 2.2, 0x1d2126, [x, 3.7, z]);
}

function stredni(s: Stavba): void {
  nakladak(s, 8.6);
  s.sloup(0.75, 0.85, 0.3, ZEL_T, [0, 1.3, -1.8]);
  const a = 0.52;
  for (const x of [-0.72, 0, 0.72])
    for (const y of [0, 0.7]) {
      const m: V3 = [x, 2.35 + y * Math.cos(a), -2.0 - y * Math.sin(a)];
      s.kvadr(0.64, 0.62, 3.9, PISEK, m, [-a, 0, 0]);
      s.kvadr(
        0.5,
        0.48,
        0.04,
        0xb9b28f,
        [m[0], m[1] + 1.96 * Math.sin(a), m[2] + 1.96 * Math.cos(a)],
        [-a, 0, 0],
      );
    }
  s.kvadr(2.2, 0.12, 3.2, ZEL_T, [0, 2.0, -1.9], [-a, 0, 0]);
  for (const x of [-0.8, 0.8]) s.sloup(0.07, 0.07, 1.5, KOV, [x, 2.0, -0.9], [0.3, 0, 0], LESK);
}

function patriot(s: Stavba): void {
  // tahač 8×8 a návěs se čtyřmi zvednutými kontejnery
  for (const z of [5.6, 4.15, 1.75, 0.35]) for (const x of [-1.02, 1.02]) s.kolo(x, z, 0.6, 0.42);
  s.kvadr(0.95, 0.34, 7.2, ZEL_T, [0, 1.12, 3.0]);
  s.profil(
    [
      [4.1, 1.25],
      [6.55, 1.25],
      [6.75, 1.75],
      [6.5, 2.85],
      [6.1, 3.0],
      [4.35, 3.0],
      [4.1, 2.8],
    ],
    2.42,
    ZEL,
  );
  for (const x of [-0.56, 0.56])
    s.kvadr(0.98, 0.72, 0.03, SKLO, [x, 2.36, 6.655], [-0.225, 0, 0], OKNO);
  for (const x of [-1.225, 1.225]) {
    s.kvadr(0.02, 0.62, 0.8, SKLO, [x, 2.4, 5.72], NULA, OKNO);
    s.kvadr(0.5, 0.12, 2.9, ZEL_T, [x * 0.86, 1.32, 4.85]);
    s.kvadr(0.5, 0.1, 2.7, ZEL_T, [x * 0.86, 1.3, 1.05]);
    if (s.jemny) s.kvadr(0.08, 0.42, 0.24, ZEL_T, [x * 1.17, 2.35, 6.45]);
    s.sloup(0.12, 0.12, 0.06, 0xfff0cf, [x * 0.7, 1.55, 6.78], [Math.PI / 2, 0, 0], SVETLO);
  }
  s.kvadr(2.35, 0.36, 0.2, ZEL_T, [0, 1.12, 6.82]);
  s.kvadr(2.2, 1.15, 0.9, ZEL, [0, 1.95, 3.45]);
  s.kvadr(1.5, 0.38, 9.0, ZEL_T, [0, 1.55, -2.6]);
  for (const z of [-5.1, -6.35]) for (const x of [-1.05, 1.05]) s.kolo(x, z, 0.6, 0.42);
  for (const [x, z] of [
    [-1.9, -0.7],
    [1.9, -0.7],
    [-1.9, -3.9],
    [1.9, -3.9],
  ] as const) {
    s.kvadr(1.5, 0.18, 0.22, ZEL_T, [x * 0.62, 1.42, z]);
    s.sloup(0.09, 0.09, 1.25, KOV, [x, 0.78, z], NULA, LESK);
    s.sloup(0.32, 0.36, 0.1, ZEL_T, [x, 0.08, z]);
  }
  s.kvadr(1.9, 1.05, 1.35, ZEL, [0, 2.3, 0.75]);
  s.sloup(1.0, 1.08, 0.3, ZEL_T, [0, 1.92, -3.3]);
  const a = 0.66;
  const na = (x: number, y: number, z: number): V3 => [
    x,
    2.05 + y * Math.cos(a) + z * Math.sin(a),
    -4.9 - y * Math.sin(a) + z * Math.cos(a),
  ];
  const u: V3 = [-a, 0, 0];
  for (const x of [-0.95, 0.95]) s.kvadr(0.16, 0.3, 5.2, ZEL_T, na(x, 0.05, 2.5), u);
  for (const [x, y] of [
    [-0.56, 0.72],
    [0.56, 0.72],
    [-0.56, 1.82],
    [0.56, 1.82],
  ] as const) {
    s.kvadr(1.04, 1.02, 5.9, PISEK, na(x, y, 2.75), u);
    if (s.jemny)
      for (const z of [-0.12, 1.0, 2.2, 3.4, 4.6, 5.62])
        s.kvadr(1.09, 1.07, 0.1, ZEL, na(x, y, z), u);
    s.kvadr(0.9, 0.88, 0.06, 0xb9b28f, na(x, y, 5.73), u);
  }
  for (const x of [-0.7, 0.7]) s.sloup(0.09, 0.11, 2.4, KOV, [x, 2.95, -2.65], [0.25, 0, 0], LESK);
}

function stihacka(s: Stavba): void {
  s.trup(
    [
      [0, 7.4],
      [0.2, 6.7],
      [0.42, 5.4],
      [0.58, 3.6],
      [0.66, 1],
      [0.68, -3],
      [0.62, -5.6],
      [0.52, -6.6],
      [0, -6.6],
    ],
    SEDA,
    NULA,
    { drsnost: 0.5, kov: 0.3 },
  );
  // vstup vzduchu pod trupem a tryska
  s.profil(
    [
      [2.9, -0.4],
      [2.7, -1.15],
      [-1.2, -0.95],
      [-3.5, -0.5],
      [-3.5, -0.2],
      [2.9, -0.2],
    ],
    0.95,
    0x7a8493,
  );
  s.trubka(0.5, 0.44, 0.9, 0x2a2e35, [0, 0, -6.9], LESK);
  s.trubka(0.36, 0.36, 0.05, 0xff9a48, [0, 0, -7.32], { svit: 2.8 });
  const g = new SphereGeometry(1, s.n(32, 8), s.n(20, 6));
  g.scale(0.42, 0.52, 1.5);
  s.dej(g, 0x1b2a3c, [0, 0.52, 3.7], NULA, { drsnost: 0.06, kov: 0.5 });
  s.deska(
    [
      [0.4, 3.2],
      [0.95, 1.6],
      [4.7, -1.9],
      [4.7, -3.0],
      [0.4, -3.4],
    ],
    0.12,
    SEDA,
    0,
    true,
    { drsnost: 0.5, kov: 0.3 },
  );
  s.deska(
    [
      [0.5, -4.6],
      [2.7, -6.2],
      [2.7, -7.0],
      [0.5, -6.6],
    ],
    0.09,
    SEDA,
  );
  s.profil(
    [
      [-3.2, 0.5],
      [-5.6, 3.2],
      [-6.7, 3.2],
      [-6.5, 0.4],
    ],
    0.14,
    SEDA,
  );
  for (const x of [-4.78, 4.78, -3, 3]) {
    const y = Math.abs(x) > 4 ? 0 : -0.35;
    s.trubka(0.08, 0.08, 2.6, 0xe6e9ec, [x, y, -1.9]);
    s.dej(new ConeGeometry(0.08, 0.4, s.n(16, 6)), 0x4a4f57, [x, y, -0.4], [Math.PI / 2, 0, 0]);
  }
}

function fp1(s: Stavba): void {
  const kuze = 0x9aa38f;
  s.trup(
    [
      [0, 2.0],
      [0.16, 1.85],
      [0.27, 1.4],
      [0.3, 0.4],
      [0.28, -0.9],
      [0.18, -1.35],
      [0, -1.4],
    ],
    kuze,
  );
  s.deska(
    [
      [0, 0.45],
      [3.1, 0.25],
      [3.1, -0.3],
      [0, -0.4],
    ],
    0.1,
    kuze,
    0.24,
  );
  for (const x of [-0.75, 0.75]) {
    s.trubka(0.05, 0.05, 2.7, 0x596052, [x, 0.2, -1.6]);
    s.profil(
      [
        [-2.6, 0.2],
        [-2.8, 0.85],
        [-3.1, 0.85],
        [-3.1, 0.2],
      ],
      0.05,
      kuze,
      x,
    );
  }
  s.kvadr(1.5, 0.05, 0.42, kuze, [0, 0.8, -2.92]);
  s.trubka(0.14, 0.12, 0.3, TMAVA, [0, 0, -1.5]);
  s.vrtule.push({ listy: 2, r: 0.55, misto: [0, 0, -1.68], smer: 1 });
}

function raketa(s: Stavba): void {
  s.trup(
    [
      [0, 2.6],
      [0.08, 2.35],
      [0.14, 1.9],
      [0.14, -2.4],
      [0, -2.4],
    ],
    0xe8ecf0,
  );
  for (let i = 0; i < 4; i++) {
    const g = new BoxGeometry(0.42, 0.03, 0.5);
    g.translate(0.3, 0, -2.1);
    s.dej(g, 0x5a616b, NULA, [0, 0, (i * Math.PI) / 2]);
  }
  s.trubka(0.12, 0.12, 0.05, 0xffc070, [0, 0, -2.42], { svit: 3 });
}

/** Dvojkulomet z pohledu střelce. */
function kulomet(s: Stavba): void {
  for (const x of [-0.17, 0.17]) {
    s.trubka(0.02, 0.026, 1.5, 0x59636f, [x, 0, 1.35], LESK);
    s.trubka(0.042, 0.042, 0.55, 0x4c5662, [x, 0, 0.95], LESK, 28);
    s.kvadr(0.1, 0.13, 0.5, 0x4a535e, [x, -0.02, 0.5]);
  }
  s.kvadr(0.5, 0.035, 0.22, 0x434d39, [0, -0.08, 0.62]);
}

// ---------- stavby ----------

/** Zázemí kolem cíle: oplocení, stožáry se světly a příjezdová cesta. */
function areal(s: Stavba, a: number, b: number, z: number): void {
  const plot = (x1: number, z1: number, x2: number, z2: number): void => {
    const d = Math.hypot(x2 - x1, z2 - z1);
    const n = Math.round(d / 5);
    for (const y of [0.9, 1.7])
      s.kvadr(
        d,
        0.07,
        0.07,
        0x6b7480,
        [(x1 + x2) / 2, y, (z1 + z2) / 2],
        [0, z1 === z2 ? 0 : Math.PI / 2, 0],
      );
    for (let i = 0; i <= n; i++)
      s.kvadr(0.16, 2, 0.16, 0x59626e, [x1 + ((x2 - x1) * i) / n, 1, z1 + ((z2 - z1) * i) / n]);
  };
  plot(-a, z - b, a, z - b);
  plot(-a, z - b, -a, z + b);
  plot(a, z - b, a, z + b);
  plot(-a, z + b, -4, z + b);
  plot(4, z + b, a, z + b);
  for (const x of [-a, a])
    for (const zz of [z - b, z + b]) {
      s.sloup(0.12, 0.2, 9, 0x6b7480, [x, 4.5, zz]);
      s.kvadr(1.3, 0.3, 0.6, 0xffe6b0, [x, 9, zz], NULA, { svit: 2.4 });
    }
  // cesta vede od brány ven
  s.kvadr(6, 0.08, 44, 0x353d48, [0, 0.03, z + b + 20]);
  for (let i = 0; i < 6; i++) s.kvadr(0.25, 0.05, 3, 0x9aa3ae, [0, 0.09, z + b + 3 + i * 7]);
  s.kvadr(3.4, 2.6, 3, 0x59636f, [6.4, 1.3, z + b - 2.4]);
  s.kvadr(1.6, 0.8, 0.1, 0xffdf9c, [6.4, 1.7, z + b - 0.88], NULA, { svit: 1.4 });
}

/** Zaparkovaný nákladní vůz nebo cisterna, příď míří na +Z. */
function vuz(s: Stavba, x: number, z: number, cisterna: boolean, barva: number): void {
  s.kvadr(2.3, 2.1, 2, barva, [x, 1.65, z + 3.2]);
  s.kvadr(2, 0.8, 0.1, 0x1a2230, [x, 2.1, z + 4.22]);
  s.kvadr(2.2, 0.3, 8, TMAVA, [x, 0.8, z]);
  if (cisterna) s.trubka(1.15, 1.15, 5.4, 0xa9b1bb, [x, 2.1, z - 1], LESK, 18);
  else s.kvadr(2.4, 2.2, 5.6, barva, [x, 2.1, z - 1]);
  for (const zz of [3, -1.4, -2.8])
    for (const sx of [-1.05, 1.05]) {
      const g = new CylinderGeometry(0.52, 0.52, 0.35, s.n(14, 7));
      g.rotateZ(Math.PI / 2);
      s.dej(g, 0x15181d, [x + sx, 0.52, z + zz]);
    }
}

function sklad(s: Stavba): void {
  areal(s, 21, 19, 3);
  vuz(s, 17, -4, false, 0x4d5744);
  vuz(s, 17, 8, false, 0x4d5744);
  vuz(s, -17, 2, true, 0x55604c);
  for (let i = 0; i < 9; i++)
    s.kvadr(1.5, 1.1, 1.5, i % 2 ? 0x6d6148 : 0x5b513d, [
      -18 + (i % 3) * 1.8,
      0.55 + (i > 5 ? 1.1 : 0),
      -12 + Math.floor(i / 3) * 1.7,
    ]);
  for (const x of [-9, 0, 9]) {
    // žebra oblouku a větrací komín
    for (const z of [-6.2, -3.1, 0, 3.1, 6.2]) {
      const z1 = new TorusGeometry(3.62, 0.09, 5, s.n(24, 10), Math.PI);
      s.dej(z1, 0x515a66, [x, 0, z]);
    }
    s.sloup(0.3, 0.3, 1, 0x7d8793, [x, 3.9, -3]);
    const g = new CylinderGeometry(3.6, 3.6, 13, s.n(28, 12), 1, false, -Math.PI / 2, Math.PI);
    g.rotateX(-Math.PI / 2);
    s.dej(g, 0x6a7380, [x, 0, 0]);
    s.kvadr(5, 2.7, 0.15, 0x3a414c, [x, 1.35, 6.5]);
    s.kvadr(1.2, 0.18, 0.1, 0xffcf8a, [x, 3.0, 6.55], NULA, { svit: 1.8 });
  }
  for (let i = 0; i < 6; i++) {
    const t = new Stavba(false);
    vrtulovy(t);
    for (const d of t.dily) {
      d.geo.translate(-10 + i * 4, 1, 11);
      s.dily.push(d);
    }
    s.kvadr(0.8, 0.9, 1.8, TMAVA, [-10 + i * 4, 0.45, 11]);
  }
  s.kvadr(34, 0.1, 30, 0x2a313b, [0, 0.02, 3]);
}

function letiste(s: Stavba): void {
  s.kvadr(46, 0.08, 9, 0x2f3742, [12, 0.05, 24]);
  s.kvadr(24, 0.09, 52, 0x2f3742, [13, 0.02, 0]);
  vuz(s, 24.5, 0, true, 0x59636f);
  vuz(s, 4, 0, true, 0x59636f);
  // hangáry a palivové nádrže za stáním letadel
  for (const z of [-30, -44]) {
    const g = new CylinderGeometry(6, 6, 14, s.n(28, 12), 1, false, -Math.PI / 2, Math.PI);
    g.rotateX(-Math.PI / 2);
    g.rotateY(-Math.PI / 2);
    s.dej(g, 0x66707c, [22, 0, z]);
    s.kvadr(0.2, 4.4, 9, 0x363d48, [14.9, 2.2, z]);
    s.kvadr(0.15, 0.3, 2, 0xffd890, [14.8, 5, z], NULA, { svit: 2 });
  }
  for (const [x, z] of [
    [34, -8],
    [34, -15],
    [41, -8],
    [41, -15],
  ] as const) {
    s.sloup(2.8, 2.8, 3.6, 0xb9c0c8, [x, 1.8, z]);
    s.sloup(0.3, 2.8, 0.5, 0x9aa4b0, [x, 3.85, z]);
  }
  for (const z of [-28, -14, 2, 18]) {
    s.sloup(0.12, 0.2, 10, 0x6b7480, [27, 5, z]);
    s.kvadr(0.6, 0.3, 1.4, 0xffe6b0, [27, 10, z], NULA, { svit: 2.4 });
  }
  s.kvadr(14, 0.1, 96, 0x2a313b, [-10, 0.03, 0]);
  for (let i = 0; i < 12; i++) {
    s.kvadr(0.5, 0.06, 4, 0xc8cdd4, [-10, 0.1, -42 + i * 7.5]);
    for (const x of [-17.2, -2.8])
      s.kvadr(0.3, 0.3, 0.3, 0xffe2a0, [x, 0.2, -42 + i * 7.5], NULA, { svit: 2 });
  }
  for (const z of [-12, 12]) {
    // bombardér: trup, dlouhá šikmá křídla, čtyři motory
    const t = new Stavba(s.jemny);
    t.trup(
      [
        [0, 12],
        [0.7, 11],
        [1.1, 9],
        [1.2, 0],
        [1.0, -8],
        [0.3, -11],
        [0, -11],
      ],
      0xb9c0c8,
    );
    t.deska(
      [
        [0, 3.4],
        [11, -3.2],
        [11, -4.6],
        [0, -0.6],
      ],
      0.3,
      0xaab2bb,
    );
    t.deska(
      [
        [0, -8.2],
        [4, -10.6],
        [4, -11.4],
        [0, -10.2],
      ],
      0.2,
      0xaab2bb,
    );
    t.profil(
      [
        [-7.6, 0.8],
        [-10.4, 4.2],
        [-11.6, 4.2],
        [-10.6, 0.6],
      ],
      0.25,
      0xaab2bb,
    );
    for (const x of [-7, -3.8, 3.8, 7])
      t.trubka(0.45, 0.35, 3.4, 0x6b737d, [x, 0.1, -Math.abs(x) * 0.6 + 2]);
    for (const d of t.dily) {
      d.geo.rotateY(-Math.PI / 2);
      d.geo.translate(12, 2.4, z);
      s.dily.push(d);
    }
  }
  s.kvadr(9, 5, 12, 0x565f6b, [32, 2.5, 2]);
  s.kvadr(3, 9, 3, 0x6a7380, [32, 4.5, 14]);
  s.kvadr(3.6, 1.6, 3.6, 0xffdf9c, [32, 9.6, 14], NULA, { svit: 1.2 });
}

function rafinerie(s: Stavba): void {
  areal(s, 26, 21, 0);
  vuz(s, -21, -8, true, 0x59636f);
  vuz(s, 21, 2, true, 0x59636f);
  // potrubní most na podpěrách a provozní budova
  for (let i = 0; i < 7; i++) s.kvadr(0.25, 5, 0.25, 0x5d6672, [-20 + i * 6.6, 2.5, -12]);
  for (const y of [4.4, 5, 5.5])
    s.kvadr(40, 0.35, 0.35, 0x8c96a2, [0, y, -12 + (y - 5) * 0.9], NULA, LESK);
  s.kvadr(9, 4, 5, 0x59636f, [-15, 2, -16]);
  s.kvadr(8, 0.6, 0.1, 0xffdf9c, [-15, 2.8, -13.44], NULA, { svit: 1.4 });
  s.kvadr(44, 0.1, 34, 0x2a313b, [0, 0.02, 0]);
  const vez = (x: number, z: number, r: number, h: number): void => {
    s.sloup(r, r, h, 0x9aa4b0, [x, h / 2, z], NULA, { drsnost: 0.45, kov: 0.5 });
    for (let y = 3; y < h; y += 4) {
      s.sloup(r + 0.45, r + 0.45, 0.15, 0x5d6672, [x, y, z]);
      s.kvadr(0.3, 0.3, 0.3, 0xffd890, [x + r + 0.4, y + 0.5, z], NULA, { svit: 2.4 });
    }
  };
  vez(-6, -3, 1.4, 22);
  vez(-1, -5, 1.0, 17);
  vez(3.5, -3, 1.8, 14);
  vez(8, -5, 0.8, 19);
  for (const [x, z] of [
    [-15, 7],
    [-6, 9],
    [4, 9],
    [14, 7],
  ] as const) {
    s.sloup(3.8, 3.8, 4.6, 0xc3c9d0, [x, 2.3, z]);
    s.sloup(0.4, 3.8, 0.7, 0xaab2bb, [x, 4.95, z]);
  }
  for (const y of [2, 2.8, 3.6]) s.kvadr(26, 0.3, 0.3, 0x7d8793, [0, y, 1.8 + y * 0.3], NULA, LESK);
  // fléra
  s.sloup(0.35, 0.5, 26, 0x7d8793, [17, 13, -8]);
  s.dej(new ConeGeometry(0.9, 3.4, s.n(16, 7)), 0xffa040, [17, 27.6, -8], NULA, { svit: 3 });
}

function energie(s: Stavba): void {
  const vez = (x: number, z: number): void => {
    const g = new LatheGeometry(
      [new Vector2(3.4, 0), new Vector2(2.5, 3.2), new Vector2(2.1, 5.6), new Vector2(2.3, 8)],
      s.n(36, 12),
    );
    s.dej(g, 0xb4bcc6, [x, 0, z]);
  };
  vez(-4.6, 0);
  vez(3.4, -3);
  s.kvadr(8, 3.2, 4, 0x6f7986, [0.5, 1.6, 5]);
  s.kvadr(7.4, 0.5, 0.1, 0xffdf9c, [0.5, 2.2, 7.05], NULA, { svit: 1.2 });
  s.sloup(0.45, 0.65, 11, 0xa65a4a, [6.4, 5.5, 4]);
}

const STAVITELE: Record<DruhModelu, (s: Stavba) => void> = {
  vrtulovy,
  proudovy,
  navnada,
  plocha,
  balisticka,
  mobilni,
  zachytne,
  protidronove,
  reb,
  stredni,
  patriot,
  stihacka,
  zachytnyDron: (s) => zachytnyDron(s),
  raketa,
  fp1,
  kulomet,
  'cil-sklad': sklad,
  'cil-letiste': letiste,
  'cil-rafinerie': rafinerie,
  energie,
};

export const DRUHY_MODELU = Object.keys(STAVITELE) as DruhModelu[];

export function postav(druh: DruhModelu, jemny: boolean): Stavba {
  const s = new Stavba(jemny);
  STAVITELE[druh](s);
  return s;
}
