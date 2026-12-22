// Společné 3D plátno: renderer, velikost, dotyk a přizpůsobení výkonu telefonu.

import { ACESFilmicToneMapping, WebGLRenderer, type Camera, type Scene } from 'three';
import { velikostPlatna } from './kresby';
import { Zareni } from './zareni';

export interface Dotyk {
  klepnuti(x: number, y: number): void;
  tah(dx: number, dy: number, prstu: number): void;
  priblizeni(nasobek: number): void;
  /** prst nebo tlačítko je dole */
  drzeni(ano: boolean, x: number, y: number): void;
  /** pohyb myši bez stisku */
  najeti(x: number, y: number): void;
}

export class Platno {
  readonly r: WebGLRenderer;
  readonly canvas: HTMLCanvasElement;
  sirka = 0;
  vyska = 0;
  dotyk: Partial<Dotyk> = {};
  readonly klid = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  private hustota = Math.min(2, window.devicePixelRatio || 1);
  private pomale = 0;
  private predchozi = 0;
  private readonly ro: ResizeObserver;
  private naposled: [Scene, Camera] | null = null;
  /** dokončení obrazu; null na slabém zařízení */
  private zareni: Zareni | null = null;

  constructor(private readonly host: HTMLElement) {
    this.r = new WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.r.toneMapping = ACESFilmicToneMapping;
    this.r.toneMappingExposure = 1.25;
    if (Zareni.jde(this.r)) this.zareni = new Zareni(this.hustota > 1.5 ? 2 : 4);
    this.r.setClearColor(0x050b18);
    this.canvas = this.r.domElement;
    this.canvas.classList.add('mapa-platno');
    this.canvas.setAttribute('aria-hidden', 'true');
    host.prepend(this.canvas);
    this.ro = new ResizeObserver(() => this.zmenVelikost());
    this.ro.observe(host);
    this.zmenVelikost();
    this.pripojDotyk();
  }

  private zmenVelikost(): void {
    const w = Math.round(this.host.clientWidth);
    const h = Math.round(this.host.clientHeight);
    if (w < 40 || h < 40 || (w === this.sirka && h === this.vyska)) return;
    this.sirka = w;
    this.vyska = h;
    this.rozliseni();
    // změna velikosti plátno smaže; bez překreslení by do dalšího snímku zůstalo černé
    if (this.naposled) this.nakresli(...this.naposled, this.predchozi);
  }

  private rozliseni(): void {
    this.r.setPixelRatio(this.hustota);
    this.r.setSize(this.sirka, this.vyska, false);
    this.zareni?.velikost(
      Math.round(this.sirka * this.hustota),
      Math.round(this.vyska * this.hustota),
    );
  }

  private nakresli(scena: Scene, kamera: Camera, cas: number): void {
    if (this.zareni) this.zareni.vykresli(this.r, scena, kamera, cas);
    else this.r.render(scena, kamera);
  }

  /**
   * Když snímky trvají dlouho, sníží se rozlišení, potom se vypne záření a pak se ubere znovu.
   * Hra zůstane plynulá i na slabším telefonu.
   */
  private hlidejVykon(cas: number): void {
    const dt = cas - this.predchozi;
    this.predchozi = cas;
    if (dt <= 0 || dt > 400) return;
    this.pomale = dt > 27 ? this.pomale + 1 : Math.max(0, this.pomale - 0.5);
    if (this.pomale <= 45) return;
    this.pomale = 0;
    if (this.zareni && this.hustota <= 1.1) {
      this.zareni.uvolni();
      this.zareni = null;
      this.r.setRenderTarget(null);
    } else if (this.hustota > 0.8) this.hustota = Math.max(0.75, this.hustota * 0.8);
    else return;
    this.rozliseni();
  }

  vykresli(scena: Scene, kamera: Camera, cas: number): void {
    if (this.sirka === 0) return;
    this.hlidejVykon(cas);
    velikostPlatna.set(this.sirka, this.vyska);
    this.nakresli(scena, kamera, cas);
    this.naposled = [scena, kamera];
  }

  private pripojDotyk(): void {
    const c = this.canvas;
    const prsty = new Map<number, [number, number]>();
    let zacatek: [number, number] = [0, 0];
    let tahl = false;
    let rozpeti = 0;
    const mistni = (e: PointerEvent): [number, number] => {
      const r = c.getBoundingClientRect();
      return [e.clientX - r.left, e.clientY - r.top];
    };
    const vzdalenost = (): number => {
      const [a, b] = [...prsty.values()];
      return a && b ? Math.hypot(a[0] - b[0], a[1] - b[1]) : 0;
    };
    c.addEventListener('pointerdown', (e) => {
      const p = mistni(e);
      prsty.set(e.pointerId, p);
      try {
        c.setPointerCapture(e.pointerId);
      } catch {
        /* ukazatel už neexistuje */
      }
      if (prsty.size === 1) {
        zacatek = p;
        tahl = false;
      } else {
        tahl = true;
        rozpeti = vzdalenost();
      }
      this.dotyk.drzeni?.(true, p[0], p[1]);
    });
    c.addEventListener('pointermove', (e) => {
      const p = mistni(e);
      const pred = prsty.get(e.pointerId);
      if (e.pointerType === 'mouse' && pred) this.dotyk.najeti?.(p[0], p[1]);
      if (!pred) {
        if (e.pointerType !== 'mouse') return;
        this.dotyk.najeti?.(p[0], p[1]);
        return;
      }
      if (!tahl && Math.hypot(p[0] - zacatek[0], p[1] - zacatek[1]) > 9) tahl = true;
      prsty.set(e.pointerId, p);
      if (!tahl) return;
      this.dotyk.tah?.((p[0] - pred[0]) / prsty.size, (p[1] - pred[1]) / prsty.size, prsty.size);
      if (prsty.size === 2) {
        const d = vzdalenost();
        if (rozpeti > 0 && d > 0) this.dotyk.priblizeni?.(d / rozpeti);
        rozpeti = d;
      }
    });
    const konec = (e: PointerEvent): void => {
      if (!prsty.delete(e.pointerId)) return;
      const [x, y] = mistni(e);
      if (prsty.size === 0) {
        this.dotyk.drzeni?.(false, x, y);
        if (!tahl && e.type === 'pointerup') this.dotyk.klepnuti?.(x, y);
      }
    };
    c.addEventListener('pointerup', konec);
    c.addEventListener('pointercancel', konec);
    c.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        this.dotyk.priblizeni?.(Math.exp(-e.deltaY * 0.0014));
      },
      { passive: false },
    );
  }
}
