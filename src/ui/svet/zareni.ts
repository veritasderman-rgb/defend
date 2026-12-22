// Dokončení obrazu v grafické kartě: scéna se nakreslí ve vysokém rozsahu jasu, světla se rozzáří
// do okolí a teprve potom se obraz převede na barvy obrazovky. Na slabém telefonu se to vypne.

import {
  HalfFloatType,
  LinearFilter,
  Mesh,
  OrthographicCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  Vector2,
  WebGLRenderTarget,
  type Camera,
  type Texture,
  type WebGLRenderer,
} from 'three';

const VRCHOL = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy,0.,1.); }`;

/** Zmenšení na polovinu: střed a čtyři rohy, první krok navíc vybere jen jasná místa. */
const DOLU = `uniform sampler2D uT; uniform vec2 uPx; uniform float uPrah; varying vec2 vUv;
  void main(){
    vec3 c = texture2D(uT,vUv).rgb*4.;
    c += texture2D(uT,vUv+uPx).rgb + texture2D(uT,vUv-uPx).rgb;
    c += texture2D(uT,vUv+vec2(uPx.x,-uPx.y)).rgb + texture2D(uT,vUv+vec2(-uPx.x,uPx.y)).rgb;
    c /= 8.;
    if (uPrah > 0.) { c = min(c, vec3(9.)); float j = max(c.r,max(c.g,c.b)); c *= smoothstep(uPrah*.55,uPrah*1.7,j); }
    gl_FragColor = vec4(c,1.); }`;

/** Zvětšení zpět s měkkým rozostřením a přičtením jemnější úrovně. */
const NAHORU = `uniform sampler2D uT; uniform sampler2D uJemna; uniform vec2 uPx; uniform float uVaha; varying vec2 vUv;
  void main(){
    vec2 p = uPx;
    vec3 c = texture2D(uT,vUv+vec2(-p.x*2.,0.)).rgb + texture2D(uT,vUv+vec2(p.x*2.,0.)).rgb
      + texture2D(uT,vUv+vec2(0.,p.y*2.)).rgb + texture2D(uT,vUv+vec2(0.,-p.y*2.)).rgb;
    c += 2.*(texture2D(uT,vUv+p).rgb + texture2D(uT,vUv-p).rgb
      + texture2D(uT,vUv+vec2(p.x,-p.y)).rgb + texture2D(uT,vUv+vec2(-p.x,p.y)).rgb);
    gl_FragColor = vec4(c/12.*uVaha + texture2D(uJemna,vUv).rgb,1.); }`;

const KONEC = `uniform sampler2D uT; uniform sampler2D uZar; uniform float uSila; uniform float uCas; varying vec2 vUv;
  float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
  void main(){
    vec3 c = texture2D(uT,vUv).rgb + texture2D(uZar,vUv).rgb*uSila;
    vec2 q = vUv-.5; c *= 1.-dot(q,q)*.62;
    gl_FragColor = vec4(c,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    gl_FragColor.rgb += (h(vUv*913.+uCas)-.5)*.018;
  }`;

const UROVNI = 5;

export class Zareni {
  sila = 0.85;
  prah = 0.85;
  private readonly hlavni: WebGLRenderTarget;
  private readonly dolu: WebGLRenderTarget[] = [];
  private readonly nahoru: WebGLRenderTarget[] = [];
  private readonly scena = new Scene();
  private readonly kamera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly ctverec: Mesh<PlaneGeometry, ShaderMaterial>;
  private readonly mDolu = material(DOLU, { uT: null, uPx: new Vector2(), uPrah: 0 });
  private readonly mNahoru = material(NAHORU, {
    uT: null,
    uJemna: null,
    uPx: new Vector2(),
    uVaha: 1,
  });
  private readonly mKonec = material(KONEC, { uT: null, uZar: null, uSila: 1, uCas: 0 });

  /** Umí zařízení kreslit do textury s vysokým rozsahem? */
  static jde(r: WebGLRenderer): boolean {
    return (
      r.extensions.has('EXT_color_buffer_float') || r.extensions.has('EXT_color_buffer_half_float')
    );
  }

  constructor(vzorku: number) {
    const cil = (s: number, hloubka: boolean): WebGLRenderTarget =>
      new WebGLRenderTarget(4, 4, {
        type: HalfFloatType,
        minFilter: LinearFilter,
        magFilter: LinearFilter,
        samples: s,
        depthBuffer: hloubka,
      });
    this.hlavni = cil(vzorku, true);
    for (let i = 0; i < UROVNI; i++) {
      this.dolu.push(cil(0, false));
      this.nahoru.push(cil(0, false));
    }
    this.ctverec = new Mesh(new PlaneGeometry(2, 2), this.mDolu);
    this.ctverec.frustumCulled = false;
    this.scena.add(this.ctverec);
  }

  velikost(w: number, h: number): void {
    this.hlavni.setSize(w, h);
    for (let i = 0; i < UROVNI; i++) {
      const d = 2 ** (i + 1);
      const sw = Math.max(2, Math.round(w / d));
      const sh = Math.max(2, Math.round(h / d));
      this.dolu[i]?.setSize(sw, sh);
      this.nahoru[i]?.setSize(sw, sh);
    }
  }

  private krok(r: WebGLRenderer, m: ShaderMaterial, kam: WebGLRenderTarget | null): void {
    this.ctverec.material = m;
    r.setRenderTarget(kam);
    r.render(this.scena, this.kamera);
  }

  vykresli(r: WebGLRenderer, scena: Scene, kamera: Camera, cas: number): void {
    r.setRenderTarget(this.hlavni);
    r.render(scena, kamera);
    let zdroj: WebGLRenderTarget = this.hlavni;
    for (let i = 0; i < UROVNI; i++) {
      const kam = this.dolu[i] as WebGLRenderTarget;
      nastav(this.mDolu, 'uT', zdroj.texture);
      nastav(this.mDolu, 'uPrah', i === 0 ? this.prah : 0);
      px(this.mDolu, zdroj);
      this.krok(r, this.mDolu, kam);
      zdroj = kam;
    }
    for (let i = UROVNI - 2; i >= 0; i--) {
      const kam = this.nahoru[i] as WebGLRenderTarget;
      nastav(this.mNahoru, 'uT', zdroj.texture);
      nastav(this.mNahoru, 'uJemna', (this.dolu[i] as WebGLRenderTarget).texture);
      px(this.mNahoru, zdroj);
      this.krok(r, this.mNahoru, kam);
      zdroj = kam;
    }
    nastav(this.mKonec, 'uT', this.hlavni.texture);
    nastav(this.mKonec, 'uZar', zdroj.texture);
    nastav(this.mKonec, 'uSila', this.sila / UROVNI);
    nastav(this.mKonec, 'uCas', (cas / 1000) % 7);
    this.krok(r, this.mKonec, null);
  }

  uvolni(): void {
    for (const t of [this.hlavni, ...this.dolu, ...this.nahoru]) t.dispose();
    for (const m of [this.mDolu, this.mNahoru, this.mKonec]) m.dispose();
    this.ctverec.geometry.dispose();
  }
}

function material(
  bod: string,
  uniforms: Record<string, Texture | Vector2 | number | null>,
): ShaderMaterial {
  return new ShaderMaterial({
    vertexShader: VRCHOL,
    fragmentShader: bod,
    uniforms: Object.fromEntries(Object.entries(uniforms).map(([k, value]) => [k, { value }])),
    depthTest: false,
    depthWrite: false,
  });
}

function nastav(m: ShaderMaterial, jmeno: string, hodnota: Texture | number): void {
  (m.uniforms[jmeno] as { value: unknown }).value = hodnota;
}

function px(m: ShaderMaterial, zdroj: WebGLRenderTarget): void {
  ((m.uniforms['uPx'] as { value: Vector2 }).value as Vector2).set(
    1 / zdroj.width,
    1 / zdroj.height,
  );
}
