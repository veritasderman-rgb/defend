// Mapa v PixiJS: noční podklad, koridory, jednotky, letící cíle a všechno, co se kolem nich děje
// (střely, sestřely, dopady, požáry, výpadky proudu). Stav jen čte, nic v něm nemění.

import 'pixi.js/unsafe-eval';
import { Application, Container, Graphics, Sprite, Text, Texture } from 'pixi.js';
import { visibleThreats } from '../../sim';
import type { BojovaUdalost, DruhHrozby, DruhJednotky, GameState, Unit } from '../../sim';
import { BARVY_HROZEB, BARVY_JEDNOTEK, IKONY_HROZEB, IKONY_JEDNOTEK, type Tvar } from '../ikony';
import {
  MESTA,
  POCET_USEKU,
  VH,
  VW,
  ZACATKY,
  bodHrozby,
  bodKoridoru,
  kolmice,
  smerKoridoru,
  stredUseku,
  uhelKoridoru,
} from './geometrie';
import { podkladMapy, texturaKoure, texturaMesta, texturaZare } from './podklad';

const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';

export interface StavMapy {
  state: GameState;
  vybranaJednotka: string | null;
  vybranaHrozba: number | null;
  /** hlavní směry z brífinku, zvýrazněné pulzováním */
  zvyraznit: number[];
  zobrazHrozby: boolean;
  /** čas v ms pro pohyb světel a efektů */
  cas: number;
  /** 0 = noc, 1 = ráno */
  svitani?: number;
  /** skryje jednotky (ranní pohled na škody) */
  bezJednotek?: boolean;
}

export interface PopiskyMapy {
  mesta: string[];
}

interface Strela {
  u: Extract<BojovaUdalost, { typ: 'vystrel' }>;
  od: [number, number];
  start: number;
  let: number;
  /** poslední známé místo cíle */
  kam: [number, number];
  boule: number;
}

interface Vybuch {
  x: number;
  y: number;
  start: number;
  druh: 'sestrel' | 'minuti' | 'dopad' | 'ruseni';
  sila: number;
}

interface Pozar {
  koridor: number;
  dx: number;
  dy: number;
  start: number;
  sila: number;
}

/** Doba letu efektu v ms a barva střely podle jednotky. */
const STRELY: Record<DruhJednotky, { ms: number; barva: number; stopa: number }> = {
  mobilni: { ms: 420, barva: 0xffe082, stopa: 0 },
  zachytne: { ms: 620, barva: 0x7fe9ff, stopa: 0.35 },
  protidronove: { ms: 460, barva: 0xffc27a, stopa: 0.55 },
  reb: { ms: 260, barva: 0xd6a4ff, stopa: 0 },
  stredni: { ms: 560, barva: 0xb7d8ff, stopa: 0.8 },
  stihacka: { ms: 700, barva: 0xffffff, stopa: 0.7 },
  patriot: { ms: 560, barva: 0xffffff, stopa: 1 },
};

/** Sestava skupiny pěti dronů (na mřížce ve směru letu). */
const SESTAVA: [number, number][] = [
  [0, -7],
  [-7, 0],
  [7, 0],
  [-3.6, 7.5],
  [3.8, 7.5],
];

class Zasobnik {
  readonly vrstva = new Container();
  private kusy: Sprite[] = [];
  private n = 0;
  constructor(
    private readonly textura: Texture,
    pricist: boolean,
  ) {
    if (pricist) this.vrstva.blendMode = 'add';
  }
  zacni(): void {
    this.n = 0;
  }
  dej(x: number, y: number, prumer: number, barva: number, alfa: number, uhel = 0): void {
    if (alfa <= 0.004 || prumer <= 0) return;
    let s = this.kusy[this.n];
    if (!s) {
      s = new Sprite(this.textura);
      s.anchor.set(0.5);
      this.kusy.push(s);
      this.vrstva.addChild(s);
    }
    this.n += 1;
    s.visible = true;
    s.position.set(x, y);
    s.width = s.height = prumer;
    s.tint = barva;
    s.alpha = Math.min(1, alfa);
    s.rotation = uhel;
  }
  skonci(): void {
    for (let i = this.n; i < this.kusy.length; i++) (this.kusy[i] as Sprite).visible = false;
  }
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

const DUM: Tvar = [[1, 12, 12, 2, 23, 12, 20, 12, 20, 22, 4, 22, 4, 12]];
const BLESK: Tvar = [[14, 1, 4, 14, 11, 14, 9, 23, 20, 9, 13, 9]];

function barvaOdolnosti(hp: number, max: number, hranice: number): number {
  if (hp <= 0) return 0x8d2b2b;
  if (hp < hranice) return 0xff5a4d;
  if (hp < max * 0.8) return 0xffc44d;
  return 0x8fd6a4;
}

const meziNulouAJednou = (v: number): number => Math.max(0, Math.min(1, v));

export class MapaView {
  private app!: Application;
  private readonly host: HTMLElement;
  private podklad = new Sprite();
  private mestaSvetla: Sprite[] = [];
  private pod = new Graphics();
  private zare!: Zasobnik;
  private kour!: Zasobnik;
  private dyn = new Graphics();
  private popiskyVrstva = new Container();
  private texty: Text[] = [];
  private sirka = 0;
  private vyska = 0;
  private pomer = 1;
  /** násobek velikosti ikon a písma proti telefonu */
  private k = 1;
  private popisky: PopiskyMapy = { mesta: [] };
  private ro: ResizeObserver | null = null;
  private pozice: { id: number; x: number; y: number }[] = [];
  private poziceJednotek = new Map<string, [number, number]>();
  private strely: Strela[] = [];
  private vybuchy: Vybuch[] = [];
  private pozary: Pozar[] = [];
  private hotovo = false;
  private posledni: StavMapy | null = null;
  private dpr = 1;
  private omezPohyb = false;

  private constructor(host: HTMLElement) {
    this.host = host;
  }

  static async vytvor(host: HTMLElement): Promise<MapaView> {
    const m = new MapaView(host);
    m.dpr = Math.min(2, window.devicePixelRatio || 1);
    m.omezPohyb = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    m.app = new Application();
    await m.app.init({
      width: Math.max(300, host.clientWidth || 360),
      height: 300,
      backgroundColor: 0x0a1730,
      antialias: true,
      resolution: m.dpr,
      autoDensity: true,
      preference: 'webgl',
      autoStart: false,
    });
    m.app.canvas.classList.add('mapa-platno');
    m.app.canvas.setAttribute('aria-hidden', 'true');
    host.prepend(m.app.canvas);
    m.zare = new Zasobnik(Texture.from(texturaZare()), true);
    m.kour = new Zasobnik(Texture.from(texturaKoure()), false);
    const svetla = new Container();
    svetla.blendMode = 'add';
    for (let i = 0; i < MESTA.length; i++) {
      const s = new Sprite(Texture.from(texturaMesta(i + 1)));
      s.anchor.set(0.5);
      m.mestaSvetla.push(s);
      svetla.addChild(s);
    }
    m.app.stage.addChild(
      m.podklad,
      svetla,
      m.pod,
      m.kour.vrstva,
      m.zare.vrstva,
      m.dyn,
      m.popiskyVrstva,
    );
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
    if (this.hotovo) this.sestavPopisky();
  }

  /** Nová noc nebo jiná hra: zapomenout rozletěné střely a požáry. */
  vycistiEfekty(): void {
    this.strely = [];
    this.vybuchy = [];
    this.pozary = [];
  }

  private zmenVelikost(): void {
    const w = Math.round(this.host.clientWidth);
    if (w < 60 || w === this.sirka) return;
    this.sirka = w;
    this.pomer = w / VW;
    this.vyska = Math.round(VH * this.pomer);
    this.k = Math.max(0.92, Math.min(1.9, w / 390));
    this.app.renderer.resize(this.sirka, this.vyska);
    const stara = this.podklad.texture;
    this.podklad.texture = Texture.from(podkladMapy(this.sirka, this.vyska, this.dpr));
    this.podklad.width = this.sirka;
    this.podklad.height = this.vyska;
    if (stara !== Texture.EMPTY) stara.destroy(true);
    this.sestavPopisky();
    if (this.posledni) this.vykresli(this.posledni);
  }

  private bod(x: number, y: number): [number, number] {
    return [x * this.pomer, y * this.pomer];
  }

  private stredStitku(koridor: number): [number, number] {
    const m = MESTA[koridor]!;
    const [x, y] = this.bod(m.x, m.y);
    return [x + m.stitek[0] * this.k, y + m.stitek[1] * this.k];
  }

  private sestavPopisky(): void {
    for (const c of this.texty) c.destroy();
    this.texty = [];
    const text = (obsah: string, x: number, y: number, px: number, barva: number): void => {
      const o = new Text({
        text: obsah,
        style: {
          fontFamily: FONT,
          fontSize: px,
          fontWeight: '700',
          fill: barva,
          stroke: { color: 0x050b18, width: 3, join: 'round' },
        },
        resolution: this.dpr,
      });
      o.anchor.set(0.5);
      o.position.set(x, y);
      this.popiskyVrstva.addChild(o);
      this.texty.push(o);
    };
    for (let i = 0; i < MESTA.length; i++) {
      const [x, y] = this.stredStitku(i);
      text(this.popisky.mesta[i] ?? '', x, y - 6 * this.k, 11.5 * this.k, 0xf3f7ff);
      const [zx, zy] = this.bod(...(ZACATKY[i] as [number, number]));
      text(String(i + 1), zx, zy, 11 * this.k, 0xffc9bd);
    }
  }

  // ---------- dotyk ----------

  private lokalni(cx: number, cy: number): [number, number] {
    const r = this.app.canvas.getBoundingClientRect();
    return [cx - r.left, cy - r.top];
  }

  /** Nejbližší letící hrozba v okruhu dotyku. */
  hitHrozba(cx: number, cy: number): number | null {
    const [x, y] = this.lokalni(cx, cy);
    let nej: number | null = null;
    let nejD = 30 * Math.min(1.3, this.k);
    for (const p of this.pozice) {
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < nejD) {
        nejD = d;
        nej = p.id;
      }
    }
    return nej;
  }

  /** Jednotka přímo pod prstem. */
  hitJednotka(cx: number, cy: number): string | null {
    const [x, y] = this.lokalni(cx, cy);
    let nej: string | null = null;
    let nejD = 14 * this.k;
    for (const [id, [px, py]] of this.poziceJednotek) {
      const d = Math.hypot(px - x, py - y);
      if (d < nejD) {
        nejD = d;
        nej = id;
      }
    }
    return nej;
  }

  /** Nejbližší úsek koridoru. */
  hitUsek(cx: number, cy: number): { koridor: number; usek: number } | null {
    const [x, y] = this.lokalni(cx, cy);
    let nej: { koridor: number; usek: number } | null = null;
    let nejD = 34 * this.k;
    for (let k = 0; k < MESTA.length; k++) {
      for (let u = 0; u < POCET_USEKU; u++) {
        const [px, py] = this.bod(...stredUseku(k, u));
        const d = Math.hypot(px - x, py - y);
        if (d < nejD) {
          nejD = d;
          nej = { koridor: k, usek: u };
        }
      }
    }
    return nej;
  }

  // ---------- události boje ----------

  /** Přidá efekty k tomu, co se v simulaci právě stalo. */
  pridejUdalosti(udalosti: BojovaUdalost[], cas: number): void {
    for (const u of udalosti) {
      if (u.typ === 'dopad') {
        const m = MESTA[u.koridor]!;
        const [cx, cy] = this.bod(m.x, m.y);
        const n = this.pozary.length + 1;
        const dx = ((((n * 37) % 17) - 8) / 8) * 9 * this.k;
        const dy = ((((n * 53) % 13) - 6) / 6) * 6 * this.k;
        const sila = u.druh === 'balisticka' ? 1.5 : u.druh === 'plocha' ? 1.25 : 0.9;
        this.vybuchy.push({ x: cx + dx, y: cy + dy, start: cas, druh: 'dopad', sila });
        this.pozary.push({ koridor: u.koridor, dx, dy, start: cas, sila });
        if (this.pozary.length > 26) this.pozary.shift();
        continue;
      }
      const kam = this.bod(...bodHrozby(u.koridor, u.poloha));
      let od = this.poziceJednotek.get(u.unitId);
      if (u.druhJednotky === 'stihacka' || !od) od = [-10, kam[1] + 60 * this.k];
      this.strely.push({
        u,
        od: [od[0], od[1]],
        start: cas,
        let: STRELY[u.druhJednotky].ms,
        kam,
        boule: (u.threatId % 2 ? 1 : -1) * (u.druhJednotky === 'zachytne' ? 0.22 : 0.1),
      });
    }
  }

  // ---------- kreslení ----------

  vykresli(st: StavMapy): void {
    this.posledni = st;
    if (!this.hotovo || this.sirka === 0) return;
    const { k } = this;
    const pulz = this.omezPohyb ? 0.5 : 0.5 + 0.5 * Math.sin(st.cas / 260);
    this.pod.clear();
    this.dyn.clear();
    this.zare.zacni();
    this.kour.zacni();

    const svitani = meziNulouAJednou(st.svitani ?? 0);
    if (svitani > 0) {
      this.pod.rect(0, 0, this.sirka, this.vyska).fill({ color: 0x8fb0d8, alpha: 0.2 * svitani });
      this.zare.dej(
        this.sirka * 1.02,
        this.vyska * 0.42,
        this.sirka * 1.5,
        0xff9d5c,
        0.42 * svitani,
      );
    }
    this.kresliMesta(st, svitani);
    this.kresliKoridory(st, pulz);
    if (st.bezJednotek) this.poziceJednotek.clear();
    else this.kresliJednotky(st, pulz);
    this.kresliPozary(st);
    this.kresliHrozby(st, pulz);
    this.kresliStrely(st);
    this.kresliVybuchy(st.cas);
    this.kresliStitky(st, k);

    this.zare.skonci();
    this.kour.skonci();
    this.app.render();
  }

  private kresliMesta(st: StavMapy, svitani: number): void {
    const b = st.state.balance;
    for (let i = 0; i < MESTA.length; i++) {
      const m = MESTA[i]!;
      const s = this.mestaSvetla[i] as Sprite;
      const [x, y] = this.bod(m.x, m.y);
      s.position.set(x, y);
      s.width = s.height = (i === 0 ? 86 : 70) * this.k;
      const e = st.state.targets.find((t) => t.koridor === i && t.druh === 'energeticky');
      const hp = e ? e.hp / b.cile.odolnost : 1;
      const tma = e !== undefined && e.hp < b.konce.odolnostMin;
      // pod hranicí odolnosti město zhasne, těsně nad ní světla blikají
      let jas = tma ? 0.1 : 0.55 + 0.45 * hp;
      if (!tma && hp < 0.8 && !this.omezPohyb)
        jas *= 0.86 + 0.14 * Math.sin(st.cas / 90 + i * 2) * Math.sin(st.cas / 37);
      s.alpha = jas * (1 - 0.55 * svitani);
    }
  }

  private kresliKoridory(st: StavMapy, pulz: number): void {
    const g = this.pod;
    const { k } = this;
    const b = st.state.balance;
    // kolik jednotek kryje který úsek
    const kryti = MESTA.map(() => new Array<number>(POCET_USEKU).fill(0));
    if (!st.bezJednotek)
      for (const u of st.state.units) {
        if (u.koridor === null || u.druh === 'stihacka' || u.presun) continue;
        const cfg = b.jednotky[u.druh];
        if (cfg.zasoba !== null && st.state.stock[cfg.zasoba] < 1) continue;
        const radek = kryti[u.koridor] as number[];
        if (u.druh === 'patriot') radek[POCET_USEKU - 1]! += 1;
        else
          for (let i = u.usek; i < Math.min(POCET_USEKU, u.usek + cfg.dosah); i++)
            radek[i] = (radek[i] as number) + 1;
      }
    for (let i = 0; i < MESTA.length; i++) {
      const hlavni = st.zvyraznit.includes(i);
      const [zx, zy] = this.bod(...(ZACATKY[i] as [number, number]));
      const [mx, my] = this.bod(MESTA[i]!.x, MESTA[i]!.y);
      if (hlavni) {
        g.moveTo(zx, zy)
          .lineTo(mx, my)
          .stroke({ width: 12 * k, color: 0xff5a3c, alpha: 0.12 + 0.16 * pulz, cap: 'round' });
        this.zare.dej(zx, zy, (56 + 16 * pulz) * k, 0xff5a3c, 0.7);
      }
      for (let u = 0; u < POCET_USEKU; u++) {
        const [ax, ay] = this.bod(...bodKoridoru(i, (u + 0.05) / POCET_USEKU));
        const [bx, by] = this.bod(...bodKoridoru(i, (u + (u === 3 ? 0.78 : 0.95)) / POCET_USEKU));
        const n = (kryti[i] as number[])[u] as number;
        g.moveTo(ax, ay)
          .lineTo(bx, by)
          .stroke({
            width: (n > 0 ? 1.3 + 0.5 * Math.min(4, n) : 1) * k,
            color: n > 0 ? 0x7fc4ff : 0xb9c6da,
            alpha: n > 0 ? 0.26 + 0.07 * Math.min(4, n) : 0.28,
            cap: 'round',
          });
      }
      g.circle(zx, zy, 8.5 * k)
        .fill({ color: 0x3a1118, alpha: 0.92 })
        .stroke({ width: 1.3 * k, color: 0xff6b57, alpha: hlavni ? 1 : 0.75 });
    }
  }

  private mistoJednotky(koridor: number, usek: number, poradi: number): [number, number] {
    const [x, y] = this.bod(...stredUseku(koridor, usek));
    const [nx, ny] = kolmice(koridor);
    const d = (13 + poradi * 17) * this.k;
    return [x + nx * d, y + ny * d];
  }

  private kresliJednotky(st: StavMapy, pulz: number): void {
    const g = this.dyn;
    const { k } = this;
    const b = st.state.balance;
    this.poziceJednotek.clear();
    const naUseku = new Map<string, number>();
    const vybrana = st.state.units.find((u) => u.id === st.vybranaJednotka) ?? null;
    if (vybrana && vybrana.koridor !== null) this.kresliDosah(st, vybrana, pulz);
    for (const u of st.state.units) {
      if (u.koridor === null || u.druh === 'stihacka') continue;
      const cfg = b.jednotky[u.druh];
      const usek = u.druh === 'patriot' ? POCET_USEKU - 1 : u.usek;
      const klic = `${u.koridor}:${usek}`;
      const poradi = naUseku.get(klic) ?? 0;
      naUseku.set(klic, poradi + 1);
      const barva = BARVY_JEDNOTEK[u.druh];
      let [px, py] = this.mistoJednotky(u.koridor, usek, poradi);
      if (u.presun) {
        const celkem = Math.max(1, Math.round(b.casovani.presunMobilni / b.casovani.dt));
        const f = 1 - meziNulouAJednou((u.presun.doTicku - st.state.tick) / celkem);
        const [qx, qy] = this.mistoJednotky(u.presun.koridor, u.presun.usek, 0);
        g.moveTo(px, py)
          .lineTo(qx, qy)
          .stroke({ width: 1.4 * k, color: barva, alpha: 0.45 });
        g.circle(qx, qy, 8 * k).stroke({ width: 1.4 * k, color: barva, alpha: 0.7 });
        px += (qx - px) * f;
        py += (qy - py) * f;
      }
      this.poziceJednotek.set(u.id, [px, py]);
      const prazdna = cfg.zasoba !== null && st.state.stock[cfg.zasoba] < 1;
      const je = u.id === st.vybranaJednotka;
      const alfa = prazdna ? 0.4 : 1;
      if (je) this.zare.dej(px, py, 46 * k, barva, 0.55 + 0.25 * pulz);
      g.circle(px, py, 8.2 * k)
        .fill({ color: 0x0b1526, alpha: 0.94 })
        .stroke({ width: (je ? 2 : 1.1) * k, color: je ? 0xffffff : barva, alpha: alfa });
      kresliTvar(g, IKONY_JEDNOTEK[u.druh], px, py, 10.5 * k, 0, barva, alfa);
      // přebíjení: oblouk, který se zaplňuje
      const zbyva = u.prebitiDoTicku - st.state.tick;
      if (st.state.phase === 'noc' && zbyva > 0 && cfg.prebiti > 0) {
        const f = 1 - meziNulouAJednou((zbyva * b.casovani.dt) / cfg.prebiti);
        const r = 10.6 * k;
        g.moveTo(px, py - r)
          .arc(px, py, r, -Math.PI / 2, -Math.PI / 2 + f * Math.PI * 2)
          .stroke({ width: 1.6 * k, color: barva, alpha: 0.95 });
      }
      if (prazdna)
        g.moveTo(px - 6 * k, py + 6 * k)
          .lineTo(px + 6 * k, py - 6 * k)
          .stroke({ width: 1.8 * k, color: 0xff6b57 });
    }
  }

  private kresliDosah(st: StavMapy, u: Unit, pulz: number): void {
    const g = this.pod;
    const { k } = this;
    const barva = BARVY_JEDNOTEK[u.druh];
    const m = MESTA[u.koridor as number]!;
    if (u.druh === 'patriot') {
      const [x, y] = this.bod(m.x, m.y);
      const r = 34 * k;
      g.circle(x, y, r)
        .fill({ color: barva, alpha: 0.1 })
        .stroke({ width: 1.6 * k, color: barva, alpha: 0.7 + 0.3 * pulz });
      return;
    }
    const cfg = st.state.balance.jednotky[u.druh];
    const [ax, ay] = this.bod(...bodKoridoru(u.koridor as number, u.usek / POCET_USEKU));
    const [bx, by] = this.bod(
      ...bodKoridoru(u.koridor as number, Math.min(1, (u.usek + cfg.dosah) / POCET_USEKU)),
    );
    g.moveTo(ax, ay)
      .lineTo(bx, by)
      .stroke({ width: 13 * k, color: barva, alpha: 0.24 + 0.12 * pulz, cap: 'round' });
  }

  private kresliCil(
    druh: DruhHrozby,
    kusu: number,
    x: number,
    y: number,
    uhel: number,
    cas: number,
    seminko: number,
    alfa = 1,
  ): void {
    const g = this.dyn;
    const { k } = this;
    const barva = BARVY_HROZEB[druh];
    if (druh === 'plocha' || druh === 'balisticka') {
      kresliTvar(
        g,
        IKONY_HROZEB[druh],
        x,
        y,
        (druh === 'balisticka' ? 21 : 19) * k,
        uhel,
        barva,
        alfa,
      );
      return;
    }
    const n = Math.max(1, Math.min(SESTAVA.length, kusu));
    const c = Math.cos(uhel);
    const s = Math.sin(uhel);
    for (let i = 0; i < n; i++) {
      const [ox, oy] = SESTAVA[i] as [number, number];
      const hou = this.omezPohyb ? 0 : Math.sin(cas / 420 + i * 1.9 + seminko) * 0.8;
      const lx = (ox + hou) * k;
      const ly = oy * k;
      kresliTvar(
        g,
        IKONY_HROZEB[druh],
        x + lx * c - ly * s,
        y + lx * s + ly * c,
        8.6 * k,
        uhel,
        barva,
        alfa,
      );
    }
  }

  private kresliHrozby(st: StavMapy, pulz: number): void {
    this.pozice = [];
    if (!st.zobrazHrozby) return;
    const g = this.dyn;
    const { k } = this;
    for (const v of visibleThreats(st.state)) {
      const [x, y] = this.bod(...bodHrozby(v.koridor, v.poloha));
      this.pozice.push({ id: v.id, x, y });
      const druh: DruhHrozby = v.odhalenaNavnada ? 'navnada' : v.druh;
      const barva = BARVY_HROZEB[druh];
      const [dx, dy] = smerKoridoru(v.koridor);
      // stopa za cílem: čím rychlejší, tím delší
      const delka =
        (druh === 'balisticka' ? 90 : druh === 'plocha' ? 54 : druh === 'proudovy' ? 42 : 20) * k;
      const [zx, zy] = this.bod(...(ZACATKY[v.koridor] as [number, number]));
      const uletel = Math.hypot(x - zx, y - zy);
      const dil = 5;
      for (let i = 0; i < dil; i++) {
        const a = Math.min(uletel, (delka * i) / dil + 6 * k);
        const c = Math.min(uletel, (delka * (i + 1)) / dil + 6 * k);
        g.moveTo(x - dx * a, y - dy * a)
          .lineTo(x - dx * c, y - dy * c)
          .stroke({ width: (3 - i * 0.45) * k, color: barva, alpha: 0.5 * (1 - i / dil) });
      }
      this.zare.dej(
        x,
        y,
        (druh === 'balisticka' ? 74 : 44) * k,
        barva,
        druh === 'navnada' ? 0.16 : 0.42,
      );
      if (druh === 'balisticka')
        g.circle(x, y, (15 + 9 * pulz) * k).stroke({
          width: 2 * k,
          color: 0xff2d4a,
          alpha: 0.95 - 0.6 * pulz,
        });
      if (v.id === st.vybranaHrozba) {
        const r = 17 * k;
        for (let i = 0; i < 4; i++) {
          const a = (i * Math.PI) / 2 + Math.PI / 4;
          g.moveTo(x + Math.cos(a - 0.38) * r, y + Math.sin(a - 0.38) * r)
            .arc(x, y, r, a - 0.38, a + 0.38)
            .stroke({ width: 2.2 * k, color: 0xffffff });
        }
      }
      this.kresliCil(druh, v.kusu, x, y, uhelKoridoru(v.koridor), st.cas, v.id);
      if (v.zakazPalby)
        g.circle(x, y, 15 * k).stroke({ width: 1.8 * k, color: 0x9ccaff, alpha: 0.95 });
    }
  }

  private kresliStrely(st: StavMapy): void {
    const g = this.dyn;
    const { k } = this;
    const dal: Strela[] = [];
    for (const s of this.strely) {
      const f = (st.cas - s.start) / s.let;
      const def = STRELY[s.u.druhJednotky];
      // cíl mezitím letí dál: buď ještě existuje, nebo ho dolétáváme jako „ducha“
      const zivy = this.pozice.find((p) => p.id === s.u.threatId);
      if (zivy) s.kam = [zivy.x, zivy.y];
      if (f >= 1) {
        this.vybuchy.push({
          x: s.kam[0],
          y: s.kam[1],
          start: st.cas,
          druh: s.u.druhJednotky === 'reb' ? 'ruseni' : s.u.zasah ? 'sestrel' : 'minuti',
          sila: s.u.druhJednotky === 'patriot' ? 1.35 : 1,
        });
        continue;
      }
      dal.push(s);
      if (s.u.zasah && !zivy)
        this.kresliCil(
          s.u.druh,
          s.u.kusu,
          s.kam[0],
          s.kam[1],
          uhelKoridoru(s.u.koridor),
          st.cas,
          s.u.threatId,
        );
      const [ax, ay] = s.od;
      const [bx, by] = s.kam;
      const kx = (ax + bx) / 2 - (by - ay) * s.boule;
      const ky = (ay + by) / 2 + (bx - ax) * s.boule;
      const na = (t: number): [number, number] => {
        const q = 1 - t;
        return [q * q * ax + 2 * q * t * kx + t * t * bx, q * q * ay + 2 * q * t * ky + t * t * by];
      };
      if (s.u.druhJednotky === 'mobilni') {
        // svítící střely: krátké čárky v dávce
        for (let i = 0; i < 7; i++) {
          const t = f * 1.5 - i * 0.09;
          if (t < 0 || t > 1) continue;
          const [x, y] = na(t);
          const [x2, y2] = na(Math.max(0, t - 0.07));
          g.moveTo(x2, y2)
            .lineTo(x, y)
            .stroke({ width: 1.5 * k, color: def.barva, alpha: 0.95 });
        }
        this.zare.dej(ax, ay, 20 * k, def.barva, 0.6 * (1 - f));
        continue;
      }
      if (s.u.druhJednotky === 'reb') {
        for (let i = 0; i < 3; i++) {
          const r = ((f + i / 3) % 1) * 26 * k;
          g.circle(ax, ay, r).stroke({
            width: 1.4 * k,
            color: def.barva,
            alpha: 0.8 * (1 - r / (26 * k)),
          });
        }
        continue;
      }
      const e = f * f * (1.6 - 0.6 * f);
      const [x, y] = na(e);
      if (def.stopa > 0) {
        const dilu = 9;
        for (let i = 0; i < dilu; i++) {
          const t1 = (e * i) / dilu;
          const t2 = (e * (i + 1)) / dilu;
          const [x1, y1] = na(t1);
          const [x2, y2] = na(t2);
          g.moveTo(x1, y1)
            .lineTo(x2, y2)
            .stroke({
              width: (0.8 + 1.5 * def.stopa) * k,
              color: def.barva,
              alpha: (def.stopa * 0.75 * (i + 1)) / dilu,
            });
        }
      }
      this.zare.dej(x, y, (18 + 16 * def.stopa) * k, def.barva, 0.95);
      if (def.stopa > 0.5) this.zare.dej(ax, ay, 34 * k, 0xffb46b, 0.8 * (1 - f) ** 2);
      g.circle(x, y, 1.7 * k).fill({ color: 0xffffff });
    }
    this.strely = dal;
  }

  private kresliVybuchy(cas: number): void {
    const g = this.dyn;
    const { k } = this;
    const dal: Vybuch[] = [];
    for (const v of this.vybuchy) {
      const doba = v.druh === 'dopad' ? 1500 : v.druh === 'sestrel' ? 850 : 380;
      const f = (cas - v.start) / doba;
      if (f >= 1) continue;
      dal.push(v);
      const z = 1 - f;
      const r = v.sila * k;
      if (v.druh === 'minuti') {
        g.circle(v.x, v.y, (3 + 8 * f) * r).stroke({
          width: 1.2 * k,
          color: 0xaab6c8,
          alpha: 0.6 * z,
        });
        continue;
      }
      if (v.druh === 'ruseni') {
        g.circle(v.x, v.y, (4 + 16 * f) * r).stroke({ width: 2 * k, color: 0xd6a4ff, alpha: z });
        this.zare.dej(v.x, v.y, 44 * r, 0xb983ff, 0.8 * z);
        continue;
      }
      const dopad = v.druh === 'dopad';
      // záblesk je malý, teplý a náběh má pozvolný: velké bílé blikání je riziko pro fotosenzitivní lidi
      const zablesk = Math.min(1, f * 14) * Math.max(0, 1 - f * 3.2);
      this.zare.dej(v.x, v.y, (dopad ? 58 : 46) * r, 0xffe3b8, this.omezPohyb ? 0 : 0.75 * zablesk);
      this.zare.dej(
        v.x,
        v.y,
        (dopad ? 84 : 58) * r * (0.6 + 0.5 * f),
        dopad ? 0xff6a2b : 0xffb35c,
        z * z,
      );
      g.circle(v.x, v.y, (4 + (dopad ? 34 : 19) * Math.sqrt(f)) * r).stroke({
        width: (dopad ? 2.4 : 1.5) * k * z,
        color: dopad ? 0xff8a5c : 0xffe0b0,
        alpha: 0.85 * z,
      });
      // odletující trosky
      const n = dopad ? 11 : 8;
      for (let i = 0; i < n; i++) {
        const a = i * 2.4 + v.start * 0.01;
        const d = (7 + ((i * 7) % 5) * 3.4) * Math.sqrt(f) * r * (dopad ? 1.35 : 1);
        const px = v.x + Math.cos(a) * d;
        const py = v.y + Math.sin(a) * d + 9 * f * f * r;
        g.circle(px, py, 1.15 * k * z).fill({ color: i % 3 ? 0xffc06a : 0xffffff, alpha: z });
      }
      if (!dopad)
        this.kour.dej(
          v.x,
          v.y - 5 * f * k,
          (14 + 26 * f) * r,
          0x9aa7ba,
          0.32 * z * Math.min(1, f * 5),
          a0(v),
        );
    }
    this.vybuchy = dal;
  }

  /** Požáry po dopadech hoří do rána a táhne se z nich kouř. */
  private kresliPozary(st: StavMapy): void {
    const { k } = this;
    for (let i = 0; i < this.pozary.length; i++) {
      const p = this.pozary[i] as Pozar;
      const m = MESTA[p.koridor]!;
      const [cx, cy] = this.bod(m.x, m.y);
      const x = cx + p.dx;
      const y = cy + p.dy;
      const vek = st.cas - p.start;
      const sila = p.sila * (0.45 + 0.55 * Math.exp(-vek / 60000)) * meziNulouAJednou(vek / 500);
      const mih = this.omezPohyb ? 1 : 0.82 + 0.18 * Math.sin(st.cas / 70 + i * 2.1);
      this.zare.dej(x, y, 30 * k * sila * mih, 0xff5a1f, 0.85 * mih);
      this.zare.dej(x, y, 11 * k * sila, 0xffd08a, 0.9 * mih);
      for (let j = 0; j < 4; j++) {
        const f = this.omezPohyb ? (j + 0.5) / 4 : (vek / 5200 + j / 4) % 1;
        this.kour.dej(
          x + (6 + 16 * f) * f * k,
          y - 30 * f * k,
          (8 + 24 * f) * k * sila,
          0x55607a,
          0.5 * (1 - f) * Math.min(1, f * 6),
          j * 1.7 + f,
        );
      }
    }
  }

  /** Štítek města: název, pruh obytné čtvrti a pruh energetického uzlu. */
  private kresliStitky(st: StavMapy, k: number): void {
    const g = this.dyn;
    const b = st.state.balance;
    const max = b.cile.odolnost;
    const hranice = b.konce.odolnostMin;
    for (let i = 0; i < MESTA.length; i++) {
      const [x, y] = this.stredStitku(i);
      for (const t of st.state.targets) {
        if (t.koridor !== i) continue;
        const ox = x + (t.druh === 'obytna' ? -26 : 3) * k;
        const oy = y + 6.5 * k;
        const barva = barvaOdolnosti(t.hp, max, hranice);
        kresliTvar(g, t.druh === 'obytna' ? DUM : BLESK, ox + 3 * k, oy, 8.5 * k, 0, barva);
        g.roundRect(ox + 8.5 * k, oy - 1.8 * k, 15 * k, 3.6 * k, 1.8 * k).fill({
          color: 0x050b18,
          alpha: 0.85,
        });
        if (t.hp > 0)
          g.roundRect(ox + 8.5 * k, oy - 1.8 * k, (15 * k * t.hp) / max, 3.6 * k, 1.8 * k).fill({
            color: barva,
          });
      }
    }
  }

  zrus(): void {
    this.ro?.disconnect();
    this.app.destroy(true, { children: true });
  }
}

function a0(v: Vybuch): number {
  return (v.x + v.y) % 6.28;
}
