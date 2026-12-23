// Pohled ze země: úvodní noc nad městem, střelec u kulometu a let odvetných dronů.
// Jen vzhled a míření. O zásazích rozhoduje simulace.

import {
  BackSide,
  BoxGeometry,
  BufferGeometry,
  Color,
  ConeGeometry,
  DirectionalLight,
  FogExp2,
  Float32BufferAttribute,
  Group,
  HemisphereLight,
  InstancedMesh,
  MathUtils,
  Matrix4,
  Mesh,
  MeshLambertMaterial,
  type MeshStandardMaterial,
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
  CanvasTexture,
  SRGBColorSpace,
  RepeatWrapping,
  CylinderGeometry,
} from 'three';
import type { BojovaUdalost, DruhHrozby, DruhUderu, VisibleThreat } from '../../sim';
import { Castice3D, plameny } from './castice';
import { Cary, Zare } from './kresby';
import { Kusy } from './kusy';
import { detailniModel } from './detailni';
import { postav } from './modely';
import { odlesky } from './odlesky';
import type { Platno } from './platno';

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

/** Kam která z pěti střel odvety dopadne, v metrech modelu cíle [x, z]. */
const MISTA_DOPADU: Record<DruhUderu, [number, number][]> = {
  sklad: [
    [0, 1],
    [-9, -1],
    [9, 2],
    [-16, 12],
    [14, 15],
  ],
  letiste: [
    [12, 12],
    [12, -12],
    [32, 2],
    [22, -30],
    [37, -11],
  ],
  rafinerie: [
    [-6, 9],
    [4, 9],
    [-15, 7],
    [-1, -4],
    [14, 7],
  ],
};
const MERITKO_CILE = 1.7;

export interface StavStrelce {
  hrozby: VisibleThreat[];
  /** úsek, který skupina kryje, a její koridor */
  koridor: number;
  usek: number;
  cas: number;
  /** město je po zásahu rozvodny bez proudu */
  tma?: boolean;
  /** kolik míst ve městě dnes v noci hoří */
  pozaru?: number;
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
      fog: false,
      size: 1.6,
      sizeAttenuation: false,
      transparent: true,
      opacity: 0.6,
    }),
  );
}

/** Zimní pole: nepravidelné lány v pásech, sníh v brázdách a tmavé meze. */
function texturaPoli(): CanvasTexture {
  const R = 1024;
  const c = document.createElement('canvas');
  c.width = c.height = R;
  const g = c.getContext('2d') as CanvasRenderingContext2D;
  let n = 9;
  const r = (): number => (n = (n * 16807) % 2147483647) / 2147483647;
  const barvy = ['#39434a', '#414b52', '#343e44', '#475058', '#3b4442'];
  for (let y = 0; y < R;) {
    const v = Math.min(R - y, 60 + Math.floor(r() * 130));
    for (let x = 0; x < R;) {
      const w = Math.min(R - x, 90 + Math.floor(r() * 230));
      g.fillStyle = barvy[Math.floor(r() * barvy.length)] as string;
      g.fillRect(x, y, w, v);
      // brázdy jen na části lánů, pokaždé jiným směrem
      const podel = r() > 0.5;
      if (r() > 0.4) {
        g.fillStyle = 'rgba(196,210,226,0.07)';
        for (let k = 4; k < (podel ? v : w); k += 6)
          if (podel) g.fillRect(x, y + k, w, 2);
          else g.fillRect(x + k, y, 2, v);
      }
      g.fillStyle = 'rgba(24,34,34,0.5)';
      if (r() > 0.35) g.fillRect(x, y, 3, v);
      x += w;
    }
    g.fillStyle = 'rgba(24,34,34,0.4)';
    g.fillRect(0, y, R, 3);
    y += v;
  }
  // sněhové jazyky a mokrá místa
  for (let i = 0; i < 900; i++) {
    const x = r() * R;
    const y = r() * R;
    const a = 6 + r() * 34;
    const p = g.createRadialGradient(x, y, 0, x, y, a);
    const sv = r() > 0.45 ? '205,218,232' : '10,14,20';
    p.addColorStop(0, `rgba(${sv},0.13)`);
    p.addColorStop(1, `rgba(${sv},0)`);
    g.fillStyle = p;
    g.fillRect(x - a, y - a, 2 * a, 2 * a);
  }
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.wrapS = t.wrapT = RepeatWrapping;
  t.repeat.set(6, 6);
  t.anisotropy = 8;
  return t;
}

/** Smrk ze tří pater, nahoře lehce zasněžený. */
function smrk(): BufferGeometry {
  const p: number[] = [];
  const nr: number[] = [];
  const col: number[] = [];
  const c = new Color();
  const dej = (g: BufferGeometry, barva: number, snih: number): void => {
    const q = g.toNonIndexed();
    const pos = q.getAttribute('position');
    const nor = q.getAttribute('normal');
    q.computeBoundingBox();
    const vrch = q.boundingBox?.max.y ?? 1;
    const spodek = q.boundingBox?.min.y ?? 0;
    for (let i = 0; i < pos.count; i++) {
      p.push(pos.getX(i), pos.getY(i), pos.getZ(i));
      nr.push(nor.getX(i), nor.getY(i), nor.getZ(i));
      const f = (pos.getY(i) - spodek) / (vrch - spodek);
      c.setHex(barva).lerp(new Color(0xc9d6e4), snih * f);
      col.push(c.r, c.g, c.b);
    }
  };
  dej(new CylinderGeometry(0.3, 0.42, 2, 5).translate(0, 1, 0), 0x3b3029, 0);
  dej(new ConeGeometry(2.7, 4.6, 7).translate(0, 3.6, 0), 0x3f6257, 0.25);
  dej(new ConeGeometry(2.1, 4, 7).translate(0, 6.1, 0), 0x466b5f, 0.35);
  dej(new ConeGeometry(1.4, 3.6, 7).translate(0, 8.6, 0), 0x4d7568, 0.55);
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(p, 3));
  g.setAttribute('normal', new Float32BufferAttribute(nr, 3));
  g.setAttribute('color', new Float32BufferAttribute(col, 3));
  return g;
}

/** Panelová fasáda 8 × 8 buněk: zeď se spárami, okna s rámem, záclony a lodžie. Druhá textura jen svítí. */
function fasada(podil: number, seminko: number): { zed: CanvasTexture; svit: CanvasTexture } {
  const B = 64;
  const platna = [0, 1].map(() => {
    const c = document.createElement('canvas');
    c.width = c.height = 8 * B;
    return c;
  });
  const [z, s] = platna.map((c) => c.getContext('2d') as CanvasRenderingContext2D) as [
    CanvasRenderingContext2D,
    CanvasRenderingContext2D,
  ];
  let n = seminko;
  const r = (): number => (n = (n * 16807) % 2147483647) / 2147483647;
  s.fillStyle = '#000';
  s.fillRect(0, 0, 8 * B, 8 * B);
  for (let i = 0; i < 8; i++) {
    // celý sloupec lodžií pod sebou, jak to u paneláku bývá
    const lodzie = r() < 0.36;
    for (let j = 0; j < 8; j++) {
      const x = i * B;
      const y = j * B;
      const o = 150 + Math.floor(r() * 26);
      z.fillStyle = `rgb(${o},${o - 2},${o - 6})`;
      z.fillRect(x, y, B, B);
      z.fillStyle = 'rgba(40,42,50,0.55)';
      z.fillRect(x, y, B, 2);
      z.fillRect(x, y, 2, B);
      z.fillStyle = 'rgba(60,58,60,0.16)';
      z.fillRect(x + 12 + r() * 30, y + 48, 5 + r() * 8, 16);
      const ox = x + 13;
      const oy = y + 14;
      const w = B - 26;
      const h = 32;
      z.fillStyle = '#d9dde2';
      z.fillRect(ox - 3, oy - 3, w + 6, h + 6);
      z.fillStyle = '#1b2433';
      z.fillRect(ox, oy, w, h);
      z.fillStyle = 'rgba(120,150,200,0.22)';
      z.fillRect(ox, oy, w, 9);
      const sviti = r() < podil;
      if (sviti) {
        const q = r();
        const barva = q < 0.62 ? '255,186,104' : q < 0.86 ? '255,222,170' : '176,206,255';
        const jas = 0.45 + 0.55 * r();
        s.fillStyle = `rgba(${barva},${jas})`;
        s.fillRect(ox, oy, w, h);
        // záclony, lampa a parapet: okno není jen obdélník
        s.fillStyle = 'rgba(0,0,0,0.34)';
        if (r() < 0.6) s.fillRect(ox, oy, 7 + r() * 8, h);
        if (r() < 0.6) s.fillRect(ox + w - 7 - r() * 7, oy, 15, h);
        if (r() < 0.4) s.fillRect(ox, oy, w, 6 + r() * 12);
        const l = s.createRadialGradient(ox + w / 2, oy + 10, 1, ox + w / 2, oy + 10, 24);
        l.addColorStop(0, `rgba(255,240,205,${0.7 * jas})`);
        l.addColorStop(1, 'rgba(255,220,170,0)');
        s.fillStyle = l;
        s.fillRect(ox, oy, w, h);
      }
      for (const g of sviti ? [z, s] : [z]) {
        g.fillStyle = g === z ? '#c9cdd3' : '#000';
        g.fillRect(ox + w / 2 - 1.5, oy, 3, h);
        g.fillRect(ox, oy + 9, w / 2, 2);
      }
      if (lodzie) {
        const lp = z.createLinearGradient(0, oy + 18, 0, oy + 36);
        lp.addColorStop(0, '#8d9096');
        lp.addColorStop(1, '#6d7078');
        z.fillStyle = lp;
        z.fillRect(x + 5, oy + 20, B - 10, 20);
        z.fillStyle = 'rgba(225,235,246,0.9)';
        z.fillRect(x + 5, oy + 18, B - 10, 3);
        s.fillStyle = '#000';
        s.fillRect(x + 5, oy + 18, B - 10, 22);
      } else {
        z.fillStyle = 'rgba(228,236,246,0.85)';
        z.fillRect(ox - 4, oy + h + 2, w + 8, 3);
      }
    }
  }
  const [zed, svit] = platna.map((c) => {
    const t = new CanvasTexture(c);
    t.colorSpace = SRGBColorSpace;
    t.wrapS = t.wrapT = RepeatWrapping;
    t.anisotropy = 4;
    return t;
  }) as [CanvasTexture, CanvasTexture];
  return { zed, svit };
}

/** Dům z krychle: počet oken se řídí skutečným rozměrem, na střeše leží sníh. */
function materialDomu(podil: number, seminko: number): MeshLambertMaterial {
  const { zed, svit } = fasada(podil, seminko);
  const m = new MeshLambertMaterial({
    color: 0x8d96aa,
    map: zed,
    emissive: 0xffffff,
    emissiveIntensity: 0.85,
    emissiveMap: svit,
  });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vStrecha;')
      .replace(
        '#include <uv_vertex>',
        `#include <uv_vertex>
        vStrecha = step(.5, normal.y);
        vec3 sc = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
        vec2 okna = max(vec2(2.), floor(vec2(abs(normal.x) > .5 ? sc.z : sc.x, sc.y)/vec2(3.4,3.1)+.5));
        vec2 posun = floor(fract(sin(instanceMatrix[3].xz*12.9898)*4375.85)*8.);
        vMapUv = vEmissiveMapUv = vStrecha > .5 ? vec2(.004) : (uv*okna + posun)/8.;`,
      );
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vStrecha;')
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.42,.48,.58), vStrecha);`,
      );
  };
  return m;
}

export class ZemniScena {
  private hotovo = false;
  private obloha!: Mesh;
  private readonly scena = new Scene();
  private readonly kamera = new PerspectiveCamera(56, 1, 0.1, 2000);
  private readonly mesto = new Group();
  private readonly les = new Group();
  private readonly okna: MeshLambertMaterial[] = [];
  /** výstražná světla na střechách */
  private readonly majaky: Bod[] = [];
  /** pouliční lampy před městem */
  private readonly lampy: Bod[] = [];
  /** materiály cíle s původní barvou; po zásahu tmavnou */
  private readonly matCile = {} as Record<
    DruhUderu,
    { m: MeshLambertMaterial | MeshStandardMaterial; barva: Color }[]
  >;
  private readonly detailCile = new Set<DruhUderu>();
  private readonly svetlo = new PointLight(0xffa050, 0, 600, 1.2);
  private readonly castice = new Castice3D();
  private zare!: Zare;
  private kour!: Zare;
  private ohen!: Zare;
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
    // opar: vzdálené domy se ztrácejí v záři města
    s.fog = new FogExp2(0x1d1a2c, 0.0021);
    this.obloha = nebe();
    s.add(this.obloha, hvezdy(), new HemisphereLight(0x8fa9e0, 0x3a2c22, 1.6));
    const mesic = new DirectionalLight(0xc8d8ff, 1.6);
    mesic.position.set(-0.4, 0.6, 0.7);
    s.add(mesic, this.svetlo);
    const zem = new Mesh(
      new PlaneGeometry(3000, 3000),
      new MeshLambertMaterial({ map: texturaPoli(), color: 0xaab4c6 }),
    );
    zem.rotation.x = -Math.PI / 2;
    this.mesto.add(zem);
    this.popredi();
    const pole = new Mesh(
      new PlaneGeometry(3000, 3000),
      new MeshLambertMaterial({ map: texturaPoli() }),
    );
    pole.rotation.x = -Math.PI / 2;
    this.les.add(pole);

    // panorama města: domy se svítícími okny
    let n = 77;
    const r = (): number => (n = (n * 16807) % 2147483647) / 2147483647;
    const dum = new BoxGeometry(1, 1, 1);
    for (const [podil, pocet] of [
      [0.42, 190],
      [0.25, 130],
    ] as const) {
      const matDomu = materialDomu(podil, podil > 0.3 ? 31 : 77);
      this.okna.push(matDomu);
      const im = new InstancedMesh(dum, matDomu, pocet);
      let strech = 0;
      // strojovny výtahů a nástavby na střechách
      const strechy = new InstancedMesh(
        dum,
        new MeshLambertMaterial({ color: 0x3a4358 }),
        pocet + 1,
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
        // nástavbu a anténu mají jen vyšší domy, nízké schová zástavba před nimi
        if (h > 17 && strech < pocet) {
          m.makeScale(w * 0.38, 2.4, w * 0.38);
          m.setPosition(x + w * 0.12, h + 1.1, z);
          strechy.setMatrixAt(strech++, m);
          if (h > 24) {
            m.makeScale(0.4, h > 34 ? 11 : 5, 0.4);
            m.setPosition(x - w * 0.2, h + 2, z);
            strechy.setMatrixAt(strech++, m);
          }
        }
        if (h > 40) this.majaky.push([x - w * 0.2, h + 8, z]);
      }
      strechy.count = strech;
      im.frustumCulled = strechy.frustumCulled = false;
      this.mesto.add(im, strechy);
    }
    // televizní věž nad panoramatem
    const matVeze = new MeshLambertMaterial({ color: 0x232f49 });
    for (const [r1, r2, h, y] of [
      [2.2, 6, 70, 35],
      [5, 4, 6, 73],
      [0.5, 1.6, 44, 98],
    ] as const) {
      const v = new Mesh(new CylinderGeometry(r1, r2, h, 14), matVeze);
      v.position.set(150, y, -330);
      this.mesto.add(v);
    }
    this.majaky.push([150, 121, -330], [150, 78, -330]);
    s.add(this.mesto);

    // les pod letící odvetou
    const stromy = new InstancedMesh(smrk(), new MeshLambertMaterial({ vertexColors: true }), 1500);
    const odstin = new Color();
    const m = new Matrix4();
    for (let i = 0; i < 1500; i++) {
      const x = (r() - 0.5) * 520;
      const z = 60 - r() * 820;
      const v = 0.55 + r() * 0.9;
      m.makeRotationY(r() * 6.28);
      m.scale(new Vector3(v, v * (0.85 + r() * 0.4), v));
      // kolem cíle je mýtina, k bráně vede cesta a les tvoří pásy mezi poli
      const mimo =
        (Math.abs(x) < 112 && z < -345 && z > -580) ||
        (Math.abs(x) < 9 && z > -440 && z < -330) ||
        Math.sin(x / 46 + 1.3) + Math.sin(z / 61) > 1.05;
      m.setPosition(x, mimo ? -60 : 0, z);
      stromy.setMatrixAt(i, m);
      stromy.setColorAt(i, odstin.setHSL(0.36 + r() * 0.08, 0.2, 0.42 + r() * 0.3));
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
      const m = new MeshLambertMaterial({ vertexColors: true, emissive: 0x20180f });
      this.matCile[c] = [{ m, barva: m.color.clone() }];
      g.add(new Mesh(postav(`cil-${c}`, true).naGeometrii(MERITKO_CILE), m));
      // letiště má dráhu stranou, do záběru patří hlavně letadla
      g.position.set(c === 'letiste' ? -20 : 0, 0.1, -470);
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
    // drony vidí střelec zblízka, proto i pro ně detailní modely
    for (const druh of ['vrtulovy', 'proudovy'] as const)
      void detailniModel(druh).then((d) => {
        const sit = d?.children[0];
        if (!(sit instanceof Mesh)) return;
        const g = (sit.geometry as BufferGeometry).clone();
        g.scale(3, 3, 3);
        this.drony[druh].vymen(g, sit.material as Material[]);
      });
    s.environment = odlesky();
    s.environmentIntensity = 0.9;
    this.kamera.add(this.zbran);
    s.add(this.kamera);

    this.zare = new Zare(500, this.tz, true);
    this.kour = new Zare(300, this.tk, false);
    this.ohen = new Zare(400, this.tk, true);
    this.cary = new Cary(500, true);
    this.kour.sit.renderOrder = 3;
    this.cary.sit.renderOrder = 4;
    this.zare.sit.renderOrder = 5;
    this.ohen.sit.renderOrder = 4;
    s.add(this.kour.sit, this.ohen.sit, this.cary.sit, this.zare.sit);
  }

  /** Okraj města před panoramatem: silnice s lampami, domky se sněhem na střeše, stromy a sloupy. */
  private popredi(): void {
    let n = 41;
    const r = (): number => (n = (n * 16807) % 2147483647) / 2147483647;
    const m = new Matrix4();
    const c = new Color();
    const silnice = new Mesh(
      new PlaneGeometry(900, 9),
      new MeshLambertMaterial({ color: 0x1b2029 }),
    );
    silnice.rotation.x = -Math.PI / 2;
    silnice.position.set(0, 0.05, -78);
    this.mesto.add(silnice);
    const kov = new MeshLambertMaterial({ color: 0x4a5363 });
    const sloup = new CylinderGeometry(0.09, 0.14, 8, 6).translate(0, 4, 0);
    const lampy = new InstancedMesh(sloup, kov, 26);
    for (let i = 0; i < 26; i++) {
      const x = -300 + i * 24;
      m.makeTranslation(x, 0, -72.5);
      lampy.setMatrixAt(i, m);
      this.lampy.push([x, 8.1, -73.4]);
    }
    const domky = 46;
    const zdi = new InstancedMesh(new BoxGeometry(1, 1, 1), materialDomu(0.5, 113), domky);
    const strecha = new CylinderGeometry(0.0001, 0.76, 1, 4, 1).rotateY(Math.PI / 4);
    const strechy = new InstancedMesh(strecha, new MeshLambertMaterial({ color: 0x8fa0b8 }), domky);
    this.okna.push(zdi.material as MeshLambertMaterial);
    for (let i = 0; i < domky; i++) {
      const vzadu = i % 2 === 1;
      const x = -290 + (i >> 1) * 25.5 + r() * 9;
      const z = vzadu ? -104 - r() * 12 : -90 - r() * 4;
      const w = 7 + r() * 4;
      const h = 3.2 + r() * 2.6;
      const u = (r() - 0.5) * 0.3;
      m.makeRotationY(u).scale(new Vector3(w, h, w * 0.85));
      m.setPosition(x, h / 2, z);
      zdi.setMatrixAt(i, m);
      zdi.setColorAt(i, c.setHSL(0.08 + r() * 0.05, 0.25 * r(), 0.55 + r() * 0.3));
      m.makeRotationY(u).scale(new Vector3(w * 0.98, 3, w * 0.84));
      m.setPosition(x, h + 1.5, z);
      strechy.setMatrixAt(i, m);
    }
    const lesik = new InstancedMesh(smrk(), new MeshLambertMaterial({ vertexColors: true }), 120);
    for (let i = 0; i < 120; i++) {
      const strana = r() < 0.5 ? -1 : 1;
      const blizko = i < 26;
      const x = blizko ? strana * (17 + r() * 60) : -310 + r() * 620;
      const z = blizko ? -26 - r() * 34 : -84 - r() * 36;
      const v = 0.5 + r() * 0.55;
      m.makeRotationY(r() * 6).scale(new Vector3(v, v * (0.9 + r() * 0.4), v));
      m.setPosition(x, -0.1, z);
      lesik.setMatrixAt(i, m);
      lesik.setColorAt(i, c.setScalar(blizko ? 0.1 + r() * 0.1 : 0.2 + r() * 0.2));
    }
    for (const im of [lampy, zdi, strechy, lesik]) {
      im.frustumCulled = false;
      this.mesto.add(im);
    }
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
    for (const d of [this.zare, this.kour, this.ohen, this.cary]) d.zacni();
    for (const k of [...Object.values(this.drony), this.fp1]) k.zacni();
    this.svetlo.intensity *= Math.exp(-dt * 8);
    const u = (this.obloha.material as ShaderMaterial).uniforms['uCas'];
    if (u) u.value = cas / 1000;
    return dt;
  }

  private skonci(dt: number, cas: number): void {
    this.castice.krok(dt);
    this.castice.kresli(this.zare, this.kour, this.cary, this.ohen);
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
    for (const d of [this.zare, this.kour, this.ohen, this.cary]) d.skonci();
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

  /** Okna, výstražná světla a požáry v panoramatu. Bez proudu město zhasne. */
  private stavMesta(tma: boolean, pozaru: number, cas: number): void {
    for (const m of this.okna) m.emissiveIntensity = tma ? 0.05 : 0.85;
    if (!tma)
      for (const [x, y, z] of this.lampy) {
        this.zare.dej(x, y, z, 1.1, 0xffc98a, 1);
        this.zare.dej(x, y - 3, z, 7, 0xff9a4a, 0.14);
      }
    if (!tma) {
      const sila = this.platno.klid ? 0.5 : 0.35 + 0.35 * Math.sin(cas / 700);
      for (const [x, y, z] of this.majaky) this.zare.dej(x, y, z, 2.6, 0xff3b30, sila);
    }
    for (let i = 0; i < Math.min(5, pozaru); i++) {
      const x = -210 + ((i * 137) % 400);
      const z = -190 - ((i * 53) % 90);
      plameny(this.ohen, this.zare, x, 8, z, 11, this.platno.klid ? 0 : cas, i);
      for (let j = 0; j < 6; j++) {
        const q = (cas / 7000 + j / 6 + i * 0.17) % 1;
        this.kour.dej(
          x + q * 46,
          14 + q * 92,
          z,
          9 + 26 * q,
          q < 0.25 ? 0x5a3a2c : 0x2b2e37,
          0.6 * (1 - q) * Math.min(1, q * 7),
          j + q,
        );
      }
    }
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
    this.cary.dej(x, 3, z, cil[0], cil[1], cil[2], 0.8, 11, 0xdbe8ff, sila, 0);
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
    this.stavMesta(false, 0, cas);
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
    this.stavMesta(st.tma === true, st.pozaru ?? 0, st.cas);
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

  /** Detailní cíl z Blenderu se stáhne, až když je na obrazovce. */
  private zpresniCil(cil: DruhUderu): void {
    if (this.detailCile.has(cil)) return;
    this.detailCile.add(cil);
    void detailniModel(`cil-${cil}`).then((d) => {
      const sit = d?.children[0];
      if (!d || !(sit instanceof Mesh)) return;
      sit.castShadow = sit.receiveShadow = false;
      d.scale.setScalar(MERITKO_CILE);
      this.cile[cil].clear();
      this.cile[cil].add(d);
      this.matCile[cil] = (sit.material as MeshStandardMaterial[]).map((m) => ({
        m,
        barva: m.color.clone(),
      }));
    });
  }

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
    // zásah cíl zčerná a zhasne, protože odpaliště přišlo o proud
    const spaleno = o ? o.dopadlo / 5 : 0;
    this.zpresniCil(o?.cil ?? vychozi);
    for (const { m, barva } of this.matCile[o?.cil ?? vychozi]) {
      // svítící díly (barva nad 1) zhasnou úplně
      m.color.copy(barva).multiplyScalar(barva.r > 1 ? 1 - 0.95 * spaleno : 1 - 0.6 * spaleno);
      m.emissiveIntensity = 1 - spaleno;
    }
    this.cile[o?.cil ?? vychozi].scale.y = 1 - 0.34 * spaleno;
    if (!o) {
      // náhled cíle z výšky, než hráč rozhodne
      const a = this.platno.klid ? 0.6 : cas / 9000;
      k.position.set(Math.sin(a) * 105, 58, cz + Math.cos(a) * 105);
      k.lookAt(0, 6, cz);
      this.skonci(dt, cas);
      return false;
    }
    const t = cas - o.start;
    const misto = (i: number): Bod => {
      const [x, z] = MISTA_DOPADU[o.cil][i] as [number, number];
      return [this.cile[o.cil].position.x + x * MERITKO_CILE, 3, cz + z * MERITKO_CILE];
    };
    const f = Math.min(1, t / DOPAD_ODVETY);
    const zd = -20 + (cz + 20) * f;
    // na výšku je záběr úzký, formace se musí vejít
    const rozestup = this.platno.vyska > this.platno.sirka ? 6 : 9;
    for (let i = 0; i < 5; i++) {
      if (i < o.dopadlo) continue;
      const sx = (i % 2 ? -1 : 1) * Math.ceil(i / 2) * rozestup;
      const z = zd + Math.ceil(i / 2) * 9;
      const y = (24 + Math.sin(cas / 600 + i) * 1.5) * (f > 0.86 ? 1 - (f - 0.86) * 5.4 : 1) + 4;
      this.fp1.dej(sx, y, z, Math.PI, f > 0.86 ? -0.3 : 0.02, Math.sin(cas / 700 + i) * 0.1);
      this.zare.dej(sx, y, z + 3, 1.3, 0xffb070, 0.7);
      if (t > DOPAD_ODVETY + i * 260 && o.dopadlo === i) {
        o.dopadlo += 1;
        const [dx, dy, dz] = misto(i);
        this.castice.vybuch(dx, dy + 2, dz, 9, true, this.platno.klid);
        this.svetlo.position.set(sx, 26, cz + 30);
        this.svetlo.intensity = this.platno.klid ? 0 : 5200;
        this.otres = 1.4;
        this.naEfekt?.('dopad', sx / 40, 1);
      }
    }
    // obrana cíle střílí stopovkami, dokud drony letí
    if (f > 0.25 && f < 1)
      for (let i = 0; i < 4; i++) {
        const x0 = [-34, 34, -26, 28][i] as number;
        const z0 = cz + ([-20, -14, 30, 34][i] as number);
        for (let j = 0; j < 10; j++) {
          const q = (cas / 620 + j / 10 + i * 0.21) % 1;
          if ((Math.floor(cas / 620 + j / 10 + i * 0.21) + i) % 3 === 0) continue;
          const mx = Math.sin(cas / 900 + i * 2) * 26;
          const bod = (u: number): Bod => [
            x0 + (mx - x0) * u,
            3 + 62 * u,
            z0 + (zd + 60 - z0) * u * 0.8,
          ];
          const a = bod(q);
          const b = bod(Math.max(0, q - 0.05));
          this.cary.dej(
            a[0],
            a[1],
            a[2],
            b[0],
            b[1],
            b[2],
            0.35,
            0.12,
            0xff6a5a,
            0.9 * (1 - q),
            0.1,
          );
        }
        this.zare.dej(x0, 3, z0, 3 + 1.5 * this.castice.r(), 0xffb070, 0.6);
      }
    if (o.dopadlo > 0)
      for (let i = 0; i < o.dopadlo; i++) {
        const [sx, y, z] = misto(i);
        plameny(this.ohen, this.zare, sx, y, z, 9, this.platno.klid ? 0 : cas, i);
        for (let j = 0; j < 4; j++) {
          const q = (cas / 3600 + j / 4 + i * 0.2) % 1;
          this.kour.dej(
            sx + q * 16,
            8 + q * 52,
            z,
            7 + 20 * q,
            q < 0.2 ? 0x6b4430 : 0x24262d,
            0.8 * (1 - q) * Math.min(1, q * 6),
            j + q,
          );
        }
      }
    // kamera letí za drony a před cílem zpomalí
    const naVysku = this.platno.vyska > this.platno.sirka;
    const kz = Math.max(zd + (naVysku ? 46 : 36), cz + (naVysku ? 92 : 80));
    const blizko = MathUtils.smoothstep(f, 0.45, 1);
    k.position.set(5 * Math.sin(cas / 1500), MathUtils.lerp(38, 30, blizko), kz);
    // za letu se kouká k obzoru, před cílem kamera skloní pohled přímo na něj
    k.lookAt(0, MathUtils.lerp(20, 9, blizko), MathUtils.lerp(kz - 90, cz, blizko));
    this.skonci(dt, cas);
    return t > DOBA_ODVETY;
  }
}
