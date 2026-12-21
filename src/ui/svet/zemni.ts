// Pohled ze země: úvodní noc nad městem, střelec u kulometu a let odvetných dronů.
// Jen vzhled a míření. O zásazích rozhoduje simulace.

import {
  BackSide,
  BoxGeometry,
  BufferGeometry,
  Color,
  ConeGeometry,
  DirectionalLight,
  Float32BufferAttribute,
  Group,
  HemisphereLight,
  InstancedMesh,
  MathUtils,
  Matrix4,
  Mesh,
  MeshLambertMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  PointLight,
  Points,
  PointsMaterial,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  Vector3,
  type Material,
  type Texture,
} from 'three';
import type { BojovaUdalost, DruhHrozby, DruhUderu, VisibleThreat } from '../../sim';
import { Castice3D } from './castice';
import { Cary, Zare } from './kresby';
import { Kusy } from './kusy';
import { detailniModel } from './detailni';
import { postav } from './modely';
import { odlesky } from './odlesky';
import type { Platno } from './platno';
import { texturaOken } from './teren';

type Bod = [number, number, number];

interface Vrak {
  druh: DruhHrozby;
  p: Vector3;
  v: Vector3;
  kurz: number;
}

interface Stopovka {
  p: Vector3;
  v: Vector3;
  vek: number;
}

const SESTAVA: [number, number][] = [
  [0, 0],
  [9, 7],
  [9, -7],
  [18, 14],
  [18, -14],
];

/** Úhel, ve kterém se cíl počítá jako zaměřený. Velkorysý, aby to šlo prstem. */
const TOLERANCE = 0.1;
const DOBA_ODVETY = 7600;
const DOPAD_ODVETY = 5300;

export interface StavStrelce {
  hrozby: VisibleThreat[];
  /** úsek, který skupina kryje, a její koridor */
  koridor: number;
  usek: number;
  cas: number;
}

/** Noční obloha počítaná v grafické kartě: přechod k záři města a pomalu plynoucí mraky. */
function nebe(): Mesh {
  const m = new Mesh(
    new SphereGeometry(1400, 32, 20),
    new ShaderMaterial({
      side: BackSide,
      depthWrite: false,
      uniforms: { uCas: { value: 0 } },
      vertexShader: `varying vec3 vS; void main(){ vS = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: `uniform float uCas; varying vec3 vS;
        float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
        float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
          return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
        void main(){ vec3 d = normalize(vS); float y = max(d.y,0.);
          vec3 c = mix(vec3(.30,.115,.05), vec3(.075,.06,.115), smoothstep(0.,.09,y));
          c = mix(c, vec3(.014,.032,.088), smoothstep(.05,.34,y));
          c = mix(c, vec3(.003,.007,.024), smoothstep(.3,.95,y));
          vec2 p = d.xz/(y+.16)*1.5 + vec2(uCas*.012,0.);
          float m = n(p)*.5+n(p*2.1)*.27+n(p*4.3)*.15+n(p*8.7)*.08;
          float o = smoothstep(.48,.78,m)*smoothstep(.02,.16,y);
          c += o*mix(vec3(.12,.06,.035), vec3(.014,.02,.04), smoothstep(.1,.5,y));
          gl_FragColor = vec4(d.y<0.?vec3(.004,.006,.01):c,1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }),
  );
  return m;
}

function hvezdy(): Points {
  const p: number[] = [];
  let n = 21;
  const r = (): number => (n = (n * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 500; i++) {
    const a = r() * 6.283;
    const e = 0.25 + r() * 1.2;
    p.push(Math.cos(a) * Math.cos(e) * 1200, Math.sin(e) * 1200, Math.sin(a) * Math.cos(e) * 1200);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(p, 3));
  return new Points(
    g,
    new PointsMaterial({
      color: 0xcfdcff,
      size: 1.6,
      sizeAttenuation: false,
      transparent: true,
      opacity: 0.6,
    }),
  );
}

export class ZemniScena {
  private hotovo = false;
  private obloha!: Mesh;
  private readonly scena = new Scene();
  private readonly kamera = new PerspectiveCamera(56, 1, 0.1, 2000);
  private readonly mesto = new Group();
  private readonly les = new Group();
  private readonly svetlo = new PointLight(0xffa050, 0, 600, 1.2);
  private readonly castice = new Castice3D();
  private zare!: Zare;
  private kour!: Zare;
  private cary!: Cary;
  private drony!: Record<DruhHrozby, Kusy>;
  private fp1!: Kusy;
  private zbran!: Group;
  private cile!: Record<DruhUderu, Group>;
  private vraky: Vrak[] = [];
  private stopovky: Stopovka[] = [];
  private posledni = 0;
  private otres = 0;
  private dalsiStopovka = 0;
  private dalsiVybuch = 0;
  private hlaven = 1;
  private odvetaOd: { cil: DruhUderu; start: number; dopadlo: number } | null = null;

  // míření střelce
  yaw = 0;
  pitch = 0.27;
  strili = false;
  /** cíl v zaměřovači, nebo null */
  zamereno: number | null = null;
  /** cíl je mimo obraz: −1 vlevo, 1 vpravo, 0 je vidět nebo nic neletí */
  naznak = 0;
  naEfekt: ((druh: 'zasah' | 'dopad', pan: number, sila: number) => void) | null = null;

  constructor(
    private readonly platno: Platno,
    private readonly tz: Texture,
    private readonly tk: Texture,
  ) {}

  private priprav(): void {
    if (this.hotovo) return;
    this.hotovo = true;
    const s = this.scena;
    this.obloha = nebe();
    s.add(this.obloha, hvezdy(), new HemisphereLight(0x8fa9e0, 0x3a2c22, 1.6));
    const mesic = new DirectionalLight(0xc8d8ff, 1.6);
    mesic.position.set(-0.4, 0.6, 0.7);
    s.add(mesic, this.svetlo);
    const zem = new Mesh(
      new PlaneGeometry(3000, 3000),
      new MeshLambertMaterial({ color: 0x28303a }),
    );
    zem.rotation.x = -Math.PI / 2;
    s.add(zem);

    // panorama města: domy se svítícími okny
    let n = 77;
    const r = (): number => (n = (n * 16807) % 2147483647) / 2147483647;
    const dum = new BoxGeometry(1, 1, 1);
    for (const [podil, pocet] of [
      [0.42, 190],
      [0.25, 130],
    ] as const) {
      const im = new InstancedMesh(
        dum,
        new MeshLambertMaterial({
          color: 0x1b2740,
          emissive: 0xffffff,
          emissiveIntensity: 0.85,
          emissiveMap: texturaOken(7, 14, podil),
        }),
        pocet,
      );
      const m = new Matrix4();
      const c = new Color();
      for (let i = 0; i < pocet; i++) {
        const x = -520 + r() * 1040;
        const z = -(120 + r() * 430);
        const stred = Math.exp(-(((x + 120) / 210) ** 2));
        const h = 7 + r() * 13 + stred * r() * 42;
        const w = 9 + r() * 12;
        m.makeRotationY((r() - 0.5) * 0.7);
        m.scale(new Vector3(w, h, w * (0.7 + r() * 0.6)));
        m.setPosition(x, h / 2, z);
        im.setMatrixAt(i, m);
        im.setColorAt(i, c.setScalar(0.6 + r() * 0.6));
      }
      im.frustumCulled = false;
      this.mesto.add(im);
    }
    s.add(this.mesto);

    // les pod letící odvetou
    const stromy = new InstancedMesh(
      new ConeGeometry(2.4, 9, 6),
      new MeshLambertMaterial({ color: 0x3a5650 }),
      900,
    );
    const m = new Matrix4();
    for (let i = 0; i < 900; i++) {
      const x = (r() - 0.5) * 420;
      const z = 60 - r() * 760;
      const v = 0.6 + r();
      m.makeScale(v, v, v);
      // kolem cíle je mýtina
      const mimo = Math.abs(x) < 62 && z < -400 && z > -560;
      m.setPosition(x, mimo ? -40 : 4.5 * v, z);
      stromy.setMatrixAt(i, m);
    }
    stromy.frustumCulled = false;
    this.les.add(stromy);
    s.add(this.les);

    this.drony = {
      vrtulovy: new Kusy('vrtulovy', 3, 60),
      proudovy: new Kusy('proudovy', 3, 60),
      navnada: new Kusy('navnada', 3.2, 60),
      plocha: new Kusy('plocha', 2.4, 8),
      balisticka: new Kusy('balisticka', 2.4, 4),
    };
    this.fp1 = new Kusy('fp1', 1.4, 8);
    for (const k of [...Object.values(this.drony), this.fp1]) s.add(k.sit);

    this.cile = {} as Record<DruhUderu, Group>;
    for (const c of ['sklad', 'letiste', 'rafinerie'] as const) {
      const g = new Group();
      g.add(
        new Mesh(
          postav(`cil-${c}`, true).naGeometrii(1.7),
          new MeshLambertMaterial({ vertexColors: true, emissive: 0x20180f }),
        ),
      );
      g.position.set(0, 0.1, -470);
      this.cile[c] = g;
      s.add(g);
    }

    // kulomet upevněný ke kameře; detailní model ho vymění, jakmile se načte
    this.zbran = new Group();
    const vnitrek = new Mesh(
      postav('kulomet', true).naGeometrii(),
      new MeshLambertMaterial({ vertexColors: true, emissive: 0x141a22 }),
    );
    vnitrek.rotation.y = Math.PI;
    this.zbran.add(vnitrek);
    void detailniModel('kulomet').then((d) => {
      if (!d) return;
      d.rotation.y = Math.PI;
      this.zbran.clear();
      this.zbran.add(d);
    });
    void detailniModel('fp1').then((d) => {
      const m = d?.children[0];
      if (!(m instanceof Mesh)) return;
      const g = (m.geometry as BufferGeometry).clone();
      g.scale(1.4, 1.4, 1.4);
      this.fp1.vymen(g, m.material as Material[]);
    });
    s.environment = odlesky();
    s.environmentIntensity = 0.9;
    this.kamera.add(this.zbran);
    s.add(this.kamera);

    this.zare = new Zare(500, this.tz, true);
    this.kour = new Zare(300, this.tk, false);
    this.cary = new Cary(500, true);
    this.kour.sit.renderOrder = 3;
    this.cary.sit.renderOrder = 4;
    this.zare.sit.renderOrder = 5;
    s.add(this.kour.sit, this.cary.sit, this.zare.sit);
  }

  vycisti(): void {
    this.castice.vycisti();
    this.vraky = [];
    this.stopovky = [];
    this.odvetaOd = null;
    this.zamereno = null;
    this.strili = false;
    this.otres = 0;
  }

  // ---------- společné ----------

  private zacni(cas: number): number {
    this.priprav();
    const dt = MathUtils.clamp((cas - this.posledni) / 1000, 0, 0.1);
    this.posledni = cas;
    for (const d of [this.zare, this.kour, this.cary]) d.zacni();
    for (const k of [...Object.values(this.drony), this.fp1]) k.zacni();
    this.svetlo.intensity *= Math.exp(-dt * 8);
    const u = (this.obloha.material as ShaderMaterial).uniforms['uCas'];
    if (u) u.value = cas / 1000;
    return dt;
  }

  private skonci(dt: number, cas: number): void {
    this.castice.krok(dt);
    this.castice.kresli(this.zare, this.kour, this.cary);
    const dal: Vrak[] = [];
    for (const v of this.vraky) {
      v.v.y -= 26 * dt;
      v.p.addScaledVector(v.v, dt);
      v.kurz += 4 * dt;
      if (v.p.y < 2) {
        this.castice.vybuch(v.p.x, 3, v.p.z, 5, true, true);
        continue;
      }
      this.drony[v.druh].dej(v.p.x, v.p.y, v.p.z, v.kurz, v.kurz * 0.6, v.kurz, 1, 0x4a4744);
      this.zare.dej(v.p.x, v.p.y, v.p.z, 5, 0xff8a3c, 0.9);
      if (this.castice.r() < 0.6)
        this.castice.pridej({
          druh: 'kour',
          x: v.p.x,
          y: v.p.y,
          z: v.p.z,
          zivot: 1.6,
          r0: 1.6,
          r1: 6,
          barva: 0x3c3d44,
          alfa: 0.55,
        });
      dal.push(v);
    }
    this.vraky = dal;
    for (const d of [this.zare, this.kour, this.cary]) d.skonci();
    for (const k of [...Object.values(this.drony), this.fp1]) k.skonci();
    const k = this.kamera;
    if (this.otres > 0.01 && !this.platno.klid) {
      k.rotation.z = Math.sin(cas / 19) * this.otres * 0.02;
      k.position.y += Math.sin(cas / 23) * this.otres * 0.15;
      this.otres *= Math.exp(-dt * 4);
    }
    k.aspect = this.platno.sirka / Math.max(1, this.platno.vyska);
    k.updateProjectionMatrix();
    k.updateMatrixWorld();
    this.platno.vykresli(this.scena, k, cas);
  }

  private rezim(mesto: boolean, zbran: boolean, cil: DruhUderu | null): void {
    this.mesto.visible = mesto;
    this.les.visible = !mesto;
    this.zbran.visible = zbran;
    for (const [d, g] of Object.entries(this.cile)) g.visible = d === cil;
  }

  private formace(
    druh: DruhHrozby,
    kusu: number,
    [x, y, z]: Bod,
    cas: number,
    id: number,
    barva = 0xffffff,
  ): void {
    const jeden = druh === 'plocha' || druh === 'balisticka';
    const n = jeden ? 1 : Math.min(5, Math.max(1, kusu));
    for (let i = 0; i < n; i++) {
      const [ox, oz] = SESTAVA[i] as [number, number];
      const hou = this.platno.klid ? 0 : Math.sin(cas / 500 + i * 2 + id);
      const px = x + ox;
      const py = y + hou * 1.2 + (i % 2) * 2.5;
      const pz = z + oz;
      this.drony[druh].dej(px, py, pz, -Math.PI / 2, 0, hou * 0.1, 1, barva);
      this.zare.dej(
        px + (jeden ? 9 : 5.4),
        py,
        pz,
        druh === 'proudovy' || jeden ? 3.4 : 1.5,
        0xff9a4a,
        0.85,
      );
    }
  }

  private svetlomet(x: number, z: number, cil: Bod, sila: number): void {
    this.cary.dej(x, 3, z, cil[0], cil[1], cil[2], 0.8, 9, 0xdbe8ff, sila, 0.35);
    this.zare.dej(x, 3, z, 5, 0xe8f1ff, sila);
  }

  private sestrel(p: Bod, druh: DruhHrozby, kusu: number): void {
    const n = druh === 'plocha' || druh === 'balisticka' ? 1 : Math.min(5, kusu);
    for (let i = 0; i < n; i++) {
      const [ox, oz] = SESTAVA[i] as [number, number];
      if (i < 3) this.castice.vybuch(p[0] + ox, p[1], p[2] + oz, 5.5, false, this.platno.klid);
      this.vraky.push({
        druh,
        p: new Vector3(p[0] + ox, p[1], p[2] + oz),
        v: new Vector3(
          -16 + this.castice.r() * 14,
          2 + this.castice.r() * 6,
          (this.castice.r() - 0.5) * 14,
        ),
        kurz: this.castice.r() * 6,
      });
    }
    this.svetlo.position.set(p[0], p[1], p[2]);
    this.svetlo.intensity = this.platno.klid ? 0 : 9000;
  }

  // ---------- úvod ----------

  /** Noc nad městem: drony letí, světlomety hledají, skupiny střílejí. */
  uvod(cas: number): void {
    const dt = this.zacni(cas);
    this.rezim(true, false, null);
    const t = this.platno.klid ? 9 : cas / 1000;
    const k = this.kamera;
    k.fov = this.platno.vyska > this.platno.sirka ? 66 : 50;
    k.position.set(0, 16, 40);
    k.rotation.set(0.2, Math.sin(t / 13) * 0.16, 0, 'YXZ');
    const pozice: Bod[] = [];
    for (let i = 0; i < 4; i++) {
      const x = 260 - ((t * 21 + i * 132) % 528);
      const p: Bod = [x, 78 + ((i * 17) % 30), -190 - ((i * 47) % 110)];
      pozice.push(p);
      this.formace(i === 2 ? 'proudovy' : 'vrtulovy', 5, p, cas, i, 0xc7d3ea);
    }
    for (let i = 0; i < 4; i++) {
      const x = -190 + i * 125;
      const z = -110 - ((i * 53) % 60);
      const c = pozice.find((p) => Math.abs(p[0] - x) < 75);
      const s = Math.sin(t * 0.42 + i * 1.9);
      this.svetlomet(
        x,
        z,
        c ?? [x + s * 120, 150, z - 60 + Math.cos(t * 0.3 + i) * 70],
        c ? 0.5 : 0.3,
      );
      if (c && dt > 0) {
        const f = (t * 2.2 + i * 0.37) % 1.6;
        for (let j = 0; j < 9; j++) {
          const a = f - j * 0.07;
          if (a < 0 || a > 1) continue;
          const b = Math.max(0, a - 0.05);
          const m = (u: number, q: number, w: number): number => u + (q - u) * w;
          this.cary.dej(
            m(x, c[0] + 9, a),
            m(4, c[1], a),
            m(z, c[2], a),
            m(x, c[0] + 9, b),
            m(4, c[1], b),
            m(z, c[2], b),
            0.5,
            0.2,
            0xffc26a,
            1,
            0.2,
          );
        }
      }
    }
    if (dt > 0 && t > this.dalsiVybuch && !this.platno.klid) {
      this.dalsiVybuch = t + 2.6 + this.castice.r() * 2.6;
      const p = pozice[Math.floor(this.castice.r() * 4)] as Bod;
      if (Math.abs(p[0]) < 170) this.sestrel([p[0], p[1] - 6, p[2]], 'vrtulovy', 1);
    }
    this.skonci(dt, cas);
  }

  // ---------- střelec ----------

  private mistoCile(h: Pick<VisibleThreat, 'id' | 'poloha' | 'druh'>, usek: number): Bod {
    // úsek skupiny vyplňuje střed obrazu, cíl letí zprava (hranice) doleva (město)
    const f = (h.poloha - (usek - 1.3)) / 3.2;
    const y = 52 + (h.id % 4) * 13;
    return [
      210 - 420 * f,
      h.druh === 'balisticka' ? Math.max(12, 330 - 300 * f) : y,
      -165 - (h.id % 3) * 32,
    ];
  }

  otoc(dx: number, dy: number): void {
    const k = 0.95 / Math.max(280, Math.min(this.platno.sirka, this.platno.vyska));
    this.yaw = MathUtils.clamp(this.yaw - dx * k, -0.95, 0.95);
    this.pitch = MathUtils.clamp(this.pitch - dy * k, 0.02, 0.8);
  }

  /** Míření myší: kde je kurzor, tam se dívá kulomet. */
  mirNa(x: number, y: number): void {
    this.yaw = -(x / Math.max(1, this.platno.sirka) - 0.5) * 1.7;
    this.pitch = MathUtils.clamp(
      0.3 - (y / Math.max(1, this.platno.vyska) - 0.5) * 0.75,
      0.02,
      0.8,
    );
  }

  /** Otočí hlaveň k cíli, který je nejblíž. Volá se při usednutí ke kulometu. */
  natocK(st: StavStrelce): void {
    const h = st.hrozby
      .filter((x) => x.koridor === st.koridor && x.druh !== 'balisticka' && x.druh !== 'plocha')
      .sort((a, b) => Math.abs(a.poloha - st.usek) - Math.abs(b.poloha - st.usek))[0];
    this.yaw = 0;
    this.pitch = 0.27;
    if (!h) return;
    const [x, y, z] = this.mistoCile(h, st.usek);
    this.yaw = MathUtils.clamp(Math.atan2(-x, -z), -0.95, 0.95);
    this.pitch = MathUtils.clamp(Math.atan2(y - 3, Math.hypot(x, z)), 0.02, 0.8);
  }

  strelec(st: StavStrelce): void {
    const dt = this.zacni(st.cas);
    this.rezim(true, true, null);
    const k = this.kamera;
    k.fov = this.platno.vyska > this.platno.sirka ? 60 : 48;
    k.position.set(0, 3.2, 0);
    const smer = new Vector3();
    const cil = new Vector3();
    k.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
    k.updateMatrixWorld();
    k.getWorldDirection(smer);
    let nej: { id: number; uhel: number; bod: Bod } | null = null;
    for (const h of st.hrozby) {
      if (h.koridor !== st.koridor) continue;
      const druh: DruhHrozby = h.odhalenaNavnada ? 'navnada' : h.druh;
      const p = this.mistoCile(h, st.usek);
      this.formace(druh, h.kusu, p, st.cas, h.id, h.nasviceno ? 0xffffff : 0xb9c6e0);
      const stred: Bod =
        druh === 'plocha' || druh === 'balisticka' ? p : [p[0] + 9, p[1] + 1, p[2]];
      cil
        .set(stred[0] - k.position.x, stred[1] - k.position.y, stred[2] - k.position.z)
        .normalize();
      const uhel = Math.acos(MathUtils.clamp(cil.dot(smer), -1, 1));
      if (druh !== 'balisticka' && druh !== 'plocha' && (!nej || uhel < nej.uhel))
        nej = { id: h.id, uhel, bod: stred };
    }
    if (nej) {
      cil.set(...nej.bod).project(k);
      this.platno.canvas.dataset['cil'] =
        `${Math.round(((cil.x + 1) / 2) * this.platno.sirka)},${Math.round(((1 - cil.y) / 2) * this.platno.vyska)}`;
    } else delete this.platno.canvas.dataset['cil'];
    this.zamereno = nej && nej.uhel < TOLERANCE ? nej.id : null;
    this.naznak = 0;
    if (nej) {
      const odchylka = Math.atan2(-nej.bod[0], -nej.bod[2]) - this.yaw;
      const pulka = Math.atan(Math.tan(MathUtils.degToRad(k.fov / 2)) * k.aspect);
      if (Math.abs(odchylka) > pulka) this.naznak = odchylka > 0 ? -1 : 1;
    }
    // jemná pomoc: když hráč střílí blízko cíle, hlaveň se k němu dotáhne
    if (nej && this.strili && nej.uhel < 0.2) {
      const [x, y, z] = nej.bod;
      const cy = Math.atan2(-x, -z);
      const cp = Math.atan2(y - k.position.y, Math.hypot(x, z));
      const f = 1 - Math.exp(-dt * 3.2);
      this.yaw += (cy - this.yaw) * f;
      this.pitch += (cp - this.pitch) * f;
    }
    const daleko: Bod = [smer.x * 260, 3 + smer.y * 260, smer.z * 260];
    this.svetlomet(7, -6, daleko, this.zamereno !== null ? 0.42 : 0.24);
    for (let i = 0; i < 3; i++) {
      const a = st.cas / 2600 + i * 2.1;
      this.svetlomet(-170 + i * 150, -230, [-170 + i * 150 + Math.sin(a) * 110, 170, -300], 0.18);
    }
    this.palba(dt, st.cas, smer);
    this.skonci(dt, st.cas);
  }

  private palba(dt: number, cas: number, smer: Vector3): void {
    const zpet = this.strili && !this.platno.klid ? this.castice.r() * 0.03 : 0;
    this.zbran.position.set(0, -0.5, -0.5 + zpet);
    if (this.strili && cas > this.dalsiStopovka) {
      this.dalsiStopovka = cas + 62;
      this.hlaven = -this.hlaven;
      const p = new Vector3(0.17 * this.hlaven, -0.5, -2.7).applyMatrix4(this.kamera.matrixWorld);
      const v = smer.clone().multiplyScalar(330);
      v.x += (this.castice.r() - 0.5) * 7;
      v.y += 2 + (this.castice.r() - 0.5) * 7;
      this.stopovky.push({ p, v, vek: 0 });
      this.zare.dej(p.x, p.y, p.z, 0.34, 0xffd08a, 1, this.castice.r() * 6);
      this.zare.dej(p.x, p.y, p.z, 0.8, 0xff9a40, 0.5);
    }
    const dal: Stopovka[] = [];
    for (const s of this.stopovky) {
      s.vek += dt;
      if (s.vek > 1.1) continue;
      s.v.y -= 12 * dt;
      s.p.addScaledVector(s.v, dt);
      const d = Math.min(0.045, s.vek);
      this.cary.dej(
        s.p.x,
        s.p.y,
        s.p.z,
        s.p.x - s.v.x * d,
        s.p.y - s.v.y * d,
        s.p.z - s.v.z * d,
        0.05 + s.vek * 0.55,
        0.02,
        0xffc46a,
        1 - s.vek / 1.2,
        0.1,
      );
      dal.push(s);
    }
    this.stopovky = dal;
  }

  /** Co se stalo v koridoru, kde střelec stojí. */
  pridejUdalosti(udalosti: BojovaUdalost[], koridor: number, usek: number): void {
    for (const u of udalosti) {
      if (u.koridor !== koridor) {
        if (u.typ === 'dopad') this.naEfekt?.('dopad', 0, 0.35);
        continue;
      }
      if (u.typ === 'dopad') {
        const x = -230 + this.castice.r() * 60;
        this.castice.vybuch(x, 14, -260, 16, true, this.platno.klid);
        this.svetlo.position.set(x, 40, -240);
        this.svetlo.intensity = this.platno.klid ? 0 : 14000;
        this.otres = 1.6;
        this.naEfekt?.('dopad', -0.7, 1.1);
      } else if (u.zasah) {
        const p = this.mistoCile({ id: u.threatId, poloha: u.poloha, druh: u.druh }, usek);
        this.sestrel(p, u.druh, u.kusu);
        this.naEfekt?.('zasah', MathUtils.clamp(p[0] / 200, -1, 1), 1.2);
      }
    }
  }

  // ---------- odveta ----------

  spustOdvetu(cil: DruhUderu, cas: number): void {
    this.vycisti();
    this.odvetaOd = { cil, start: cas, dopadlo: 0 };
  }

  /** Let odvetných dronů na sklad, letiště nebo rafinerii. Vrací true, když je po všem. */
  odveta(cas: number, vychozi: DruhUderu): boolean {
    const dt = this.zacni(cas);
    const o = this.odvetaOd;
    this.rezim(false, false, o?.cil ?? vychozi);
    const k = this.kamera;
    k.fov = this.platno.vyska > this.platno.sirka ? 64 : 48;
    const cz = -470;
    if (!o) {
      // náhled cíle z výšky, než hráč rozhodne
      const a = this.platno.klid ? 0.6 : cas / 9000;
      k.position.set(Math.sin(a) * 105, 58, cz + Math.cos(a) * 105);
      k.lookAt(0, 6, cz);
      this.skonci(dt, cas);
      return false;
    }
    const t = cas - o.start;
    const f = Math.min(1, t / DOPAD_ODVETY);
    const zd = -20 + (cz + 20) * f;
    for (let i = 0; i < 5; i++) {
      if (i < o.dopadlo) continue;
      const sx = (i % 2 ? -1 : 1) * Math.ceil(i / 2) * 9;
      const z = zd + Math.ceil(i / 2) * 9;
      const y = (24 + Math.sin(cas / 600 + i) * 1.5) * (f > 0.86 ? 1 - (f - 0.86) * 5.4 : 1) + 4;
      this.fp1.dej(sx, y, z, Math.PI, f > 0.86 ? -0.3 : 0.02, Math.sin(cas / 700 + i) * 0.1);
      this.zare.dej(sx, y, z + 3, 1.3, 0xffb070, 0.7);
      if (t > DOPAD_ODVETY + i * 260 && o.dopadlo === i) {
        o.dopadlo += 1;
        this.castice.vybuch(sx * 1.9, 5, cz + ((i * 13) % 26) - 13, 9, true, this.platno.klid);
        this.svetlo.position.set(sx, 26, cz + 30);
        this.svetlo.intensity = this.platno.klid ? 0 : 5200;
        this.otres = 1.4;
        this.naEfekt?.('dopad', sx / 40, 1);
      }
    }
    if (o.dopadlo > 0)
      for (let i = 0; i < o.dopadlo; i++) {
        const sx = (i % 2 ? -1 : 1) * Math.ceil(i / 2) * 17;
        const z = cz + ((i * 13) % 26) - 13;
        this.zare.dej(sx, 5, z, 13 + 2 * Math.sin(cas / 80 + i), 0xff7a2e, 0.8);
        this.zare.dej(sx, 6, z, 5, 0xffd08a, 0.8);
        for (let j = 0; j < 4; j++) {
          const q = (cas / 3600 + j / 4 + i * 0.2) % 1;
          this.kour.dej(
            sx + q * 16,
            8 + q * 52,
            z,
            5 + 14 * q,
            0x34363e,
            0.55 * (1 - q) * Math.min(1, q * 6),
            j + q,
          );
        }
      }
    // kamera letí za drony a před cílem zpomalí
    const kz = Math.max(zd + 34, cz + 96);
    k.position.set(5 * Math.sin(cas / 1500), 31, kz);
    k.lookAt(0, 16, kz - 90);
    this.skonci(dt, cas);
    return t > DOBA_ODVETY;
  }
}
