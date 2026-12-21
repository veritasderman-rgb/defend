// Radarová mapa v PixiJS: obrys, koridory, jednotky s dosahem, cíle měst a letící hrozby.

import 'pixi.js/unsafe-eval';
import { Application, Container, Graphics, Text } from 'pixi.js';
import { visibleThreats } from '../../sim';
import type { GameState, VisibleThreat } from '../../sim';
import { BARVY_HROZEB, BARVY_JEDNOTEK, IKONY_HROZEB, IKONY_JEDNOTEK, type Tvar } from '../ikony';
import {
  MESTA,
  OBRYS,
  POCET_USEKU,
  VH,
  VW,
  ZACATKY,
  bodHrozby,
  bodKoridoru,
  stredUseku,
  uhelKoridoru,
} from './geometrie';

const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';

export interface StavMapy {
  state: GameState;
  vybranaJednotka: string | null;
  vybranaHrozba: number | null;
  /** hlavní směry z brífinku, zvýrazněné pulzováním */
  zvyraznit: number[];
  zobrazHrozby: boolean;
  /** čas v ms pro pulzování */
  cas: number;
}

export interface PopiskyMapy {
  mesta: string[];
}

function kresliTvar(
  g: Graphics,
  tvar: Tvar,
  cx: number,
  cy: number,
  velikost: number,
  uhel: number,
  barva: number,
  alfa = 1,
): void {
  const k = velikost / 24;
  const c = Math.cos(uhel);
  const s = Math.sin(uhel);
  for (const poly of tvar) {
    const pts: number[] = [];
    for (let i = 0; i < poly.length; i += 2) {
      const px = ((poly[i] as number) - 12) * k;
      const py = ((poly[i + 1] as number) - 12) * k;
      pts.push(cx + px * c - py * s, cy + px * s + py * c);
    }
    g.poly(pts).fill({ color: barva, alpha: alfa });
  }
}

const DUM: Tvar = [[0, 6, 6, 0, 12, 6, 10, 6, 10, 12, 2, 12, 2, 6]];
const BLESK: Tvar = [[7, 0, 2, 7, 5, 7, 4, 12, 10, 5, 6, 5]];

function barvaOdolnosti(hp: number, max: number, hranice: number): number {
  if (hp <= 0) return 0x7f1d1d;
  if (hp < hranice) return 0xe53935;
  if (hp < max * 0.8) return 0xffb300;
  return 0x66bb6a;
}

export class MapaView {
  private app!: Application;
  private readonly host: HTMLElement;
  private pozadi = new Graphics();
  private texty = new Container();
  private dyn = new Graphics();
  private stitky = new Container();
  private poolTextu = new Map<number, Text>();
  private sirka = 0;
  private vyska = 0;
  private pomer = 1;
  private popisky: PopiskyMapy = { mesta: [] };
  private ro: ResizeObserver | null = null;
  private pozice: { id: number; x: number; y: number }[] = [];
  private hotovo = false;
  private posledni: StavMapy | null = null;

  private constructor(host: HTMLElement) {
    this.host = host;
  }

  static async vytvor(host: HTMLElement): Promise<MapaView> {
    const m = new MapaView(host);
    m.app = new Application();
    await m.app.init({
      width: Math.max(300, host.clientWidth || 360),
      height: 300,
      backgroundColor: 0x04100b,
      antialias: true,
      resolution: Math.min(2, window.devicePixelRatio || 1),
      autoDensity: true,
      preference: 'webgl',
      autoStart: false,
    });
    m.app.canvas.classList.add('mapa-platno');
    m.app.canvas.setAttribute('aria-hidden', 'true');
    host.appendChild(m.app.canvas);
    m.app.stage.addChild(m.pozadi, m.texty, m.dyn, m.stitky);
    m.hotovo = true;
    m.zmenVelikost();
    m.ro = new ResizeObserver(() => m.zmenVelikost());
    m.ro.observe(host);
    return m;
  }

  platno(): HTMLCanvasElement {
    return this.app.canvas;
  }

  nastavPopisky(p: PopiskyMapy): void {
    this.popisky = p;
    if (this.hotovo) this.prekresliPozadi();
  }

  private zmenVelikost(): void {
    const w = Math.max(280, this.host.clientWidth);
    if (w === this.sirka) return;
    this.sirka = w;
    this.pomer = w / VW;
    this.vyska = Math.round(VH * this.pomer);
    this.app.renderer.resize(this.sirka, this.vyska);
    this.prekresliPozadi();
    if (this.posledni) this.vykresli(this.posledni);
  }

  private bod(x: number, y: number): [number, number] {
    return [x * this.pomer, y * this.pomer];
  }

  private prekresliPozadi(): void {
    const g = this.pozadi;
    g.clear();
    for (const c of this.texty.removeChildren()) c.destroy();
    const s = this.pomer;
    g.rect(0, 0, this.sirka, this.vyska).fill({ color: 0x04100b });
    // souřadnicová síť
    for (let x = 0; x <= VW; x += 120) {
      g.moveTo(x * s, 0)
        .lineTo(x * s, this.vyska)
        .stroke({ width: 1, color: 0x123524, alpha: 0.6 });
    }
    for (let y = 0; y <= VH; y += 120) {
      g.moveTo(0, y * s)
        .lineTo(this.sirka, y * s)
        .stroke({ width: 1, color: 0x123524, alpha: 0.6 });
    }
    // obrys země
    const pts = OBRYS.map((v) => v * s);
    g.poly(pts).fill({ color: 0x0c2a1b }).stroke({ width: 1.5, color: 0x3f8f63, alpha: 0.9 });
    // koridory
    for (let k = 0; k < ZACATKY.length; k++) {
      const [x0, y0] = this.bod(...(ZACATKY[k] as [number, number]));
      const m = MESTA[k]!;
      const [x1, y1] = this.bod(m.x, m.y);
      const dx = x1 - x0;
      const dy = y1 - y0;
      const delka = Math.hypot(dx, dy);
      const kroku = Math.floor(delka / 9);
      for (let i = 0; i < kroku; i += 2) {
        g.moveTo(x0 + (dx * i) / kroku, y0 + (dy * i) / kroku)
          .lineTo(x0 + (dx * (i + 1)) / kroku, y0 + (dy * (i + 1)) / kroku)
          .stroke({ width: 1.5, color: 0x5f9f7f, alpha: 0.85 });
      }
      // značky mezi úseky
      const nx = -dy / delka;
      const ny = dx / delka;
      for (let u = 1; u < POCET_USEKU; u++) {
        const px = x0 + (dx * u) / POCET_USEKU;
        const py = y0 + (dy * u) / POCET_USEKU;
        g.moveTo(px - nx * 5, py - ny * 5)
          .lineTo(px + nx * 5, py + ny * 5)
          .stroke({ width: 1.5, color: 0x5f9f7f, alpha: 0.9 });
      }
      // začátek koridoru: trojúhelník a číslo
      g.circle(x0, y0, 9).fill({ color: 0x1b3a2b }).stroke({ width: 1.5, color: 0x8fd0ae });
      const cislo = new Text({
        text: String(k + 1),
        style: { fontFamily: FONT, fontSize: 12, fontWeight: '700', fill: 0xd6f5e3 },
        resolution: Math.min(2, window.devicePixelRatio || 1),
      });
      cislo.anchor.set(0.5);
      cislo.position.set(x0, y0);
      this.texty.addChild(cislo);
    }
    // města
    for (let k = 0; k < MESTA.length; k++) {
      const m = MESTA[k]!;
      const [x, y] = this.bod(m.x, m.y);
      g.circle(x, y, 5).fill({ color: 0xd6f5e3 });
      const nazev = this.popisky.mesta[k] ?? '';
      const txt = new Text({
        text: nazev,
        style: {
          fontFamily: FONT,
          fontSize: 12,
          fontWeight: '600',
          fill: 0xe8fff1,
          stroke: { color: 0x04100b, width: 3 },
        },
        resolution: Math.min(2, window.devicePixelRatio || 1),
      });
      txt.anchor.set(0.5, 1);
      txt.position.set(x, y - 10);
      this.texty.addChild(txt);
    }
  }

  /** Souřadnice události vůči plátnu. */
  private lokalni(cx: number, cy: number): [number, number] {
    const r = this.app.canvas.getBoundingClientRect();
    return [cx - r.left, cy - r.top];
  }

  /** Nejbližší letící hrozba v okruhu dotyku. */
  hitHrozba(cx: number, cy: number): number | null {
    const [x, y] = this.lokalni(cx, cy);
    let nej: number | null = null;
    let nejD = 30;
    for (const p of this.pozice) {
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < nejD) {
        nejD = d;
        nej = p.id;
      }
    }
    return nej;
  }

  /** Nejbližší úsek koridoru (střed úseku do 40 px). */
  hitUsek(cx: number, cy: number): { koridor: number; usek: number } | null {
    const [x, y] = this.lokalni(cx, cy);
    let nej: { koridor: number; usek: number } | null = null;
    let nejD = 40;
    for (let k = 0; k < MESTA.length; k++) {
      for (let u = 0; u < POCET_USEKU; u++) {
        const [vx, vy] = stredUseku(k, u);
        const [px, py] = this.bod(vx, vy);
        const d = Math.hypot(px - x, py - y);
        if (d < nejD) {
          nejD = d;
          nej = { koridor: k, usek: u };
        }
      }
    }
    return nej;
  }

  vykresli(st: StavMapy): void {
    this.posledni = st;
    if (!this.hotovo || this.sirka === 0) return;
    const g = this.dyn;
    g.clear();
    const s = this.pomer;
    const b = st.state.balance;
    const pulz = 0.5 + 0.5 * Math.sin(st.cas / 260);

    // zvýrazněné hlavní směry
    for (const k of st.zvyraznit) {
      const [x0, y0] = this.bod(...(ZACATKY[k] as [number, number]));
      const m = MESTA[k]!;
      const [x1, y1] = this.bod(m.x, m.y);
      g.moveTo(x0, y0)
        .lineTo(x1, y1)
        .stroke({ width: 7, color: 0xffa000, alpha: 0.25 + 0.3 * pulz });
      g.circle(x0, y0, 13 + 3 * pulz).stroke({ width: 2, color: 0xffa000, alpha: 0.9 });
    }

    // dosahy a jednotky
    const naUseku = new Map<string, number>();
    const pocetNaUseku = new Map<string, number>();
    for (const u of st.state.units) {
      if (u.koridor === null || u.druh === 'stihacka') continue;
      const key = `${u.koridor}:${u.druh === 'patriot' ? 3 : u.usek}`;
      pocetNaUseku.set(key, (pocetNaUseku.get(key) ?? 0) + 1);
    }
    const pocetPasma = new Map<number, number>();
    for (const u of st.state.units) {
      if (u.koridor === null || u.druh === 'stihacka') continue;
      const cfg = b.jednotky[u.druh];
      const vybrana = st.vybranaJednotka === u.id;
      const barva = BARVY_JEDNOTEK[u.druh];
      const usek = u.druh === 'patriot' ? POCET_USEKU - 1 : u.usek;
      const key = `${u.koridor}:${usek}`;
      const idx = naUseku.get(key) ?? 0;
      naUseku.set(key, idx + 1);
      const celkem = pocetNaUseku.get(key) ?? 1;
      const [ax, ay] = bodKoridoru(u.koridor, usek / POCET_USEKU);
      const [bx, by] = bodKoridoru(
        u.koridor,
        Math.min(1, (usek + Math.max(1, cfg.dosah)) / POCET_USEKU),
      );
      const [sx, sy] = stredUseku(u.koridor, usek);
      const m = MESTA[u.koridor]!;
      const z = ZACATKY[u.koridor] as [number, number];
      const dx = m.x - z[0];
      const dy = m.y - z[1];
      const dl = Math.hypot(dx, dy);
      const nx = -dy / dl;
      const ny = dx / dl;
      const tx = dx / dl;
      const ty = dy / dl;
      // pásmo dosahu podél koridoru
      const pas = pocetPasma.get(u.koridor) ?? 0;
      pocetPasma.set(u.koridor, pas + 1);
      const odsazeni = (6 + (pas % 4) * 4) * (1 / s);
      if (cfg.dosahTyp === 'mesto') {
        const [cx, cy] = this.bod(m.x, m.y);
        g.circle(cx, cy, 24).stroke({
          width: vybrana ? 3 : 1.5,
          color: barva,
          alpha: vybrana ? 0.95 : 0.5,
        });
      } else {
        const [p0x, p0y] = this.bod(ax + nx * odsazeni, ay + ny * odsazeni);
        const [p1x, p1y] = this.bod(bx + nx * odsazeni, by + ny * odsazeni);
        g.moveTo(p0x, p0y)
          .lineTo(p1x, p1y)
          .stroke({ width: vybrana ? 6 : 3, color: barva, alpha: vybrana ? 0.9 : 0.45 });
      }
      // ikona
      const posun = (idx - (celkem - 1) / 2) * 15;
      const stranaPx = 15;
      const [ix, iy] = this.bod(sx, sy);
      const px = ix + (nx * stranaPx + tx * posun);
      const py = iy + (ny * stranaPx + ty * posun);
      if (vybrana)
        g.circle(px, py, 13).stroke({ width: 2, color: 0xffffff, alpha: 0.5 + 0.4 * pulz });
      const presouva = u.presun !== null;
      kresliTvar(g, IKONY_JEDNOTEK[u.druh], px, py, 17, 0, barva, presouva ? 0.4 : 1);
      if (presouva && u.presun) {
        const [qx, qy] = stredUseku(u.presun.koridor, u.presun.usek);
        const [dxp, dyp] = this.bod(qx, qy);
        g.moveTo(px, py).lineTo(dxp, dyp).stroke({ width: 1.5, color: 0xffffff, alpha: 0.5 });
        g.circle(dxp, dyp, 6).stroke({ width: 1.5, color: barva, alpha: 0.9 });
      }
    }

    // cíle měst: obytná čtvrť vlevo, energetický uzel vpravo
    const max = b.cile.odolnost;
    const hranice = b.konce.odolnostMin;
    for (const t of st.state.targets) {
      const m = MESTA[t.koridor]!;
      const [cx, cy] = this.bod(m.x, m.y);
      const dx = t.druh === 'obytna' ? -13 : 13;
      const ox = cx + dx;
      const oy = cy + 14;
      const barva = barvaOdolnosti(t.hp, max, hranice);
      kresliTvar(
        g,
        t.druh === 'obytna' ? DUM : BLESK,
        ox,
        oy,
        24 * 0.55,
        0,
        barva,
        t.hp <= 0 ? 0.6 : 1,
      );
      // pruh odolnosti
      g.rect(ox - 8, oy + 9, 16, 3).fill({ color: 0x20352a });
      g.rect(ox - 8, oy + 9, (16 * t.hp) / max, 3).fill({ color: barva });
      if (t.druh === 'energeticky' && t.hp < hranice) {
        g.moveTo(ox - 8, oy - 8)
          .lineTo(ox + 8, oy + 8)
          .stroke({ width: 2, color: 0xe53935 });
      }
    }

    // hrozby
    this.pozice = [];
    const videne: Set<number> = new Set();
    if (st.zobrazHrozby) {
      const hroz: VisibleThreat[] = visibleThreats(st.state);
      for (const v of hroz) {
        videne.add(v.id);
        const [vx, vy] = bodHrozby(v.koridor, v.poloha);
        const [x, y] = this.bod(vx, vy);
        this.pozice.push({ id: v.id, x, y });
        const odhal = v.odhalenaNavnada;
        const barva = odhal ? BARVY_HROZEB.navnada : BARVY_HROZEB[v.druh];
        const uhel = uhelKoridoru(v.koridor);
        const bal = v.druh === 'balisticka';
        const velikost = bal ? 24 : v.druh === 'plocha' ? 22 : 19;
        if (bal) {
          g.circle(x, y, 18 + 8 * pulz).stroke({
            width: 2,
            color: 0xff1744,
            alpha: 0.9 - 0.5 * pulz,
          });
        }
        if (v.id === st.vybranaHrozba) {
          g.circle(x, y, 20).stroke({ width: 2.5, color: 0xffffff, alpha: 0.95 });
        }
        kresliTvar(g, IKONY_HROZEB[odhal ? 'navnada' : v.druh], x, y, velikost, uhel, barva, 1);
        if (odhal) {
          g.moveTo(x - 9, y - 9)
            .lineTo(x + 9, y + 9)
            .stroke({ width: 2, color: 0xffffff });
          g.moveTo(x + 9, y - 9)
            .lineTo(x - 9, y + 9)
            .stroke({ width: 2, color: 0xffffff });
        }
        if (v.zakazPalby) {
          g.circle(x, y, 15).stroke({ width: 2, color: 0x90caf9, alpha: 0.9 });
        }
        // počet kusů ve skupině
        if (v.kusu > 1) {
          let txt = this.poolTextu.get(v.id);
          if (!txt) {
            txt = new Text({
              text: `×${v.kusu}`,
              style: {
                fontFamily: FONT,
                fontSize: 10,
                fontWeight: '700',
                fill: 0xffffff,
                stroke: { color: 0x04100b, width: 3 },
              },
              resolution: Math.min(2, window.devicePixelRatio || 1),
            });
            txt.anchor.set(0, 0.5);
            this.stitky.addChild(txt);
            this.poolTextu.set(v.id, txt);
          }
          txt.visible = true;
          txt.position.set(x + 11, y - 10);
        }
      }
    }
    for (const [id, txt] of this.poolTextu) {
      if (!videne.has(id)) {
        this.stitky.removeChild(txt);
        txt.destroy();
        this.poolTextu.delete(id);
      }
    }
    this.app.render();
  }

  zrus(): void {
    this.ro?.disconnect();
    this.app.destroy(true, { children: true });
  }
}
