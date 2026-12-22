// 3D krajina: výškové pole z reliéfu mapy, Ukrajina mírně vyvýšená, města z domů se svítícími okny.

import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Group,
  Mesh,
  MeshLambertMaterial,
  PlaneGeometry,
  RepeatWrapping,
  SRGBColorSpace,
  ShaderMaterial,
  TextureLoader,
  type Texture,
} from 'three';
import { LAT0, LON0, MESTA, PX_LAT, PX_LON, VH, VW, projekce } from '../mapa/geometrie';
import { vyska } from '../mapa/podklad';
import { PEVNINA, UKRAJINA } from '../mapa/zeme';
import { bajty } from './detailni';
import { postav } from './modely';
import krajinaMala from './textury/krajina-mala.webp';
import krajinaVelka from './textury/krajina-velka.webp';
import svetlaMala from './textury/svetla-mala.webp';
import svetlaVelka from './textury/svetla-velka.webp';

/** Převod souřadnic mapy (0 až 1000 × 0 až 840) na svět. Jeden díl světa je 10 dílků mapy. */
export function naSvet(vx: number, vy: number): [number, number] {
  return [(vx - VW / 2) / 10, (vy - VH / 2) / 10];
}

const NX = 170;
const NZ = 143;

/** Maska pevniny a Ukrajiny v rozlišení mřížky: 0 moře, 1 pevnina, 2 Ukrajina. */
function masky(): { pevnina: Uint8ClampedArray; ukrajina: Uint8ClampedArray } {
  const kresli = (mnohouhelniky: number[][]): Uint8ClampedArray => {
    const c = document.createElement('canvas');
    c.width = NX + 1;
    c.height = NZ + 1;
    const g = c.getContext('2d', { willReadFrequently: true }) as CanvasRenderingContext2D;
    g.fillStyle = '#fff';
    for (const m of mnohouhelniky) {
      g.beginPath();
      for (let i = 0; i < m.length; i += 2) {
        const [x, y] = projekce((m[i] as number) / 100, (m[i + 1] as number) / 100);
        g.lineTo((x / VW) * NX + 0.5, (y / VH) * NZ + 0.5);
      }
      g.fill();
    }
    return g.getImageData(0, 0, NX + 1, NZ + 1).data;
  };
  return { pevnina: kresli(PEVNINA), ukrajina: kresli(UKRAJINA) };
}

let vysky: Float32Array | null = null;
let uzemi: Uint8Array | null = null;

function spoctiVysky(): Float32Array {
  if (vysky) return vysky;
  const { pevnina, ukrajina } = masky();
  const v = new Float32Array((NX + 1) * (NZ + 1));
  uzemi = new Uint8Array(v.length);
  for (let j = 0; j <= NZ; j++)
    for (let i = 0; i <= NX; i++) {
      const k = j * (NX + 1) + i;
      const ua = (ukrajina[k * 4 + 3] as number) / 255;
      (uzemi as Uint8Array)[k] = ua > 0.6 ? 1 : 0;
      const pe = Math.max(ua, (pevnina[k * 4 + 3] as number) / 255);
      const h = vyska(LON0 + (i / NX) * (VW / PX_LON), LAT0 - (j / NZ) * (VH / PX_LAT));
      v[k] = pe * (Math.max(0, h - 0.12) * 2.6 + ua * 0.9);
    }
  vysky = v;
  return v;
}

/** Výška země v bodě světa. */
export function vyskaZeme(x: number, z: number): number {
  const v = spoctiVysky();
  const fx = Math.max(0, Math.min(NX - 0.001, ((x * 10 + VW / 2) / VW) * NX));
  const fz = Math.max(0, Math.min(NZ - 0.001, ((z * 10 + VH / 2) / VH) * NZ));
  const i = Math.floor(fx);
  const j = Math.floor(fz);
  const a = fx - i;
  const b = fz - j;
  const k = j * (NX + 1) + i;
  const h = (n: number): number => v[n] as number;
  return (
    (h(k) * (1 - a) + h(k + 1) * a) * (1 - b) + (h(k + NX + 1) * (1 - a) + h(k + NX + 2) * a) * b
  );
}

/** Leží bod světa na ukrajinské pevnině? */
export function jeUkrajina(x: number, z: number): boolean {
  spoctiVysky();
  const i = Math.round(((x * 10 + VW / 2) / VW) * NX);
  const j = Math.round(((z * 10 + VH / 2) / VH) * NZ);
  if (i < 0 || j < 0 || i > NX || j > NZ) return false;
  return (uzemi as Uint8Array)[j * (NX + 1) + i] === 1;
}

/** Hladký opakovatelný šum 32 × 32 buněk. Čtení z textury je na telefonu levnější než počítání. */
function sumovaTextura(): CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d') as CanvasRenderingContext2D;
  const d = g.createImageData(256, 256);
  let n = 23;
  const mriz = Array.from({ length: 1024 }, () => (n = (n * 16807) % 2147483647) / 2147483647);
  const h = (x: number, y: number): number => mriz[(y & 31) * 32 + (x & 31)] as number;
  for (let y = 0; y < 256; y++)
    for (let x = 0; x < 256; x++) {
      const i = x >> 3;
      const j = y >> 3;
      const a = (x & 7) / 8;
      const b = (y & 7) / 8;
      const u = a * a * (3 - 2 * a);
      const v = b * b * (3 - 2 * b);
      const w =
        (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - v) +
        (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * v;
      d.data.set([w * 255, w * 255, w * 255, 255], (y * 256 + x) * 4);
    }
  g.putImageData(d, 0, 0);
  const t = new CanvasTexture(c);
  t.wrapS = t.wrapT = RepeatWrapping;
  return t;
}

/** Moře a tma za okrajem mapy. Na jihu se hladina vlní a leží na ní odlesk měsíce. */
export function more(): Mesh<PlaneGeometry, ShaderMaterial> {
  const g = new PlaneGeometry(640, 640);
  g.rotateX(-Math.PI / 2);
  const m = new Mesh(
    g,
    new ShaderMaterial({
      uniforms: { uCas: { value: 0 }, uSvitani: { value: 0 }, uSum: { value: sumovaTextura() } },
      vertexShader: `varying vec3 vP; void main(){ vP = (modelMatrix*vec4(position,1.)).xyz;
        gl_Position = projectionMatrix*viewMatrix*vec4(vP,1.); }`,
      fragmentShader: `uniform float uCas; uniform float uSvitani; varying vec3 vP;
        uniform sampler2D uSum;
        float n(vec2 p){ return texture2D(uSum, p/32.).r; }
        float vlna(vec2 p){ return n(p*.42+uCas*vec2(.09,.04))*.65+n(p.yx*1.1-uCas*vec2(.06,.1))*.35; }
        void main(){
          vec2 p = vP.xz; vec3 k = normalize(cameraPosition-vP);
          float e = .5, a = vlna(p);
          vec3 nor = normalize(vec3((a-vlna(p+vec2(e,0.)))*.42, 1., (a-vlna(p+vec2(0.,e)))*.42));
          vec3 L = normalize(vec3(-.16,.62,-.77));
          float od = pow(max(dot(reflect(-L,nor),k),0.), 34.);
          float fr = pow(1.-max(dot(nor,k),0.),4.);
          vec3 c = vec3(.0035,.013,.032) + vec3(.02,.05,.10)*fr + vec3(.75,.86,1.)*od*.085;
          c += vec3(.012,.026,.045)*a*.35;
          // na severu a po stranách je pevnina, kterou mapa neukazuje: jen tma a opar
          float jih = smoothstep(-6.,16., p.y - abs(p.x-4.)*.30);
          vec3 tma = vec3(.0045,.0075,.0135)*(.6+.8*n(p*.05));
          c = mix(tma, c, jih);
          float dal = smoothstep(60.,210.,length(p)); c = mix(c, vec3(.004,.009,.02), dal);
          c += uSvitani*vec3(.05,.03,.03);
          gl_FragColor = vec4(c,1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }),
  );
  m.position.y = -0.04;
  return m;
}

const velka = window.innerWidth > 900 || window.devicePixelRatio > 2.4;

function textura(url: string, hotovo: () => void): Texture {
  const t = new TextureLoader().load(url, hotovo);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** Krajina s upečeným povrchem (tools/grafika/krajina.py). Objeví se, až se textury stáhnou. */
export function krajina(): Mesh<PlaneGeometry, MeshLambertMaterial> {
  const g = new PlaneGeometry(VW / 10, VH / 10, NX, NZ);
  g.rotateX(-Math.PI / 2);
  const p = g.getAttribute('position') as BufferAttribute;
  const v = spoctiVysky();
  for (let i = 0; i < p.count; i++) p.setY(i, v[i] as number);
  g.computeVertexNormals();
  let zbyva = 2;
  const hotovo = (): void => {
    if (--zbyva === 0) m.visible = true;
  };
  const m = new Mesh(
    g,
    new MeshLambertMaterial({
      map: textura(velka ? krajinaVelka : krajinaMala, hotovo),
      emissiveMap: textura(velka ? svetlaVelka : svetlaMala, hotovo),
      emissive: 0xffffff,
      emissiveIntensity: 1,
      transparent: true,
    }),
  );
  m.visible = false;
  return m;
}

/** Okna velkých měst na mapě: opakovatelná mřížka 8 × 8. Roh buňky je vždy tmavý, patří plochám bez oken. */
export function texturaOkenMest(): CanvasTexture {
  const b = 16;
  const c = document.createElement('canvas');
  c.width = c.height = 8 * b;
  const g = c.getContext('2d') as CanvasRenderingContext2D;
  g.fillStyle = '#000';
  g.fillRect(0, 0, c.width, c.height);
  let n = 19;
  const r = (): number => (n = (n * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 8; i++)
    for (let j = 0; j < 8; j++) {
      if (r() > 0.56) continue;
      g.fillStyle = r() > 0.3 ? '#ffb866' : r() > 0.4 ? '#ffe2b8' : '#cfe0ff';
      g.globalAlpha = 0.5 + 0.5 * r();
      g.fillRect(i * b + 3, j * b + 4, b - 6, b - 7);
    }
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.wrapS = t.wrapT = RepeatWrapping;
  t.anisotropy = 4;
  return t;
}

interface SouborMesta {
  od: number[];
  rozsah: number;
  poloha: string;
  normala: string;
  barva: string;
  uv: string;
  index: string;
}

const SOUBORY = import.meta.glob<{ default: SouborMesta }>('./mesta/*.json');

function geometrieMesta(s: SouborMesta): BufferGeometry {
  const q = new Uint16Array(bajty(s.poloha));
  const poloha = new Float32Array(q.length);
  for (let i = 0; i < q.length; i++)
    poloha[i] = (s.od[i % 3] as number) + ((q[i] as number) / 65535) * s.rozsah;
  // barvy jsou pod odmocninou; čtvrtá složka říká, jak moc plocha sama svítí
  const c = new Uint8Array(bajty(s.barva));
  const barva = new Float32Array(c.length);
  for (let i = 0; i < c.length; i++)
    barva[i] = i % 4 === 3 ? (c[i] as number) / 255 : ((c[i] as number) / 255) ** 2;
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(poloha, 3));
  g.setAttribute('normal', new BufferAttribute(new Int8Array(bajty(s.normala)), 3, true));
  g.setAttribute('color', new BufferAttribute(barva, 4));
  const uv = Float32Array.from(new Uint8Array(bajty(s.uv)), (x) => x / 8);
  g.setAttribute('uv', new BufferAttribute(uv, 2));
  g.setIndex(new BufferAttribute(new Uint16Array(bajty(s.index)), 1));
  return g;
}

export class Mesto3D {
  readonly skupina = new Group();
  readonly x: number;
  readonly y: number;
  readonly z: number;
  /** místo energetického uzlu vůči městu */
  readonly uzel: [number, number];
  private readonly jas = { value: 1 };
  private readonly matUzel: MeshLambertMaterial;

  constructor(index: number, okna: CanvasTexture) {
    const m = MESTA[index]!;
    [this.x, this.z] = naSvet(m.x, m.y);
    // podstava města sedí na nejvyšším místě pod ním, ať z ní nekouká kopec
    let y = 0;
    for (let i = 0; i < 24; i++) {
      const d = i < 8 ? 1.6 : 3.2;
      y = Math.max(y, vyskaZeme(this.x + Math.cos(i) * d, this.z + Math.sin(i) * d));
    }
    this.y = y;
    const material = new MeshLambertMaterial({
      vertexColors: true,
      emissive: 0xffffff,
      emissiveMap: okna,
    });
    material.onBeforeCompile = (s) => {
      s.uniforms['uJas'] = this.jas;
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uJas;')
        .replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
          totalEmissiveRadiance = (totalEmissiveRadiance*1.15 + vColor.rgb*vColor.a*1.5)*uJas;`,
        );
    };
    void SOUBORY[`./mesta/${m.id}.json`]?.().then((f) => {
      const sit = new Mesh(geometrieMesta(f.default), material);
      sit.position.set(this.x, this.y, this.z);
      this.skupina.add(sit);
    });
    // elektrárna stojí na opačné straně, než odkud vede koridor
    this.uzel = [index === 5 ? -4.9 : -4.7, 2.8];
    this.matUzel = new MeshLambertMaterial({ vertexColors: true });
    const e = new Mesh(postav('energie', false).naGeometrii(0.17), this.matUzel);
    const ex = this.x + this.uzel[0];
    const ez = this.z + this.uzel[1];
    e.position.set(ex, vyskaZeme(ex, ez), ez);
    e.rotation.y = 0.5;
    this.skupina.add(e);
  }

  /** `jas` 0 až 1 je světlo oken a ulic, `hpUzlu` 0 až 1 stav elektrárny. */
  nastav(jas: number, hpUzlu: number, svitani: number): void {
    this.jas.value = jas * (1 - 0.6 * svitani);
    this.matUzel.color
      .setRGB(1, 0.35 + 0.65 * hpUzlu, 0.3 + 0.7 * hpUzlu)
      .multiplyScalar(0.5 + 0.5 * hpUzlu);
  }
}
