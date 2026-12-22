// Částice efektů: výbuchy, kouř, jiskry, trosky. Jen vzhled, na pravidla hry nemají vliv.

import type { Cary, Zare } from './kresby';

type Druh = 'ohen' | 'kour' | 'jiskra';

interface Castice {
  druh: Druh;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  vek: number;
  zivot: number;
  r0: number;
  r1: number;
  barva: number;
  alfa: number;
  uhel: number;
  tize: number;
  odpor: number;
}

const MAX = 700;

export class Castice3D {
  private pole: Castice[] = [];
  private nahoda = 1;

  /** Vlastní generátor, aby efekty nesahaly na náhodu simulace. */
  r(): number {
    this.nahoda = (this.nahoda * 16807) % 2147483647;
    return this.nahoda / 2147483647;
  }

  vycisti(): void {
    this.pole = [];
  }

  pridej(c: Partial<Castice> & { druh: Druh; x: number; y: number; z: number }): void {
    if (this.pole.length >= MAX) this.pole.shift();
    this.pole.push({
      vx: 0,
      vy: 0,
      vz: 0,
      vek: 0,
      zivot: 1,
      r0: 1,
      r1: 1,
      barva: 0xffffff,
      alfa: 1,
      uhel: this.r() * 6.28,
      tize: 0,
      odpor: 0,
      ...c,
    });
  }

  /** Výbuch o velikosti `s`. Záblesk je teplý a malý kvůli lidem citlivým na blikání. */
  vybuch(x: number, y: number, z: number, s: number, dopad: boolean, klid: boolean): void {
    if (!klid)
      this.pridej({
        druh: 'ohen',
        x,
        y,
        z,
        zivot: 0.28,
        r0: 1.6 * s,
        r1: 3.2 * s,
        barva: 0xffdfae,
        alfa: 0.8,
      });
    const plamenu = dopad ? 12 : 8;
    for (let i = 0; i < plamenu; i++) {
      const a = this.r() * 6.28;
      const v = (0.6 + this.r() * 2.2) * s;
      this.pridej({
        druh: 'ohen',
        x,
        y,
        z,
        vx: Math.cos(a) * v,
        vy: (dopad ? 1.4 + this.r() * 2.6 : (this.r() - 0.4) * 2) * s,
        vz: Math.sin(a) * v,
        zivot: 0.45 + this.r() * 0.5,
        r0: (0.7 + this.r() * 0.7) * s,
        r1: 0.25 * s,
        barva: i % 3 === 0 ? 0xffc46a : 0xff7a30,
        alfa: 0.85,
        odpor: 2.2,
      });
    }
    for (let i = 0; i < (dopad ? 20 : 14); i++) {
      const a = this.r() * 6.28;
      const v = (3 + this.r() * 6) * s;
      this.pridej({
        druh: 'jiskra',
        x,
        y,
        z,
        vx: Math.cos(a) * v,
        vy: (this.r() * 6 + (dopad ? 2 : -1.5)) * s,
        vz: Math.sin(a) * v,
        zivot: 0.5 + this.r() * 0.7,
        r0: 0.09 * s,
        r1: 0.02 * s,
        barva: i % 2 ? 0xffd08a : 0xff9a4a,
        alfa: 1,
        tize: 9 * s,
        odpor: 0.8,
      });
    }
    for (let i = 0; i < (dopad ? 8 : 5); i++)
      this.pridej({
        druh: 'kour',
        x: x + (this.r() - 0.5) * s,
        y,
        z: z + (this.r() - 0.5) * s,
        vx: (this.r() - 0.5) * 1.2 * s,
        vy: (0.5 + this.r() * 1.2) * s,
        vz: (this.r() - 0.5) * 1.2 * s,
        zivot: 1.4 + this.r() * 1.4,
        r0: 0.6 * s,
        r1: 2.2 * s,
        barva: dopad ? 0x3a3a42 : 0x8590a3,
        alfa: dopad ? 0.6 : 0.3,
        odpor: 0.8,
      });
  }

  krok(dt: number): void {
    const dal: Castice[] = [];
    for (const c of this.pole) {
      c.vek += dt;
      if (c.vek >= c.zivot) continue;
      const o = Math.exp(-c.odpor * dt);
      c.vx *= o;
      c.vy = c.vy * o - c.tize * dt;
      c.vz *= o;
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.z += c.vz * dt;
      if (c.y < 0.05 && c.tize > 0) {
        c.y = 0.05;
        c.vy = 0;
      }
      dal.push(c);
    }
    this.pole = dal;
  }

  kresli(zare: Zare, kour: Zare, cary: Cary, ohen: Zare): void {
    for (const c of this.pole) {
      const f = c.vek / c.zivot;
      const r = c.r0 + (c.r1 - c.r0) * Math.sqrt(f);
      if (c.druh === 'ohen') {
        // plamen nejdřív žhne, pak rudne a trhá se
        const a = c.alfa * (1 - f) * Math.min(1, f * 12 + 0.3);
        const barva = f < 0.3 ? c.barva : f < 0.6 ? 0xff6a22 : 0xc23010;
        ohen.dej(c.x, c.y, c.z, r * (1.25 + f), barva, a, c.uhel + f * 1.5);
        zare.dej(c.x, c.y, c.z, r * 0.8, c.barva, a * (1 - f) * 0.6);
      } else if (c.druh === 'kour')
        kour.dej(c.x, c.y, c.z, r, c.barva, c.alfa * (1 - f) * Math.min(1, f * 6), c.uhel + f);
      else {
        const k = 0.05;
        cary.dej(
          c.x,
          c.y,
          c.z,
          c.x - c.vx * k,
          c.y - c.vy * k,
          c.z - c.vz * k,
          r,
          0,
          c.barva,
          c.alfa * (1 - f),
          0,
        );
      }
    }
  }
}

/** Hořící místo: jazyky plamene stoupají, rudnou a mizí. Záře pod nimi osvětluje kouř. */
export function plameny(
  ohen: Zare,
  zare: Zare,
  x: number,
  y: number,
  z: number,
  r: number,
  cas: number,
  seminko: number,
): void {
  const jazyku = 6;
  for (let j = 0; j < jazyku; j++) {
    const q = (cas / 850 + j / jazyku + seminko * 0.37) % 1;
    const bok = Math.sin(j * 2.4 + seminko * 5 + q * 2) * r * 0.55 * (1 - q * 0.6);
    const barva = q < 0.3 ? 0xffc864 : q < 0.65 ? 0xff7a26 : 0xb52c0c;
    const a = Math.min(1, q * 6) * (1 - q) * 0.95;
    ohen.dej(x + bok, y + q * r * 1.9, z, r * (0.95 - 0.5 * q), barva, a, j + q * 2);
  }
  zare.dej(x, y, z, r * (1.5 + 0.12 * Math.sin(cas / 90 + seminko * 3)), 0xff6a20, 0.4);
}
