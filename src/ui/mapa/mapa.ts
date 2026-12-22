// Bojiště ve 3D (Three.js): krajina, města, technika, letící cíle a všechno, co se kolem nich děje.
// Stav hry jen čte, nic v něm nemění.

import {
  CanvasTexture,
  Color,
  DirectionalLight,
  HemisphereLight,
  MathUtils,
  PerspectiveCamera,
  PointLight,
  Scene,
  Vector3,
} from 'three';
import { visibleThreats } from '../../sim';
import type {
  BojovaUdalost,
  DruhHrozby,
  DruhJednotky,
  GameState,
  Unit,
  VisibleThreat,
} from '../../sim';
import { el } from '../dom';
import type { CilUkazatele } from '../ukol';
import { BARVY_HROZEB, BARVY_JEDNOTEK, ikonaHrozby } from '../ikony';
import { Castice3D, plameny } from '../svet/castice';
import { Cary, Kruhy, Zare } from '../svet/kresby';
import { Kusy } from '../svet/kusy';
import { Platno } from '../svet/platno';
import {
  Mesto3D,
  jeUkrajina,
  krajina,
  more,
  naSvet,
  texturaOkenMest,
  vyskaZeme,
} from '../svet/teren';
import { ZemniScena } from '../svet/zemni';
import { MESTA, POCET_USEKU, bodKoridoru, kolmice, smerKoridoru, stredUseku } from './geometrie';
import { texturaKoure, texturaZare } from './podklad';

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
  ukazatel?: CilUkazatele | null;
}

export interface PopiskyMapy {
  mesta: string[];
}

type Vystrel = Extract<BojovaUdalost, { typ: 'vystrel' }>;
type Bod = [number, number, number];

interface Strela {
  u: Vystrel;
  od: Bod;
  kam: Bod;
  start: number;
  let: number;
  bok: number;
  hotova: boolean;
}

interface Pozar {
  x: number;
  y: number;
  z: number;
  start: number;
  sila: number;
}

interface Vrak {
  druh: DruhHrozby;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  kurz: number;
  toceni: number;
}

/** Doba letu v ms a barva střely podle jednotky. */
const STRELY: Record<DruhJednotky, { ms: number; barva: number }> = {
  mobilni: { ms: 520, barva: 0xffd27a },
  zachytne: { ms: 900, barva: 0x7fe9ff },
  protidronove: { ms: 620, barva: 0xffc27a },
  reb: { ms: 420, barva: 0xd6a4ff },
  stredni: { ms: 780, barva: 0xcfe2ff },
  stihacka: { ms: 1500, barva: 0xffffff },
  patriot: { ms: 800, barva: 0xffffff },
};

const SESTAVA: [number, number][] = [
  [0, 1.7],
  [-1.7, 0],
  [1.7, 0],
  [-3.2, -1.7],
  [3.2, -1.7],
];

const VYSKA_LETU: Record<DruhHrozby, number> = {
  vrtulovy: 5,
  proudovy: 6,
  navnada: 5,
  plocha: 3.6,
  balisticka: 5,
};

const meziNulouAJednou = (v: number): number => Math.max(0, Math.min(1, v));

export class MapaView {
  private readonly platno3d: Platno;
  private readonly scena = new Scene();
  private readonly kamera = new PerspectiveCamera(38, 1, 1, 900);
  private readonly mesta: Mesto3D[] = [];
  private readonly zeme = krajina();
  private readonly more = more();
  private readonly nebe = new HemisphereLight(0x9db8ee, 0x2a3040, 1.7);
  private readonly mesic = new DirectionalLight(0xbcd2ff, 2.1);
  private readonly blesky = [new PointLight(0xffa050, 0, 40), new PointLight(0xffa050, 0, 40)];
  private bleskIndex = 0;
  private readonly zare: Zare;
  private readonly kour: Zare;
  private readonly ohen: Zare;
  private readonly cary = new Cary(900, true);
  private readonly koridory = new Cary(260, true);
  private readonly kruhy = new Kruhy(160);
  private readonly castice = new Castice3D();
  private readonly hrozby: Record<DruhHrozby, Kusy>;
  private readonly jednotky: Record<DruhJednotky, Kusy>;
  private readonly zachytny = new Kusy('zachytnyDron', 3.4, 40);
  private readonly rakety = new Kusy('raketa', 0.42, 40);
  /** pohled ze země: úvod, střelec, odveta */
  readonly zem: ZemniScena;

  private readonly stitky: HTMLElement;
  private readonly stitkyMest: {
    koren: HTMLElement;
    nazev: HTMLElement;
    dum: HTMLElement;
    blesk: HTMLElement;
  }[] = [];
  private readonly cisla: HTMLElement[] = [];
  /** počty sestřelených, které chvíli stoupají nad místem zásahu */
  private readonly pocty: { koren: HTMLElement; bod: Bod; start: number }[] = [];
  private readonly tlCele: HTMLButtonElement;

  private pozice: { id: number; x: number; y: number; bod: Bod }[] = [];
  private poziceJednotek = new Map<string, Bod>();
  private strely: Strela[] = [];
  private pozary: Pozar[] = [];
  private vraky: Vrak[] = [];
  private readonly stanoviste = new Map<number, number>();
  private readonly mista = new Map<number, [number, number][]>();
  private posledniCas = 0;
  private otres = 0;
  private zvetseni = 1;
  private readonly v = new Vector3();

  // kamera: kam se dívá, z jaké dálky a pod jakým úhlem
  private pohled = { x: 0, z: 0, d: 150, az: 0, el: 0.95 };
  private cilPohledu = { ...this.pohled };
  private rucni = false;
  /** kdy hráč naposledy sáhl na kameru */
  private dotykCas = 0;
  private soustredeni: number | null = null;
  /** město vybral hráč klepnutím, režie ho nemění */
  private pevne = false;
  private drzDo = 0;

  /** klepnutí na plátno (ne tažení), souřadnice v okně */
  naKlepnuti: ((cx: number, cy: number) => boolean) | null = null;
  /** zvuk nebo jiná reakce na to, co je právě vidět */
  naEfekt: ((druh: 'zasah' | 'minuti' | 'dopad', pan: number, sila: number) => void) | null = null;

  private constructor(host: HTMLElement) {
    this.platno3d = new Platno(host);
    const tz = new CanvasTexture(texturaZare());
    const tk = new CanvasTexture(texturaKoure());
    this.zare = new Zare(700, tz, true);
    this.kour = new Zare(400, tk, false);
    this.ohen = new Zare(400, tk, true);
    const lambert = (druh: DruhHrozby, m: number, n: number): Kusy => new Kusy(druh, m, n);
    this.hrozby = {
      vrtulovy: lambert('vrtulovy', 0.62, 260),
      proudovy: lambert('proudovy', 0.62, 260),
      navnada: lambert('navnada', 0.72, 160),
      plocha: lambert('plocha', 0.5, 40),
      balisticka: lambert('balisticka', 0.62, 12),
    };
    this.jednotky = {
      mobilni: new Kusy('mobilni', 0.62, 16),
      zachytne: new Kusy('zachytne', 0.62, 12),
      protidronove: new Kusy('protidronove', 0.62, 8),
      reb: new Kusy('reb', 0.5, 8),
      stredni: new Kusy('stredni', 0.44, 8),
      patriot: new Kusy('patriot', 0.36, 6),
      stihacka: new Kusy('stihacka', 0.42, 6),
    };
    const s = this.scena;
    s.background = new Color(0x050b18);
    this.mesic.position.set(-40, 60, -30);
    s.add(this.nebe, this.mesic, ...this.blesky, this.more, this.zeme);
    const okna = texturaOkenMest();
    for (let i = 0; i < MESTA.length; i++) {
      const m = new Mesto3D(i, okna);
      this.mesta.push(m);
      s.add(m.skupina);
    }
    for (const k of [
      ...Object.values(this.hrozby),
      ...Object.values(this.jednotky),
      this.zachytny,
      this.rakety,
    ])
      s.add(k.sit);
    this.koridory.sit.renderOrder = 1;
    this.kruhy.sit.renderOrder = 2;
    this.kour.sit.renderOrder = 3;
    this.cary.sit.renderOrder = this.ohen.sit.renderOrder = 4;
    this.zare.sit.renderOrder = 5;
    s.add(
      this.koridory.sit,
      this.kruhy.sit,
      this.kour.sit,
      this.ohen.sit,
      this.cary.sit,
      this.zare.sit,
    );

    // popisky měst jsou obyčejný text nad plátnem: ostré v každém jazyce
    this.stitky = el('div', { cls: 'stitky' });
    MESTA.forEach(() => {
      const nazev = el('span', { cls: 'stitek-nazev' });
      const dum = el('i', { cls: 'stitek-dum' });
      const blesk = el('i', { cls: 'stitek-blesk' });
      const koren = el(
        'div',
        { cls: 'stitek' },
        nazev,
        el('span', { cls: 'stitek-stav' }, dum, blesk),
      );
      this.stitkyMest.push({ koren, nazev, dum, blesk });
      this.stitky.appendChild(koren);
      const c = el('span', { cls: 'stitek-cislo', attrs: { 'aria-hidden': 'true' } });
      c.appendChild(ikonaHrozby('vrtulovy', 14));
      this.cisla.push(c);
      this.stitky.appendChild(c);
    });
    this.tlCele = el('button', {
      cls: ['tl', 'cela-mapa', 'skryto'],
      text: '⤢',
      attrs: { type: 'button' },
      on: { click: () => this.celaMapa() },
    });
    for (let i = 0; i < 6; i++) {
      const koren = el('span', { cls: 'sestrel-pocet', attrs: { 'aria-hidden': 'true' } });
      this.pocty.push({ koren, bod: [0, 0, 0], start: -1e9 });
      this.stitky.appendChild(koren);
    }
    host.append(this.stitky, this.tlCele);
    this.zem = new ZemniScena(this.platno3d, tz, tk);
    this.mapaDotyk();
  }

  static vytvor(host: HTMLElement): Promise<MapaView> {
    return Promise.resolve(new MapaView(host));
  }

  /** Vrátí ovládání plátna mapě (po pohledu střelce, úvodu nebo odvetě). */
  mapaDotyk(): void {
    this.platno3d.dotyk = {
      klepnuti: (x, y) => {
        const r = this.platno3d.canvas.getBoundingClientRect();
        if (this.naKlepnuti?.(x + r.left, y + r.top)) return;
        // klepnutí na město ho přiblíží, druhé vrátí celou mapu
        const k = this.hitMesto(x, y);
        if (k !== null) this.prepniSoustredeni(k);
      },
      tah: (dx, dy, prstu) => {
        const c = this.cilPohledu;
        this.rucni = true;
        this.dotykCas = performance.now();
        if (prstu >= 2) {
          c.az -= dx * 0.006;
          c.el = MathUtils.clamp(c.el + dy * 0.005, 0.35, 1.35);
          return;
        }
        const k = (c.d * 1.25) / Math.max(300, this.platno3d.vyska);
        const cos = Math.cos(c.az);
        const sin = Math.sin(c.az);
        const nahoru = (dy * k) / Math.max(0.5, Math.sin(c.el));
        c.x = MathUtils.clamp(c.x - dx * k * cos - nahoru * sin, -46, 46);
        c.z = MathUtils.clamp(c.z + dx * k * sin - nahoru * cos, -40, 40);
      },
      priblizeni: (n) => {
        this.rucni = true;
        this.dotykCas = performance.now();
        this.cilPohledu.d = MathUtils.clamp(this.cilPohledu.d / n, 32, this.vzdalenostCele() * 1.1);
      },
    };
    this.stitky.classList.remove('skryto');
  }

  /** Předá plátno střelci: tah míří, držení střílí, myš míří pohybem. */
  strelecDotyk(naStrelbu: (ano: boolean) => void): void {
    let mys = false;
    this.platno3d.dotyk = {
      tah: (dx, dy) => {
        if (!mys) this.zem.otoc(dx, dy);
      },
      najeti: (x, y) => {
        mys = true;
        this.zem.mirNa(x, y);
      },
      drzeni: (ano, x, y) => {
        if (mys) this.zem.mirNa(x, y);
        naStrelbu(ano);
      },
    };
  }

  /** Schová popisky mapy, když plátno ukazuje pohled ze země. */
  zemniRezim(ano: boolean): void {
    this.stitky.classList.toggle('skryto', ano);
    if (ano) this.tlCele.classList.add('skryto');
    else this.mapaDotyk();
  }

  nastavPopisky(p: PopiskyMapy, celaMapa = ''): void {
    this.stitkyMest.forEach((s, i) => {
      s.nazev.textContent = p.mesta[i] ?? '';
    });
    if (celaMapa) this.tlCele.setAttribute('aria-label', celaMapa);
  }

  /** Nová noc nebo jiná hra: zapomenout rozletěné střely a požáry. */
  vycistiEfekty(): void {
    this.strely = [];
    this.pozary = [];
    this.vraky = [];
    this.castice.vycisti();
    for (const p of this.pocty) p.start = -1e9;
  }

  // ---------- kamera ----------

  private vzdalenostCele(): number {
    const pomer = this.platno3d.sirka / Math.max(1, this.platno3d.vyska);
    const tan = Math.tan(MathUtils.degToRad(19));
    return Math.max(42 / (tan * Math.max(0.3, pomer)), pomer > 1 ? 112 : 0);
  }

  private celaMapa(): void {
    this.rucni = false;
    this.pevne = false;
    this.soustredeni = null;
  }

  private prepniSoustredeni(k: number): void {
    this.rucni = false;
    this.soustredeni = this.pevne && this.soustredeni === k ? null : k;
    this.pevne = this.soustredeni !== null;
    this.dotykCas = performance.now();
  }

  private hitMesto(x: number, y: number): number | null {
    let nej: number | null = null;
    let nejD = 34;
    this.mesta.forEach((m, i) => {
      const [mx, my] = this.naObrazovku(m.x, m.y + 0.5, m.z + 1);
      const d = Math.hypot(mx - x, my - y);
      if (d < nejD) {
        nejD = d;
        nej = i;
      }
    });
    return nej;
  }

  /**
   * Režie kamery: přiblíží koridor, kde se právě něco děje, a chvíli u něj zůstane.
   * `hned` přeruší i ruční ovládání (balistický poplach). null vrátí celou mapu.
   */
  soustred(k: number | null, hned = false, cas = this.posledniCas): void {
    // co si hráč nastavil rukou, mu chvíli zůstane; pak se kamera vrátí k boji
    if ((this.rucni || this.pevne) && cas - this.dotykCas > (this.pevne ? 4500 : 8000)) {
      this.rucni = this.pevne = false;
      this.drzDo = 0;
    }
    if (!hned && (this.rucni || this.pevne || cas < this.drzDo)) return;
    if (hned) this.rucni = false;
    if (k !== this.soustredeni) this.drzDo = cas + (k === null ? 1500 : 4200);
    this.soustredeni = k;
  }

  private nastavKameru(dt: number, cas: number): void {
    const { cilPohledu: c, pohled: p } = this;
    const cele = this.vzdalenostCele();
    const navysku = this.platno3d.vyska > this.platno3d.sirka;
    if (!this.rucni) {
      if (this.soustredeni !== null) {
        const m = this.mesta[this.soustredeni] as Mesto3D;
        const [sx, sz] = smerKoridoru(this.soustredeni);
        c.x = m.x - sx * 8;
        // na jihu by jinak půl obrazu zabralo moře
        c.z = Math.min(navysku ? 19 : 22, m.z - sz * 8 + (navysku ? 2 : 0));
        c.d = navysku ? 76 : 56;
        c.el = 0.66;
        c.az = 0;
      } else {
        c.x = 0.5;
        c.z = navysku ? 4 : 3;
        c.d = cele;
        c.el = navysku ? 1.02 : 0.88;
        c.az = 0;
      }
    }
    const f = this.platno3d.klid ? 1 : 1 - Math.exp(-dt * 2.6);
    p.x += (c.x - p.x) * f;
    p.z += (c.z - p.z) * f;
    p.d += (c.d - p.d) * f;
    p.az += (c.az - p.az) * f;
    p.el += (c.el - p.el) * f;
    this.tlCele.classList.toggle('skryto', !this.rucni && this.soustredeni === null);
    const k = this.kamera;
    const kyv = this.platno3d.klid || this.rucni ? 0 : Math.sin(cas / 9000) * 0.035;
    k.aspect = this.platno3d.sirka / Math.max(1, this.platno3d.vyska);
    k.updateProjectionMatrix();
    const v = Math.cos(p.el) * p.d;
    k.position.set(
      p.x + Math.sin(p.az + kyv) * v,
      Math.sin(p.el) * p.d,
      p.z + Math.cos(p.az + kyv) * v,
    );
    if (this.otres > 0.01 && !this.platno3d.klid) {
      const o = this.otres * p.d * 0.004;
      k.position.x += Math.sin(cas / 23) * o;
      k.position.y += Math.sin(cas / 17) * o;
      this.otres *= Math.exp(-dt * 5);
    }
    // z velké dálky se stroje kreslí větší, aby byly na telefonu vidět
    this.zvetseni = MathUtils.clamp(p.d / 105, 1, 1.75);
    k.lookAt(p.x, 0, p.z);
    k.updateMatrixWorld();
  }

  /** Bod světa → pixely plátna. */
  private naObrazovku(x: number, y: number, z: number): [number, number] {
    this.v.set(x, y, z).project(this.kamera);
    return [((this.v.x + 1) / 2) * this.platno3d.sirka, ((1 - this.v.y) / 2) * this.platno3d.vyska];
  }

  /** −1 vlevo až 1 vpravo, pro prostorový zvuk. */
  panorama(koridor: number, poloha: number): number {
    const [x] = this.naObrazovku(...this.bodLetu(koridor, poloha, 'vrtulovy'));
    return MathUtils.clamp((x / Math.max(1, this.platno3d.sirka)) * 2 - 1, -1, 1);
  }

  // ---------- místa ----------

  private bodKoridoruSvet(koridor: number, t: number): [number, number] {
    return naSvet(...bodKoridoru(koridor, t));
  }

  private bodLetu(koridor: number, poloha: number, druh: DruhHrozby): Bod {
    const f = meziNulouAJednou(poloha / POCET_USEKU);
    const [x, z] = this.bodKoridoruSvet(koridor, f);
    let y = VYSKA_LETU[druh];
    if (druh === 'balisticka') y = 34 * Math.sin(Math.PI * Math.min(1, 0.28 + f * 0.72)) + 0.6;
    else if (f > 0.93) y *= Math.max(0.1, 1 - (f - 0.93) / 0.075);
    return [x, vyskaZeme(x, z) + y, z];
  }

  /**
   * Kde na koridoru jednotka opravdu stojí. Začátek koridoru bývá za hranicí nebo nad mořem,
   * stroj se proto kreslí na nejbližším místě ukrajinské země směrem k městu.
   */
  private pevnaZem(koridor: number, usek: number): number {
    const klic = koridor * POCET_USEKU + usek;
    let t = this.stanoviste.get(klic);
    if (t === undefined) {
      const [nx, nz] = kolmice(koridor);
      t = (usek + 0.5) / POCET_USEKU;
      for (; t < 0.86; t += 0.02) {
        const [x, z] = this.bodKoridoruSvet(koridor, t);
        if (jeUkrajina(x, z) && jeUkrajina(x + nx * 4, z + nz * 4)) break;
      }
      this.stanoviste.set(klic, t);
    }
    return t;
  }

  /**
   * Místo stroje vedle dráhy. Další stroje se staví na druhou stranu a dál od sebe,
   * ale jen na pevninu; u pobřeží by jinak auta stála v moři.
   */
  private mistoJednotky(koridor: number, usek: number, poradi: number): Bod {
    const klic = koridor * POCET_USEKU + usek;
    let mista = this.mista.get(klic);
    if (!mista) {
      mista = [];
      const [nx, nz] = kolmice(koridor);
      const zaklad = this.pevnaZem(koridor, usek);
      const zaloha: [number, number][] = [];
      for (const posun of [0, 0.1, -0.1])
        for (const d of [3.4, -3.4, 7.6, -7.6]) {
          const [x, z] = this.bodKoridoruSvet(koridor, Math.min(0.88, zaklad + posun));
          const px = x + nx * d;
          const pz = z + nz * d;
          (jeUkrajina(px, pz) ? mista : zaloha).push([px, pz]);
        }
      if (mista.length === 0) mista = zaloha;
      this.mista.set(klic, mista);
    }
    const [px, pz] = mista[poradi % mista.length] as [number, number];
    return [px, vyskaZeme(px, pz) + 0.05, pz];
  }

  // ---------- dotyk ----------

  private mistni(cx: number, cy: number): [number, number] {
    const r = this.platno3d.canvas.getBoundingClientRect();
    return [cx - r.left, cy - r.top];
  }

  /** Nejbližší letící hrozba v okruhu dotyku. Cíle z `prednost` vyhrají, i když jsou o kousek dál. */
  hitHrozba(cx: number, cy: number, prednost: number[] = []): number | null {
    const [x, y] = this.mistni(cx, cy);
    let nej: number | null = null;
    let nejD = 36;
    for (const p of this.pozice) {
      const d = Math.hypot(p.x - x, p.y - y) - (prednost.includes(p.id) ? 14 : 0);
      if (d < nejD) {
        nejD = d;
        nej = p.id;
      }
    }
    return nej;
  }

  /** Město přímo pod prstem. */
  mestoPod(cx: number, cy: number): number | null {
    return this.hitMesto(...this.mistni(cx, cy));
  }

  /** Jednotka přímo pod prstem. */
  hitJednotka(cx: number, cy: number): string | null {
    const [x, y] = this.mistni(cx, cy);
    let nej: string | null = null;
    let nejD = 20;
    for (const [id, b] of this.poziceJednotek) {
      const [px, py] = this.naObrazovku(b[0], b[1] + 0.8, b[2]);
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
    const [x, y] = this.mistni(cx, cy);
    let nej: { koridor: number; usek: number } | null = null;
    let nejD = 46;
    for (let k = 0; k < MESTA.length; k++)
      for (let u = 0; u < POCET_USEKU; u++) {
        const [wx, wz] = naSvet(...stredUseku(k, u));
        const [px, py] = this.naObrazovku(wx, vyskaZeme(wx, wz), wz);
        const d = Math.hypot(px - x, py - y);
        if (d < nejD) {
          nejD = d;
          nej = { koridor: k, usek: u };
        }
      }
    return nej;
  }

  // ---------- události boje ----------

  /** Přidá efekty k tomu, co se v simulaci právě stalo. */
  pridejUdalosti(udalosti: BojovaUdalost[], cas: number): void {
    for (const u of udalosti) {
      if (u.typ === 'dopad') {
        this.dopad(u, cas);
        continue;
      }
      const kam = this.bodLetu(u.koridor, u.poloha, u.druh);
      let od = this.poziceJednotek.get(u.unitId);
      if (u.druhJednotky === 'stihacka' || !od) od = [kam[0] - 58, 12, kam[2] + 26];
      this.strely.push({
        u,
        od: [od[0], od[1] + (u.druhJednotky === 'stihacka' ? 0 : 1.2), od[2]],
        kam,
        start: cas,
        let: STRELY[u.druhJednotky].ms,
        bok: u.threatId % 2 ? 1 : -1,
        hotova: false,
      });
    }
  }

  private dopad(u: Extract<BojovaUdalost, { typ: 'dopad' }>, cas: number): void {
    const m = this.mesta[u.koridor] as Mesto3D;
    const n = this.pozary.length + 1;
    const naUzel = u.cil === 'energeticky';
    const x = m.x + (naUzel ? m.uzel[0] : 0) + ((((n * 37) % 17) - 8) / 8) * (naUzel ? 0.9 : 2.2);
    const z = m.z + (naUzel ? m.uzel[1] : 0) + ((((n * 53) % 13) - 6) / 6) * (naUzel ? 0.7 : 1.8);
    const y = vyskaZeme(x, z) + 0.4;
    const sila = u.druh === 'balisticka' ? 1.7 : u.druh === 'plocha' ? 1.35 : 1;
    this.castice.vybuch(x, y, z, 1.25 * sila, true, this.platno3d.klid);
    this.zablesk(x, y + 2, z, 260 * sila);
    this.otres = Math.max(this.otres, sila);
    this.pozary.push({ x, y, z, start: cas, sila });
    if (this.pozary.length > 26) this.pozary.shift();
    this.naEfekt?.('dopad', this.panorama(u.koridor, POCET_USEKU), sila);
  }

  private zablesk(x: number, y: number, z: number, sila: number): void {
    const b = this.blesky[this.bleskIndex++ % this.blesky.length] as PointLight;
    b.position.set(x, y, z);
    b.intensity = this.platno3d.klid ? 0 : sila;
  }

  // ---------- kreslení ----------

  vykresli(st: StavMapy): void {
    const dt = MathUtils.clamp((st.cas - this.posledniCas) / 1000, 0, 0.1);
    this.posledniCas = st.cas;
    this.nastavKameru(dt, st.cas);
    const davky = [this.zare, this.kour, this.ohen, this.cary, this.koridory, this.kruhy];
    const kusy = [
      ...Object.values(this.hrozby),
      ...Object.values(this.jednotky),
      this.zachytny,
      this.rakety,
    ];
    for (const d of davky) d.zacni();
    for (const k of kusy) k.zacni();
    this.koridory.cas(this.platno3d.klid ? 0 : st.cas / 900);

    const svitani = meziNulouAJednou(st.svitani ?? 0);
    this.nebe.intensity = 1.7 + 0.8 * svitani;
    this.mesic.color.setHex(svitani > 0.3 ? 0xffb98a : 0xbcd2ff);
    this.mesic.position.set(svitani > 0.3 ? 70 : -40, 60 - 30 * svitani, -20);
    this.mesic.intensity = 2.1 + 1.2 * svitani;
    for (const b of this.blesky) b.intensity *= Math.exp(-dt * 9);
    const mu = this.more.material.uniforms;
    (mu['uCas'] as { value: number }).value = this.platno3d.klid ? 0 : st.cas / 1000;
    (mu['uSvitani'] as { value: number }).value = svitani;

    const hrozby = st.zobrazHrozby ? visibleThreats(st.state) : [];
    this.kresliMesta(st, svitani);
    this.kresliKoridory(st);
    this.poziceJednotek.clear();
    if (!st.bezJednotek) this.kresliJednotky(st, hrozby);
    this.kresliHrozby(st, hrozby);
    this.kresliStrely(st, dt);
    this.kresliVraky(dt);
    this.kresliPozary(st);
    if (st.ukazatel) this.kresliUkazatel(st.ukazatel, st.cas);
    else delete this.platno3d.canvas.dataset['cil'];
    this.castice.krok(dt);
    this.castice.kresli(this.zare, this.kour, this.cary, this.ohen);

    for (const d of davky) d.skonci();
    for (const k of kusy) k.skonci();
    this.kresliStitky(st);
    this.kresliPocty(st.cas);
    this.platno3d.vykresli(this.scena, this.kamera, st.cas);
  }

  private hp(st: StavMapy, i: number, druh: 'obytna' | 'energeticky'): number {
    const t = st.state.targets.find((x) => x.koridor === i && x.druh === druh);
    return t ? t.hp : st.state.balance.cile.odolnost;
  }

  private kresliMesta(st: StavMapy, svitani: number): void {
    const b = st.state.balance;
    this.mesta.forEach((m, i) => {
      const hpE = this.hp(st, i, 'energeticky');
      const f = hpE / b.cile.odolnost;
      const tma = hpE < b.konce.odolnostMin;
      let jas = tma ? 0.06 : 0.6 + 0.55 * f;
      // těsně nad hranicí odolnosti světla kolísají, pod ní město zhasne
      if (!tma && f < 0.8 && !this.platno3d.klid)
        jas *= 0.85 + 0.15 * Math.sin(st.cas / 140 + i * 2) * Math.sin(st.cas / 61);
      m.nastav(jas, f, svitani);
      const g = jas * (1 - 0.7 * svitani);
      this.zare.dej(m.x, m.y + 0.8, m.z, i === 0 ? 8.5 : 7, 0xffa050, 0.2 * g);
    });
  }

  private kresliKoridory(st: StavMapy): void {
    const b = st.state.balance;
    const pulz = this.platno3d.klid ? 0.5 : 0.5 + 0.5 * Math.sin(st.cas / 260);
    const vybrana = st.state.units.find((u) => u.id === st.vybranaJednotka) ?? null;
    for (let i = 0; i < MESTA.length; i++) {
      const hlavni = st.zvyraznit.includes(i);
      const kryti = new Array<number>(POCET_USEKU).fill(0);
      if (!st.bezJednotek)
        for (const u of st.state.units) {
          if (u.koridor !== i || u.druh === 'stihacka' || u.presun) continue;
          const cfg = b.jednotky[u.druh];
          if (cfg.zasoba !== null && st.state.stock[cfg.zasoba] < 1) continue;
          const od = u.druh === 'patriot' ? POCET_USEKU - 1 : u.usek;
          for (let k = od; k < Math.min(POCET_USEKU, od + cfg.dosah); k++)
            kryti[k] = (kryti[k] as number) + 1;
        }
      const [zx, zz] = this.bodKoridoruSvet(i, 0);
      for (let u = 0; u < POCET_USEKU; u++) {
        const [ax, az] = this.bodKoridoruSvet(i, (u + 0.05) / POCET_USEKU);
        const [bx, bz] = this.bodKoridoruSvet(i, (u + (u === 3 ? 0.8 : 0.95)) / POCET_USEKU);
        const n = kryti[u] as number;
        // pásy se kreslí po kouscích, aby kopírovaly terén
        const dilu = 4;
        for (let d = 0; d < dilu; d++) {
          const x0 = ax + ((bx - ax) * d) / dilu;
          const z0 = az + ((bz - az) * d) / dilu;
          const x1 = ax + ((bx - ax) * (d + 1)) / dilu;
          const z1 = az + ((bz - az) * (d + 1)) / dilu;
          const y0 = vyskaZeme(x0, z0) + 0.35;
          const y1 = vyskaZeme(x1, z1) + 0.35;
          const w = n > 0 ? 0.3 + 0.1 * Math.min(4, n) : 0.2;
          this.koridory.dej(
            x0,
            y0,
            z0,
            x1,
            y1,
            z1,
            w,
            w,
            n > 0 ? 0x6fbcff : 0xb9c6da,
            n > 0 ? 0.75 : 0.32,
            1,
            1.5,
          );
          if (hlavni)
            this.koridory.dej(
              x0,
              y0 + 0.2,
              z0,
              x1,
              y1 + 0.2,
              z1,
              1.5,
              1.5,
              0xff5a3c,
              0.25 + 0.3 * pulz,
            );
        }
        // kam jde vybraná jednotka postavit
        if (vybrana && (vybrana.druh !== 'patriot' || u === POCET_USEKU - 1)) {
          const [sx, sz] = naSvet(...stredUseku(i, u));
          const tady = vybrana.koridor === i && vybrana.usek === u;
          this.kruhy.dej(
            sx,
            vyskaZeme(sx, sz) + 0.4,
            sz,
            1.8 + 0.25 * pulz,
            tady ? 0xffffff : 0xffd046,
            0.95,
            0.72,
            1,
            0.22,
          );
        }
      }
      this.zare.dej(
        zx,
        vyskaZeme(zx, zz) + 1,
        zz,
        hlavni ? 5 + 1.5 * pulz : 2.6,
        0xff5a3c,
        hlavni ? 0.8 : 0.4,
      );
    }
  }

  private kresliJednotky(st: StavMapy, hrozby: VisibleThreat[]): void {
    const b = st.state.balance;
    const naUseku = new Map<string, number>();
    const vybrana = st.state.units.find((u) => u.id === st.vybranaJednotka) ?? null;
    if (vybrana && vybrana.koridor !== null) this.kresliDosah(st, vybrana);
    for (const u of st.state.units) {
      if (u.koridor === null || u.druh === 'stihacka') continue;
      const cfg = b.jednotky[u.druh];
      const usek = u.druh === 'patriot' ? POCET_USEKU - 1 : u.usek;
      const klic = `${u.koridor}:${Math.round(this.pevnaZem(u.koridor, usek) * 12)}`;
      const poradi = naUseku.get(klic) ?? 0;
      naUseku.set(klic, poradi + 1);
      const barva = BARVY_JEDNOTEK[u.druh];
      let [px, py, pz] = this.mistoJednotky(u.koridor, usek, poradi);
      const [sx, sz] = smerKoridoru(u.koridor);
      let kurz = Math.atan2(-sx, -sz);
      if (u.presun) {
        const celkem = Math.max(1, Math.round(b.casovani.presunMobilni / b.casovani.dt));
        const f = 1 - meziNulouAJednou((u.presun.doTicku - st.state.tick) / celkem);
        const [qx, qy, qz] = this.mistoJednotky(u.presun.koridor, u.presun.usek, 0);
        this.koridory.dej(px, py + 0.4, pz, qx, qy + 0.4, qz, 0.25, 0.25, barva, 0.8, 1, 1.2);
        this.kruhy.dej(qx, qy + 0.3, qz, 1.9, barva, 0.9, 0.8);
        kurz = Math.atan2(qx - px, qz - pz);
        px += (qx - px) * f;
        pz += (qz - pz) * f;
        py = vyskaZeme(px, pz) + 0.05;
        // světla a prach za jedoucím autem
        if (this.castice.r() < 0.3)
          this.castice.pridej({
            druh: 'kour',
            x: px,
            y: py + 0.2,
            z: pz,
            vy: 0.4,
            zivot: 1.2,
            r0: 0.3,
            r1: 1,
            barva: 0x8a8678,
            alfa: 0.3,
          });
      }
      this.poziceJednotek.set(u.id, [px, py, pz]);
      const prazdna = cfg.zasoba !== null && st.state.stock[cfg.zasoba] < 1;
      const je = u.id === st.vybranaJednotka;
      // na zemi stojí stroj natočený ke směru útoku
      this.jednotky[u.druh].dej(
        px,
        py,
        pz,
        kurz,
        0,
        0,
        (je ? 1.2 : 1) * Math.min(1.45, this.zvetseni),
        prazdna ? 0x59606b : 0xffffff,
      );
      const zbyva = u.prebitiDoTicku - st.state.tick;
      const nabito =
        st.state.phase === 'noc' && zbyva > 0 && cfg.prebiti > 0
          ? 1 - meziNulouAJednou((zbyva * b.casovani.dt) / cfg.prebiti)
          : 1;
      this.kruhy.dej(
        px,
        py + 0.12,
        pz,
        2,
        prazdna ? 0xff6b57 : je ? 0xffffff : barva,
        prazdna ? 0.7 : 1,
        0.84,
        nabito,
        0.2,
      );
      if (je) this.zare.dej(px, py + 1, pz, 3.4, barva, 0.5);
      if (u.druh === 'mobilni' && !u.presun) this.kresliSvetlomet(st, u, [px, py, pz], hrozby);
    }
  }

  /** Kužel světlometu: hledá, a když je cíl v úseku, drží se ho. */
  private kresliSvetlomet(st: StavMapy, u: Unit, od: Bod, hrozby: VisibleThreat[]): void {
    if (st.state.phase !== 'noc') return;
    const cile = hrozby.filter(
      (h) =>
        h.koridor === u.koridor &&
        h.usek === u.usek &&
        h.druh !== 'balisticka' &&
        h.druh !== 'plocha',
    );
    const c = cile.find((h) => h.nasviceno) ?? cile[0];
    if (!c) {
      const a = st.cas / 1700 + u.id.charCodeAt(u.id.length - 1) * 1.7;
      const kl = this.platno3d.klid ? 0 : 1;
      this.cary.dej(
        od[0],
        od[1] + 1.2,
        od[2],
        od[0] + Math.sin(a * kl) * 5,
        od[1] + 11,
        od[2] + Math.cos(a * 0.8 * kl) * 4,
        0.12,
        1.1,
        0xbfd8ff,
        0.16,
        0,
      );
      return;
    }
    const k = this.bodLetu(c.koridor, c.poloha, c.druh);
    const sila = c.nasviceno ? 0.75 : 0.32;
    this.cary.dej(
      od[0],
      od[1] + 1.2,
      od[2],
      k[0],
      k[1],
      k[2],
      0.15,
      c.nasviceno ? 2.4 : 1.2,
      0xe6f0ff,
      sila,
      0.55,
    );
  }

  private kresliDosah(st: StavMapy, u: Unit): void {
    const barva = BARVY_JEDNOTEK[u.druh];
    const m = this.mesta[u.koridor as number] as Mesto3D;
    if (u.druh === 'patriot') {
      this.kruhy.dej(m.x, m.y + 0.5, m.z, 8, barva, 0.9, 0.93, 1, 0.12);
      return;
    }
    const cfg = st.state.balance.jednotky[u.druh];
    for (let i = u.usek; i < Math.min(POCET_USEKU, u.usek + cfg.dosah); i++) {
      const [ax, az] = this.bodKoridoruSvet(u.koridor as number, i / POCET_USEKU);
      const [bx, bz] = this.bodKoridoruSvet(u.koridor as number, (i + 1) / POCET_USEKU);
      this.koridory.dej(
        ax,
        vyskaZeme(ax, az) + 0.8,
        az,
        bx,
        vyskaZeme(bx, bz) + 0.8,
        bz,
        1.7,
        1.7,
        barva,
        0.55,
      );
    }
  }

  private skupina(
    druh: DruhHrozby,
    kusu: number,
    [x, y, z]: Bod,
    koridor: number,
    poloha: number,
    cas: number,
    seminko: number,
    barva = 0xffffff,
  ): void {
    const [sx, sz] = smerKoridoru(koridor);
    const kurz = Math.atan2(sx, sz);
    const kusy = this.hrozby[druh];
    if (druh === 'balisticka' || druh === 'plocha') {
      let sklon = 0;
      if (druh === 'balisticka') {
        const a = this.bodLetu(koridor, poloha, druh);
        const b = this.bodLetu(koridor, poloha + 0.12, druh);
        sklon = Math.atan2(b[1] - a[1], Math.hypot(b[0] - a[0], b[2] - a[2]) + 1e-4);
      }
      kusy.dej(x, y, z, kurz, sklon, 0, this.zvetseni * 1.15, barva);
      return;
    }
    const n = Math.max(1, Math.min(SESTAVA.length, kusu));
    for (let i = 0; i < n; i++) {
      const [ox, oz] = SESTAVA[i] as [number, number];
      const hou = this.platno3d.klid ? 0 : Math.sin(cas / 420 + i * 1.9 + seminko);
      kusy.dej(
        x + (ox * Math.cos(kurz) + oz * Math.sin(kurz)) * this.zvetseni,
        y + hou * 0.25,
        z + (oz * Math.cos(kurz) - ox * Math.sin(kurz)) * this.zvetseni,
        kurz,
        0,
        hou * 0.12,
        this.zvetseni,
        barva,
      );
    }
  }

  private kresliHrozby(st: StavMapy, hrozby: VisibleThreat[]): void {
    this.pozice = [];
    const pulz = this.platno3d.klid ? 0.5 : 0.5 + 0.5 * Math.sin(st.cas / 200);
    for (const v of hrozby) {
      const druh: DruhHrozby = v.odhalenaNavnada ? 'navnada' : v.druh;
      const b = this.bodLetu(v.koridor, v.poloha, druh);
      const [x, y, z] = b;
      const [ox, oy] = this.naObrazovku(x, y, z);
      this.pozice.push({ id: v.id, x: ox, y: oy, bod: b });
      const barva = BARVY_HROZEB[druh];
      const zem = vyskaZeme(x, z);
      this.skupina(
        druh,
        v.kusu,
        b,
        v.koridor,
        v.poloha,
        st.cas,
        v.id,
        v.nasviceno ? 0xffffff : 0xd5dcec,
      );
      // svislá čára a kruh na zemi: je poznat, nad čím přesně letí
      this.cary.dej(x, y, z, x, zem + 0.3, z, 0.08, 0.08, barva, 0.45);
      this.kruhy.dej(x, zem + 0.25, z, v.kusu > 1 ? 2.4 : 1.4, barva, 0.65, 0.8, 1, 0.14);
      const [sx, sz] = smerKoridoru(v.koridor);
      const delka = druh === 'balisticka' ? 0 : druh === 'plocha' ? 9 : druh === 'proudovy' ? 6 : 3;
      if (delka > 0)
        this.cary.dej(
          x - sx,
          y,
          z - sz,
          x - sx * delka,
          y,
          z - sz * delka,
          0.35,
          0.02,
          barva,
          0.7,
          0,
        );
      if (druh === 'balisticka') {
        const a = this.bodLetu(v.koridor, v.poloha - 0.7, druh);
        this.cary.dej(x, y, z, a[0], a[1], a[2], 0.7, 0.05, 0xffb070, 0.95, 0);
        const m = this.mesta[v.koridor] as Mesto3D;
        this.kruhy.dej(m.x, m.y + 0.5, m.z, 4.5 + 3 * pulz, 0xff2d4a, 1 - 0.6 * pulz, 0.88, 1, 0.1);
      }
      this.zare.dej(
        x,
        y,
        z,
        druh === 'balisticka' ? 4 : v.kusu > 1 ? 3.6 : 2.4,
        barva,
        druh === 'navnada' ? 0.2 : 0.5,
      );
      if (v.nasviceno) this.zare.dej(x, y, z, 5, 0xdfeaff, 0.45);
      if (v.id === st.vybranaHrozba || v.nasviceno) {
        // zaměřovač drží velikost na obrazovce
        const r = this.pohled.d * 0.03;
        for (let i = 0; i < 4; i++) {
          const a = (i * Math.PI) / 2 + Math.PI / 4 + (this.platno3d.klid ? 0 : st.cas / 1400);
          this.cary.dej(
            x + Math.cos(a) * r,
            y,
            z + Math.sin(a) * r,
            x + Math.cos(a) * r * 1.5,
            y,
            z + Math.sin(a) * r * 1.5,
            0.22,
            0.22,
            0xffffff,
            1,
          );
        }
      }
      if (v.zakazPalby) this.kruhy.dej(x, y, z, 3.6, 0x9ccaff, 0.95, 0.9);
    }
  }

  private kresliStrely(st: StavMapy, dt: number): void {
    const dal: Strela[] = [];
    for (const s of this.strely) {
      const f = (st.cas - s.start) / s.let;
      const zivy = this.pozice.find((p) => p.id === s.u.threatId);
      if (zivy) s.kam = zivy.bod;
      if (f >= 1) {
        this.konecStrely(s);
        continue;
      }
      dal.push(s);
      // zasažený cíl v simulaci už není, na obrazovce letí, dokud k němu střela nedoletí
      if (s.u.zasah && !zivy)
        this.skupina(s.u.druh, s.u.kusu, s.kam, s.u.koridor, s.u.poloha, st.cas, s.u.threatId);
      this.kresliStrelu(s, f, dt, st.cas);
    }
    this.strely = dal;
  }

  private kresliStrelu(s: Strela, f: number, dt: number, cas: number): void {
    const { barva } = STRELY[s.u.druhJednotky];
    const [ax, ay, az] = s.od;
    const [bx, by, bz] = s.kam;
    const na = (t: number, oblouk: number, bok: number): Bod => {
      const o = Math.sin(Math.PI * t);
      return [
        ax + (bx - ax) * t + (bz - az) * bok * o,
        ay + (by - ay) * t + oblouk * o,
        az + (bz - az) * t - (bx - ax) * bok * o,
      ];
    };
    switch (s.u.druhJednotky) {
      case 'mobilni': {
        // dávky svítících střel
        for (let i = 0; i < 10; i++) {
          const t = f * 1.6 - i * 0.075;
          if (t < 0 || t > 1) continue;
          const r = ((i * 7) % 5) * 0.12 - 0.24;
          const p = na(t, 0, r * 0.12);
          const q = na(Math.max(0, t - 0.08), 0, r * 0.12);
          this.cary.dej(p[0], p[1], p[2], q[0], q[1], q[2], 0.12, 0.05, barva, 1, 0.2);
        }
        if (Math.sin(cas / 18) > 0) this.zare.dej(ax, ay + 0.3, az, 1.3, 0xffcf7a, 0.9 * (1 - f));
        return;
      }
      case 'reb': {
        for (let i = 0; i < 4; i++) {
          const r = ((f + i / 4) % 1) * 1;
          this.kruhy.dej(ax, ay + 2.5, az, 1 + r * 9, barva, 0.9 * (1 - r), 0.93);
        }
        this.cary.dej(ax, ay + 2, az, bx, by, bz, 0.3, 1.6, barva, 0.4, 0.8, 0.8);
        return;
      }
      case 'zachytne': {
        for (let i = 0; i < 3; i++) {
          const t = f * f * (1.7 - 0.7 * f);
          const bok = s.bok * (0.16 + i * 0.05);
          const p = na(t, 2.2 + i, bok);
          const q = na(Math.min(1, t + 0.04), 2.2 + i, bok);
          this.zachytny.dej(
            p[0],
            p[1],
            p[2],
            Math.atan2(q[0] - p[0], q[2] - p[2]),
            Math.atan2(q[1] - p[1], Math.hypot(q[0] - p[0], q[2] - p[2])),
          );
          const o = na(Math.max(0, t - 0.12), 2.2 + i, bok);
          this.cary.dej(p[0], p[1], p[2], o[0], o[1], o[2], 0.14, 0.02, barva, 0.8, 0);
        }
        return;
      }
      default: {
        const letoun = s.u.druhJednotky === 'stihacka';
        if (letoun) {
          // stíhačka přiletí, odpálí a odlétne obloukem pryč
          const sx = bx - ax;
          const sz = bz - az;
          const t = f * 1.15;
          const x = ax + sx * t * 0.8;
          const z = az + sz * t * 0.8 - f * f * 22;
          const kurz = Math.atan2(sx * 0.92, sz * 0.8 - 44 * f);
          this.jednotky.stihacka.dej(x, 12 + 3 * f, z, kurz, 0.1, 0.9 * f);
          this.cary.dej(
            x,
            12 + 3 * f,
            z,
            x - Math.sin(kurz) * 12,
            11.5,
            z - Math.cos(kurz) * 12,
            0.45,
            0.02,
            0xffb070,
            0.8,
            0,
          );
          if (f < 0.45) return;
        }
        const g = letoun ? (f - 0.45) / 0.55 : f;
        const t = g * g * (1.6 - 0.6 * g);
        const oblouk = s.u.druhJednotky === 'patriot' ? 9 : letoun ? 0 : 5;
        const start: Bod = letoun ? [ax + (bx - ax) * 0.41, 13, az + (bz - az) * 0.41 - 4.5] : s.od;
        const bod = (k: number): Bod => {
          const o = Math.sin(Math.PI * k);
          return [
            start[0] + (bx - start[0]) * k,
            start[1] + (by - start[1]) * k + oblouk * o,
            start[2] + (bz - start[2]) * k,
          ];
        };
        const pocet = s.u.druhJednotky === 'protidronove' ? 3 : 1;
        for (let i = 0; i < pocet; i++) {
          const o = (i - (pocet - 1) / 2) * 1.2 * Math.sin(Math.PI * t);
          const p = bod(t);
          const q = bod(Math.min(1, t + 0.03));
          const px = p[0] + o;
          this.rakety.dej(
            px,
            p[1],
            p[2],
            Math.atan2(q[0] - p[0], q[2] - p[2]),
            Math.atan2(q[1] - p[1], Math.hypot(q[0] - p[0], q[2] - p[2])),
            0,
            oblouk > 6 ? 1.3 : 0.9,
          );
          this.zare.dej(px, p[1], p[2], oblouk > 6 ? 2.6 : 1.7, 0xffd9a0, 1);
          const o2 = bod(Math.max(0, t - 0.1));
          this.cary.dej(
            px,
            p[1],
            p[2],
            o2[0] + o * 0.9,
            o2[1],
            o2[2],
            0.4,
            0.05,
            0xffb468,
            0.95,
            0,
          );
          if (dt > 0)
            this.castice.pridej({
              druh: 'kour',
              x: px,
              y: p[1],
              z: p[2],
              vy: 0.2,
              zivot: 1.1,
              r0: 0.35,
              r1: 1.2,
              barva: 0xb8c2d2,
              alfa: 0.4,
            });
        }
        if (!letoun && f < 0.25) this.zare.dej(ax, ay, az, 3.6, 0xffb060, 1 - f * 4);
      }
    }
  }

  private konecStrely(s: Strela): void {
    const [x, y, z] = s.kam;
    const pan = MathUtils.clamp(
      (this.naObrazovku(x, y, z)[0] / Math.max(1, this.platno3d.sirka)) * 2 - 1,
      -1,
      1,
    );
    if (!s.u.zasah) {
      for (let i = 0; i < 4; i++)
        this.castice.pridej({
          druh: 'kour',
          x: x + (this.castice.r() - 0.5) * 5,
          y: y + 1 + this.castice.r() * 2,
          z: z + (this.castice.r() - 0.5) * 5,
          zivot: 0.9,
          r0: 0.3,
          r1: 1.3,
          barva: 0x9aa7ba,
          alfa: 0.5,
        });
      this.naEfekt?.('minuti', pan, 1);
      return;
    }
    const velka = s.u.druh === 'balisticka' || s.u.druh === 'plocha';
    const n = velka ? 1 : Math.min(5, s.u.kusu);
    const [sx, sz] = smerKoridoru(s.u.koridor);
    for (let i = 0; i < n; i++) {
      const [ox, oz] = SESTAVA[i] as [number, number];
      const px = velka ? x : x + ox;
      const pz = velka ? z : z + oz;
      if (i < 3) this.castice.vybuch(px, y, pz, velka ? 1.5 : 0.85, false, this.platno3d.klid);
      this.vraky.push({
        druh: s.u.druh,
        x: px,
        y,
        z: pz,
        vx: sx * 6 + (this.castice.r() - 0.5) * 5,
        vy: 1 + this.castice.r() * 2,
        vz: sz * 6 + (this.castice.r() - 0.5) * 5,
        kurz: this.castice.r() * 6,
        toceni: 4 + this.castice.r() * 7,
      });
    }
    this.zablesk(x, y, z, velka ? 220 : 130);
    this.ukazPocet([x, y + 2, z], s.u.kusu);
    this.naEfekt?.('zasah', pan, velka ? 1.4 : 1);
  }

  private ukazPocet(bod: Bod, kusu: number): void {
    const p = this.pocty.reduce((a, b) => (b.start < a.start ? b : a));
    p.bod = bod;
    p.start = this.posledniCas;
    p.koren.textContent = `✓ ${kusu}`;
  }

  private kresliPocty(cas: number): void {
    for (const p of this.pocty) {
      const f = (cas - p.start) / 1500;
      const videt = f >= 0 && f < 1;
      p.koren.classList.toggle('mimo', !videt);
      if (!videt) continue;
      const [x, y] = this.naObrazovku(...p.bod);
      const nahoru = this.platno3d.klid ? 18 : 12 + 34 * (1 - (1 - f) ** 3);
      p.koren.style.transform = `translate(${x.toFixed(1)}px, ${(y - nahoru).toFixed(1)}px) translate(-50%, -50%)`;
      p.koren.style.opacity = String(Math.min(1, (1 - f) * 2.4));
    }
  }

  /** Sestřelené stroje padají k zemi a hoří. */
  private kresliVraky(dt: number): void {
    const dal: Vrak[] = [];
    for (const v of this.vraky) {
      v.vy -= 11 * dt;
      v.x += v.vx * dt;
      v.y += v.vy * dt;
      v.z += v.vz * dt;
      v.kurz += v.toceni * dt;
      const zem = vyskaZeme(v.x, v.z);
      if (v.y <= zem + 0.2) {
        this.castice.pridej({
          druh: 'ohen',
          x: v.x,
          y: zem + 0.3,
          z: v.z,
          zivot: 0.7,
          r0: 0.9,
          r1: 0.2,
          barva: 0xff8a3c,
          alfa: 0.7,
        });
        continue;
      }
      this.hrozby[v.druh].dej(v.x, v.y, v.z, v.kurz, v.kurz * 0.7, v.kurz * 1.3, 0.8, 0x54504c);
      this.zare.dej(v.x, v.y, v.z, 0.9, 0xff8a3c, 0.9);
      if (this.castice.r() < 0.5)
        this.castice.pridej({
          druh: 'kour',
          x: v.x,
          y: v.y,
          z: v.z,
          zivot: 1,
          r0: 0.25,
          r1: 0.9,
          barva: 0x4a4a50,
          alfa: 0.5,
        });
      dal.push(v);
    }
    this.vraky = dal;
  }

  /** Požáry po dopadech hoří do rána a táhne se z nich kouř. */
  private kresliPozary(st: StavMapy): void {
    const klid = this.platno3d.klid;
    for (let i = 0; i < this.pozary.length; i++) {
      const p = this.pozary[i] as Pozar;
      const vek = st.cas - p.start;
      const sila = p.sila * (0.5 + 0.5 * Math.exp(-vek / 60000)) * meziNulouAJednou(vek / 500);
      plameny(this.ohen, this.zare, p.x, p.y + 0.2, p.z, 1.15 * sila, klid ? 0 : st.cas, i);
      for (let j = 0; j < 4; j++) {
        const f = ((klid ? 0 : vek / 5200) + j / 4 + i * 0.13) % 1;
        this.kour.dej(
          p.x + f * 2.6 + Math.sin(j * 5 + i) * 0.3,
          p.y + 0.6 + f * 6.5,
          p.z - f * 1.2,
          (0.6 + 1.9 * f) * Math.sqrt(p.sila),
          0x3d424d,
          0.5 * (1 - f) * Math.min(1, f * 6),
          j + f,
        );
      }
    }
  }

  private kresliUkazatel(c: CilUkazatele, cas: number): void {
    let b: Bod | null;
    let r = 2.6;
    if (c.typ === 'hrozba') b = this.pozice.find((p) => p.id === c.id)?.bod ?? null;
    else if (c.typ === 'jednotka') b = this.poziceJednotek.get(c.id) ?? null;
    else if (c.typ === 'usek') {
      const [x, z] = naSvet(...stredUseku(c.koridor, c.usek));
      b = [x, vyskaZeme(x, z) + 0.4, z];
    } else {
      const m = this.mesta[c.koridor] as Mesto3D;
      b = [m.x, m.y + 0.5, m.z];
      r = 5;
    }
    const plocha = this.platno3d.canvas;
    if (!b) {
      delete plocha.dataset['cil'];
      return;
    }
    const [x, y, z] = b;
    const [ox, oy] = this.naObrazovku(x, y, z);
    plocha.dataset['cil'] = `${Math.round(ox)},${Math.round(oy)}`;
    const skok = this.platno3d.klid ? 0.5 : Math.abs(Math.sin(cas / 320));
    const m = this.pohled.d / 110;
    const h = y + (2.4 + skok * 2) * m;
    // velká žlutá šipka shora
    this.cary.dej(x, h + 6 * m, z, x, h + 2.4 * m, z, 0.55 * m, 0.55 * m, 0xffd046, 1);
    this.cary.dej(x, h + 3 * m, z, x, h, z, 1.7 * m, 0.02, 0xffd046, 1);
    this.kruhy.dej(x, y, z, (r + skok * 1.2) * Math.max(1, m), 0xffd046, 1, 0.8);
  }

  private kresliStitky(st: StavMapy): void {
    const b = st.state.balance;
    const { sirka, vyska } = this.platno3d;
    const umisti = (e: HTMLElement, x: number, y: number): void => {
      e.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -50%)`;
      e.classList.toggle('mimo', x < -20 || y < -20 || x > sirka + 20 || y > vyska + 20);
    };
    this.stitkyMest.forEach((s, i) => {
      const m = this.mesta[i] as Mesto3D;
      const [x, y] = this.naObrazovku(m.x, m.y, m.z + 5.2);
      const polovina = s.koren.offsetWidth / 2 + 4;
      const [sx, sy] = this.naObrazovku(m.x, m.y, m.z);
      const mimo = sx < 0 || sx > sirka || sy < 0 || sy > vyska;
      umisti(
        s.koren,
        mimo ? -999 : MathUtils.clamp(x, polovina, Math.max(polovina, sirka - polovina)),
        y,
      );
      const obytna = this.hp(st, i, 'obytna');
      const energie = this.hp(st, i, 'energeticky');
      const trida = (hp: number): string =>
        hp < b.konce.odolnostMin ? 'zle' : hp < b.cile.odolnost * 0.8 ? 'horsi' : 'dobre';
      s.dum.dataset['stav'] = trida(obytna);
      s.blesk.dataset['stav'] = trida(energie);
      s.dum.style.width = `${(20 * obytna) / b.cile.odolnost}px`;
      s.blesk.style.width = `${(20 * energie) / b.cile.odolnost}px`;
      const [zx, zz] = this.bodKoridoruSvet(i, 0);
      const [cx, cy] = this.naObrazovku(zx, vyskaZeme(zx, zz) + 0.5, zz);
      umisti(this.cisla[i] as HTMLElement, MathUtils.clamp(cx, 13, sirka - 13), Math.max(13, cy));
    });
  }
}
