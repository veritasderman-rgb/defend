// Levné kreslení mnoha efektů najednou: záře a kouř, paprsky a stopy, kruhy na zemi.
// Každá třída je jedna instancovaná síť, takže stovky efektů stojí jedno volání grafiky.

import {
  AdditiveBlending,
  BufferAttribute,
  Color,
  DoubleSide,
  DynamicDrawUsage,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  NormalBlending,
  ShaderMaterial,
  Vector2,
  type Texture,
} from 'three';

const barvaTmp = new Color();

abstract class Davka {
  readonly sit: Mesh;
  protected n = 0;
  private readonly atributy: { a: InstancedBufferAttribute; velikost: number }[] = [];

  constructor(
    protected readonly max: number,
    popis: [string, number][],
    vrchol: string,
    bod: string,
    pricist: boolean,
    uniforms: Record<string, { value: unknown }> = {},
    bezHloubky = false,
  ) {
    const g = new InstancedBufferGeometry();
    g.setAttribute(
      'position',
      new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3),
    );
    g.setIndex([0, 1, 2, 0, 2, 3]);
    for (const [jmeno, velikost] of popis) {
      const a = new InstancedBufferAttribute(new Float32Array(max * velikost), velikost);
      a.setUsage(DynamicDrawUsage);
      g.setAttribute(jmeno, a);
      this.atributy.push({ a, velikost });
    }
    g.instanceCount = 0;
    this.sit = new Mesh(
      g,
      new ShaderMaterial({
        vertexShader: vrchol,
        fragmentShader: bod,
        uniforms,
        transparent: true,
        depthWrite: false,
        depthTest: !bezHloubky,
        side: DoubleSide,
        blending: pricist ? AdditiveBlending : NormalBlending,
      }),
    );
    this.sit.frustumCulled = false;
  }

  protected data(i: number): Float32Array {
    return (this.atributy[i] as { a: InstancedBufferAttribute }).a.array as Float32Array;
  }

  zacni(): void {
    this.n = 0;
  }

  skonci(): void {
    (this.sit.geometry as InstancedBufferGeometry).instanceCount = this.n;
    this.sit.visible = this.n > 0;
    for (const { a, velikost } of this.atributy) {
      a.clearUpdateRanges();
      a.addUpdateRange(0, this.n * velikost);
      a.needsUpdate = true;
    }
  }

  protected barva(pole: Float32Array, i: number, hex: number, alfa: number): void {
    barvaTmp.setHex(hex);
    pole[i * 4] = barvaTmp.r;
    pole[i * 4 + 1] = barvaTmp.g;
    pole[i * 4 + 2] = barvaTmp.b;
    pole[i * 4 + 3] = alfa;
  }
}

/** Obrázky natočené ke kameře: záře, plameny, kouř. */
export class Zare extends Davka {
  constructor(max: number, textura: Texture, pricist: boolean) {
    super(
      max,
      [
        ['aMisto', 4],
        ['aBarva', 4],
        ['aUhel', 1],
      ],
      `attribute vec4 aMisto; attribute vec4 aBarva; attribute float aUhel;
       varying vec2 vUv; varying vec4 vB;
       void main(){ vUv = position.xy*.5+.5; vB = aBarva; float c=cos(aUhel), s=sin(aUhel);
         vec4 m = modelViewMatrix*vec4(aMisto.xyz,1.);
         m.xy += mat2(c,s,-s,c)*position.xy*aMisto.w;
         // o kousek blíž ke kameře, ať záři nerozřízne terén
         m.xyz *= 1.-min(.5, aMisto.w*.75/max(1.,-m.z)); gl_Position = projectionMatrix*m; }`,
      `uniform sampler2D uT; uniform float uZar; varying vec2 vUv; varying vec4 vB;
       void main(){ vec4 t = texture2D(uT,vUv); gl_FragColor = vec4(vB.rgb*t.rgb*(1.+uZar*t.a*t.a*vB.a), vB.a*t.a);
         #include <colorspace_fragment>
       }`,
      pricist,
      // svítící efekty mají uprostřed přepal, ze kterého pak vzniká záře
      { uT: { value: textura }, uZar: { value: pricist ? 1.6 : 0 } },
    );
  }

  dej(x: number, y: number, z: number, r: number, barva: number, alfa: number, uhel = 0): void {
    if (alfa <= 0.005 || r <= 0 || this.n >= this.max) return;
    const i = this.n++;
    const m = this.data(0);
    m[i * 4] = x;
    m[i * 4 + 1] = y;
    m[i * 4 + 2] = z;
    m[i * 4 + 3] = r;
    this.barva(this.data(1), i, barva, Math.min(1, alfa));
    this.data(2)[i] = uhel;
  }
}

/** Úsečky s tloušťkou ve světě: stopy střel, světlomety, koridory. */
export class Cary extends Davka {
  constructor(max: number, pricist: boolean, bezHloubky = false) {
    super(
      max,
      [
        ['aOd', 4],
        ['aDo', 4],
        ['aBarva', 4],
        ['aKonec', 2],
      ],
      `attribute vec4 aOd; attribute vec4 aDo; attribute vec4 aBarva; attribute vec2 aKonec;
       varying vec2 vUv; varying vec4 vB; varying float vP; varying float vL;
       void main(){ float k = position.x*.5+.5; vUv = vec2(k, position.y); vB = aBarva; vP = aKonec.y;
         vec4 a = modelViewMatrix*vec4(aOd.xyz,1.); vec4 b = modelViewMatrix*vec4(aDo.xyz,1.);
         vL = distance(aOd.xyz,aDo.xyz);
         vec4 m = mix(a,b,k); vec3 d = b.xyz-a.xyz; vec3 s = cross(d, m.xyz);
         float l = length(s); s = l > 1e-5 ? s/l : vec3(0.,1.,0.);
         m.xyz += s*position.y*mix(aOd.w,aDo.w,k); vB.a *= mix(1.,aKonec.x,k);
         gl_Position = projectionMatrix*m; }`,
      `uniform float uCas; varying vec2 vUv; varying vec4 vB; varying float vP; varying float vL;
       void main(){ float a = 1.-vUv.y*vUv.y; a *= a;
         if (vP > 0.) a *= .22+.78*smoothstep(.35,.6,abs(fract(vUv.x*vL/vP-uCas)*2.-1.));
         gl_FragColor = vec4(vB.rgb, vB.a*a);
         #include <colorspace_fragment>
       }`,
      pricist,
      { uCas: { value: 0 } },
      bezHloubky,
    );
  }

  cas(t: number): void {
    ((this.sit.material as ShaderMaterial).uniforms['uCas'] as { value: number }).value = t;
  }

  /** `konec` je násobek průhlednosti na konci čáry, `carkovani` délka jedné čárky (0 = plná). */
  dej(
    ax: number,
    ay: number,
    az: number,
    bx: number,
    by: number,
    bz: number,
    sirkaOd: number,
    sirkaDo: number,
    barva: number,
    alfa: number,
    konec = 1,
    carkovani = 0,
  ): void {
    if (alfa <= 0.005 || this.n >= this.max) return;
    const i = this.n++;
    this.data(0).set([ax, ay, az, sirkaOd], i * 4);
    this.data(1).set([bx, by, bz, sirkaDo], i * 4);
    this.barva(this.data(2), i, barva, Math.min(1, alfa));
    this.data(3).set([konec, carkovani], i * 2);
  }
}

/** Kruhy ležící na zemi: podstavce jednotek s obloukem přebíjení, dosah, tlaková vlna. */
export class Kruhy extends Davka {
  constructor(max: number) {
    super(
      max,
      [
        ['aMisto', 4],
        ['aBarva', 4],
        ['aTvar', 3],
      ],
      `attribute vec4 aMisto; attribute vec4 aBarva; attribute vec3 aTvar;
       varying vec2 vUv; varying vec4 vB; varying vec3 vT;
       void main(){ vUv = position.xy; vB = aBarva; vT = aTvar;
         gl_Position = projectionMatrix*modelViewMatrix*vec4(aMisto.xyz+vec3(position.x,0.,position.y)*aMisto.w,1.); }`,
      `varying vec2 vUv; varying vec4 vB; varying vec3 vT;
       void main(){ float r = length(vUv); if (r > 1.) discard;
         float w = fwidth(r)*1.2;
         float kruh = smoothstep(vT.x-w,vT.x+w,r)*(1.-smoothstep(1.-2.*w,1.,r));
         float u = fract(atan(vUv.x,-vUv.y)/6.2831853+1.);
         kruh *= u <= vT.y ? 1. : .18;
         float a = max(kruh, vT.z*(1.-smoothstep(1.-2.*w,1.,r)));
         gl_FragColor = vec4(vB.rgb, vB.a*a);
         #include <colorspace_fragment>
       }`,
      false,
    );
  }

  /** `vnitrni` 0 až 1 = poloměr díry, `podil` = kolik kruhu je plně vybarveno, `vypln` = průhlednost středu. */
  dej(
    x: number,
    y: number,
    z: number,
    r: number,
    barva: number,
    alfa: number,
    vnitrni = 0.86,
    podil = 1,
    vypln = 0,
  ): void {
    if (alfa <= 0.005 || r <= 0 || this.n >= this.max) return;
    const i = this.n++;
    this.data(0).set([x, y, z, r], i * 4);
    this.barva(this.data(1), i, barva, Math.min(1, alfa));
    this.data(2).set([vnitrni, podil, vypln], i * 3);
  }
}

/** Skutečná velikost plátna v CSS pixelech, sdílená při převodu bodů na obrazovku. */
export const velikostPlatna = new Vector2();
