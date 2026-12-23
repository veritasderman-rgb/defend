// Prohlížeč techniky: otočný model v kartě a malé náhledy do tlačítek. Jeden sdílený renderer.

import {
  ACESFilmicToneMapping,
  AmbientLight,
  Box3,
  CircleGeometry,
  DirectionalLight,
  Group,
  MathUtils,
  Mesh,
  MeshStandardMaterial,
  PCFShadowMap,
  PerspectiveCamera,
  Scene,
  SpotLight,
  Vector3,
  WebGLRenderer,
} from 'three';
import { el } from '../dom';
import { detailniModel } from './detailni';
import { odlesky } from './odlesky';
import { postav, type DruhModelu } from './modely';

const LETAJICI = new Set<DruhModelu>([
  'vrtulovy',
  'proudovy',
  'navnada',
  'plocha',
  'balisticka',
  'stihacka',
  'zachytnyDron',
  'raketa',
  'fp1',
]);

const DELTA = new Set<DruhModelu>(['vrtulovy', 'proudovy', 'navnada']);

interface Hotovy {
  skupina: Group;
  /** výška po zmenšení, podle ní míří kamera */
  vyska: number;
}

export class Prohlizec {
  private static jediny: Prohlizec | null | undefined;
  readonly platno: HTMLCanvasElement;
  private readonly r: WebGLRenderer;
  private readonly scena = new Scene();
  private readonly kamera = new PerspectiveCamera(30, 1, 0.05, 200);
  private readonly zem: Mesh;
  private readonly mesto = new SpotLight(0xffa35c, 30, 12, 0.8, 0.9, 1.5);
  private readonly modely = new Map<DruhModelu, Hotovy>();
  private readonly detailni = new Set<DruhModelu>();
  private aktualni: DruhModelu | null = null;
  private uhel = 0.8;
  private nadhled = 0.28;
  private rychlost = 0;
  private drzi = false;
  private raf = 0;
  private pred = 0;
  private readonly klid = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  private readonly nahledyHotove = new Map<DruhModelu, HTMLCanvasElement>();

  /** Vrátí společný prohlížeč, nebo null, když 3D v prohlížeči nejde spustit. */
  static ziskej(): Prohlizec | null {
    if (Prohlizec.jediny === undefined) {
      try {
        Prohlizec.jediny = new Prohlizec();
      } catch {
        Prohlizec.jediny = null;
      }
    }
    return Prohlizec.jediny;
  }

  private constructor() {
    this.platno = el('canvas', { cls: 'model-platno', attrs: { 'aria-hidden': 'true' } });
    this.r = new WebGLRenderer({
      canvas: this.platno,
      antialias: true,
      alpha: true,
      preserveDrawingBuffer: true,
    });
    this.r.toneMapping = ACESFilmicToneMapping;
    this.r.toneMappingExposure = 1.35;
    this.r.shadowMap.enabled = true;
    this.r.shadowMap.type = PCFShadowMap;
    this.scena.environment = odlesky();
    this.scena.environmentIntensity = 1.3;
    this.scena.add(new AmbientLight(0x8fa8d8, 0.5));
    const mesic = new DirectionalLight(0xcfe0ff, 2.6);
    mesic.position.set(-1.4, 2.6, 1.2);
    mesic.castShadow = true;
    mesic.shadow.mapSize.set(1024, 1024);
    Object.assign(mesic.shadow.camera, {
      left: -1.6,
      right: 1.6,
      top: 1.6,
      bottom: -1.6,
      near: 0.1,
      far: 8,
    });
    mesic.shadow.normalBias = 0.025;
    mesic.shadow.radius = 4;
    this.mesto.position.set(2.4, 0.8, -2);
    this.scena.add(mesic, this.mesto);
    this.zem = new Mesh(
      new CircleGeometry(1.25, 64),
      new MeshStandardMaterial({ color: 0x26344f, roughness: 0.9 }),
    );
    this.zem.rotation.x = -Math.PI / 2;
    this.zem.receiveShadow = true;
    this.scena.add(this.zem);
    const p = this.platno;
    let px = 0;
    let py = 0;
    p.addEventListener('pointerdown', (e) => {
      this.drzi = true;
      px = e.clientX;
      py = e.clientY;
      p.setPointerCapture(e.pointerId);
    });
    p.addEventListener('pointermove', (e) => {
      if (!this.drzi) return;
      this.rychlost = (px - e.clientX) * 0.01;
      this.uhel += this.rychlost;
      this.nadhled = Math.max(0.03, Math.min(1.1, this.nadhled + (e.clientY - py) * 0.006));
      px = e.clientX;
      py = e.clientY;
    });
    const pust = (): void => {
      this.drzi = false;
    };
    p.addEventListener('pointerup', pust);
    p.addEventListener('pointercancel', pust);
  }

  /** Model zmenšený tak, aby se vešel do koule o poloměru 1. */
  private model(druh: DruhModelu): Hotovy {
    let m = this.modely.get(druh);
    if (!m) {
      m = this.usad(druh, postav(druh, true).naSkupinu());
      this.modely.set(druh, m);
    }
    return m;
  }

  private usad(druh: DruhModelu, vnitrek: Group): Hotovy {
    {
      const box = new Box3().setFromObject(vnitrek);
      const stred = box.getCenter(new Vector3());
      const polomer = box.getSize(new Vector3()).length() / 2;
      const leti = LETAJICI.has(druh);
      vnitrek.position.set(-stred.x, leti ? -stred.y : -box.min.y, -stred.z);
      const skupina = new Group();
      const naklon = new Group();
      naklon.add(vnitrek);
      if (druh === 'zachytnyDron') naklon.rotation.x = -0.5;
      if (druh === 'balisticka') naklon.rotation.x = 0.35;
      skupina.add(naklon);
      skupina.scale.setScalar(1 / polomer);
      skupina.position.y = leti ? 0.62 : 0;
      return { skupina, vyska: (box.max.y - box.min.y) / polomer };
    }
  }

  private vykresli(druh: DruhModelu, cas: number, sirka: number, vyska: number): void {
    const { skupina, vyska: vm } = this.model(druh);
    for (const [d, m] of this.modely) {
      if (d === druh) this.scena.add(m.skupina);
      else m.skupina.removeFromParent();
    }
    const leti = LETAJICI.has(druh);
    if (leti && !this.klid) skupina.rotation.z = Math.sin(cas / 1300) * 0.05;
    skupina.traverse((o) => {
      const smer = o.userData['toci'] as number | undefined;
      if (smer !== undefined && !this.klid) o.rotation.z = (cas / 32) * smer;
    });
    this.kamera.aspect = sirka / vyska;
    this.kamera.updateProjectionMatrix();
    const v = (leti ? 2.75 : 3.3) * Math.max(1, 1.05 / this.kamera.aspect);
    const cy = leti ? 0.52 : MathUtils.clamp(vm / 2, 0.3, 0.7);
    this.kamera.position.set(
      Math.sin(this.uhel) * Math.cos(this.nadhled) * v,
      cy + Math.sin(this.nadhled) * v,
      Math.cos(this.uhel) * Math.cos(this.nadhled) * v,
    );
    this.kamera.lookAt(0, cy, 0);
    this.r.render(this.scena, this.kamera);
  }

  /** Přesune plátno do karty a začne model otáčet. Vrací funkci, která ho zase zastaví. */
  ukaz(druh: DruhModelu, host: HTMLElement): () => void {
    this.aktualni = druh;
    // drony s trojúhelníkovým křídlem se poznají seshora, ne z boku
    if (DELTA.has(druh)) this.nadhled = 0.72;
    else if (this.nadhled > 0.6) this.nadhled = 0.28;
    // teplé světlo města by šedé letouny přebarvilo na pískové
    this.mesto.intensity = LETAJICI.has(druh) ? 1.2 : 30;
    // jednoduchý model je vidět hned, detailní z Blenderu ho vymění, jakmile se načte
    if (!this.detailni.has(druh)) {
      this.detailni.add(druh);
      void detailniModel(druh).then((d) => {
        if (!d) return;
        this.modely.get(druh)?.skupina.removeFromParent();
        this.modely.set(druh, this.usad(druh, d));
      });
    }
    host.prepend(this.platno);
    cancelAnimationFrame(this.raf);
    const smyc = (t: number): void => {
      if (this.aktualni !== druh || !this.platno.isConnected) return;
      const dt = Math.min(0.05, (t - this.pred) / 1000);
      this.pred = t;
      if (!this.drzi) {
        this.rychlost *= 0.93;
        this.uhel += this.rychlost + (this.klid ? 0 : dt * 0.45);
      }
      const w = host.clientWidth;
      const h = host.clientHeight;
      if (w > 10 && h > 10) {
        this.r.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
        this.r.setSize(w, h, false);
        this.vykresli(druh, t, w, h);
      }
      this.raf = requestAnimationFrame(smyc);
    };
    this.raf = requestAnimationFrame(smyc);
    return () => {
      if (this.aktualni === druh) this.aktualni = null;
      this.platno.remove();
    };
  }

  /** Malý nehybný obrázek modelu do tlačítka. */
  nahled(druh: DruhModelu, px: number): HTMLCanvasElement {
    let zdroj = this.nahledyHotove.get(druh);
    if (!zdroj) {
      const { uhel, nadhled } = this;
      this.uhel = 0.75;
      this.nadhled = 0.42;
      this.zem.visible = false;
      this.r.setPixelRatio(1);
      this.r.setSize(128, 128, false);
      this.vykresli(druh, 0, 128, 128);
      zdroj = document.createElement('canvas');
      zdroj.width = zdroj.height = 128;
      zdroj.getContext('2d')?.drawImage(this.platno, 0, 0);
      this.zem.visible = true;
      this.uhel = uhel;
      this.nadhled = nadhled;
      this.nahledyHotove.set(druh, zdroj);
    }
    const c = el('canvas', { cls: 'nahled', attrs: { 'aria-hidden': 'true' } });
    c.width = c.height = px * 2;
    c.getContext('2d')?.drawImage(zdroj, 8, 8, 112, 112, 0, 0, px * 2, px * 2);
    return c;
  }
}
