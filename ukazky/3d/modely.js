// Technika vymodelovaná kódem. Každá funkce vrací THREE.Group v metrech, příď míří na +Z.
// Proporce jsou přibližné podle veřejně známých celkových rozměrů, bez značek a nápisů.
import * as THREE from 'three';

const mat = (barva, drsnost = 0.75, kov = 0.1, dalsi = {}) =>
  new THREE.MeshStandardMaterial({ color: barva, roughness: drsnost, metalness: kov, ...dalsi });

function dil(g, geo, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const o = new THREE.Mesh(geo, m);
  o.position.set(x, y, z);
  o.rotation.set(rx, ry, rz);
  o.castShadow = o.receiveShadow = true;
  g.add(o);
  return o;
}
/** Hladký obrys pro rotační těleso z několika řídicích bodů [poloměr, z]. */
const obrys = (p) => new THREE.SplineCurve(p.map(([r, z]) => new THREE.Vector2(r, z)).reverse())
  .getPoints(56).map((v) => new THREE.Vector2(Math.max(0, v.x), v.y));
const kvadr = (a, b, c) => new THREE.BoxGeometry(a, b, c);
const valec = (r1, r2, h, n = 24) => new THREE.CylinderGeometry(r1, r2, h, n);

/** Kvádr se zkosenými hranami: obrys v rovině YZ vytažený do šířky. */
function profil(body, sirka, zkos = 0.03) {
  const s = new THREE.Shape(body.map(([z, y]) => new THREE.Vector2(z, y)));
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: sirka - 2 * zkos, bevelEnabled: true, bevelSize: zkos, bevelThickness: zkos, bevelSegments: 2,
  });
  geo.translate(0, 0, -(sirka - 2 * zkos) / 2);
  geo.rotateY(-Math.PI / 2);
  return geo;
}

function vrtule(listu, r, barva = 0x15171c) {
  const g = new THREE.Group();
  const m = mat(barva, 0.5);
  for (let i = 0; i < listu; i++) {
    const s = new THREE.Shape();
    s.moveTo(0, -0.02 * r * 5);
    s.quadraticCurveTo(r * 0.55, -r * 0.13, r, -r * 0.03);
    s.lineTo(r, r * 0.03);
    s.quadraticCurveTo(r * 0.5, r * 0.09, 0, r * 0.06);
    const list = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.012 * r * 4, bevelEnabled: false }), m);
    list.rotation.z = (i / listu) * Math.PI * 2;
    g.add(list);
  }
  const kotouc = new THREE.Mesh(new THREE.CircleGeometry(r, 48),
    new THREE.MeshBasicMaterial({ color: 0xaec4e6, transparent: true, opacity: 0.09, side: THREE.DoubleSide, depthWrite: false }));
  g.add(kotouc);
  g.userData.toci = true;
  return g;
}

/** Vrtulový útočný dron s deltovitým křídlem, délka asi 3,5 m, rozpětí 2,5 m. */
export function utocnyDron() {
  const g = new THREE.Group();
  const kuze = mat(0x5b626b, 0.82);
  const tmava = mat(0x2b3037, 0.7);
  const kov = mat(0x8c939c, 0.38, 0.75);
  // trup jako rotační těleso
  const p = [[0, 1.76], [0.045, 1.72], [0.1, 1.6], [0.155, 1.4], [0.19, 1.1], [0.205, 0.6], [0.205, -0.7], [0.19, -1.15], [0.15, -1.4], [0.12, -1.46], [0, -1.46]];
  const trup = new THREE.LatheGeometry(obrys(p), 40);
  trup.rotateX(Math.PI / 2);
  dil(g, trup, kuze);
  // křídlo: zaoblený náběh, lomená odtoková hrana
  const s = new THREE.Shape();
  s.moveTo(0, 1.32);
  s.lineTo(0.3, 0.82);
  s.lineTo(1.2, -0.98);
  s.lineTo(1.2, -1.3);
  s.lineTo(0.42, -1.18);
  s.lineTo(0, -1.18);
  for (const strana of [1, -1]) {
    const geo = new THREE.ExtrudeGeometry(s, { depth: 0.045, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.028, bevelSegments: 4 });
    geo.translate(0, 0, -0.022);
    geo.rotateX(Math.PI / 2);
    geo.scale(strana, 1, 1);
    if (strana < 0) { const ix = geo.index; if (!ix) { const a = geo.attributes.position; for (let i = 0; i < a.count; i += 3) { for (const at of [geo.attributes.position, geo.attributes.normal, geo.attributes.uv]) { const n = at.itemSize; for (let k = 0; k < n; k++) { const t = at.array[(i + 1) * n + k]; at.array[(i + 1) * n + k] = at.array[(i + 2) * n + k]; at.array[(i + 2) * n + k] = t; } } } } geo.computeVertexNormals(); }
    dil(g, geo, kuze);
    // svislé ploutve na koncích křídel
    const f = new THREE.Shape();
    f.moveTo(-0.92, 0); f.lineTo(-1.12, 0.36); f.lineTo(-1.36, 0.36); f.lineTo(-1.34, -0.3); f.lineTo(-1.14, -0.3);
    const fg = new THREE.ExtrudeGeometry(f, { depth: 0.025, bevelEnabled: true, bevelSize: 0.01, bevelThickness: 0.01, bevelSegments: 2 });
    fg.rotateY(-Math.PI / 2);
    dil(g, fg, kuze, strana * 1.215 + 0.012, 0, 0);
    // klapky a spáry
    dil(g, kvadr(0.62, 0.012, 0.16), tmava, strana * 0.8, 0.052, -1.1, 0, strana * 0.15, 0);
    dil(g, kvadr(0.62, 0.108, 0.012), tmava, strana * 0.79, 0, -1.005, 0, strana * 0.15, 0);
    // hlavy motoru
    dil(g, valec(0.062, 0.07, 0.17), kov, strana * 0.19, 0.03, -1.53, 0, 0, Math.PI / 2);
    for (let i = 0; i < 4; i++) dil(g, valec(0.082, 0.082, 0.008), kov, strana * (0.14 + i * 0.03), 0.03, -1.53, 0, 0, Math.PI / 2);
  }
  // spoje panelů
  for (const z of [1.12, 0.5, -0.45, -1.05]) {
    const t = dil(g, new THREE.TorusGeometry(z > 1 ? 0.19 : 0.2065, 0.0035, 6, 48), tmava, 0, 0, z);
    t.castShadow = false;
  }
  dil(g, kvadr(0.2, 0.02, 0.34), tmava, 0, 0.2, 0.15);
  dil(g, valec(0.035, 0.035, 0.03), mat(0x111418, 0.3, 0.4), 0, 0.215, 0.7);
  dil(g, valec(0.1, 0.13, 0.2), tmava, 0, 0, -1.52, Math.PI / 2);
  dil(g, new THREE.ConeGeometry(0.055, 0.12, 20), tmava, 0, 0, -1.72, -Math.PI / 2);
  const v = vrtule(2, 0.4);
  v.position.z = -1.67;
  g.add(v);
  g.userData = { vyska: 1.5, letici: true, delka: 3.5 };
  return g;
}

/** Záchytný dron: tělo ve tvaru náboje, čtyři ramena s vrtulemi, výška asi 0,5 m. Ve scéně 5×. */
export function zachytnyDron() {
  const g = new THREE.Group();
  const bila = mat(0xdfe4ea, 0.5);
  const tmava = mat(0x23272e, 0.55);
  const zluta = mat(0xffc928, 0.5);
  const p = [[0, 0.3], [0.03, 0.292], [0.055, 0.262], [0.07, 0.215], [0.076, 0.14], [0.076, -0.12], [0.066, -0.19], [0.04, -0.235], [0, -0.24]];
  const telo = new THREE.LatheGeometry(obrys(p), 48);
  telo.rotateX(Math.PI / 2);
  dil(g, telo, bila);
  dil(g, new THREE.SphereGeometry(0.036, 32, 20), mat(0x0b0d11, 0.08, 0.3), 0, 0, 0.27);
  dil(g, new THREE.TorusGeometry(0.0765, 0.0045, 8, 48), zluta, 0, 0, 0.1);
  dil(g, new THREE.TorusGeometry(0.0765, 0.002, 8, 48), tmava, 0, 0, -0.06);
  for (let i = 0; i < 4; i++) {
    const r = new THREE.Group();
    r.rotation.z = Math.PI / 4 + (i * Math.PI) / 2;
    const s = new THREE.Shape();
    s.moveTo(0.06, 0.1); s.lineTo(0.2, -0.045); s.lineTo(0.2, -0.13); s.lineTo(0.06, -0.12);
    const geo = new THREE.ExtrudeGeometry(s, { depth: 0.01, bevelEnabled: true, bevelSize: 0.003, bevelThickness: 0.003, bevelSegments: 2 });
    geo.translate(0, 0, -0.005);
    geo.rotateX(Math.PI / 2);
    dil(r, geo, tmava);
    dil(r, valec(0.021, 0.021, 0.07), tmava, 0.205, 0, -0.09, Math.PI / 2);
    dil(r, valec(0.0215, 0.0215, 0.012), zluta, 0.205, 0, -0.07, Math.PI / 2);
    const v = vrtule(3, 0.088, 0x1a1d23);
    v.position.set(0.205, 0, -0.13);
    v.userData.smer = i % 2 ? 1 : -1;
    r.add(v);
    g.add(r);
  }
  g.scale.setScalar(5);
  const o = new THREE.Group();
  o.add(g);
  o.userData = { vyska: 1.6, letici: true, delka: 0.54, naklon: -0.5 };
  return o;
}

/** Odpalovací zařízení na návěsu s tahačem, délka asi 13 m. Ve scéně zmenšené. */
export function odpalovac() {
  const g = new THREE.Group();
  const zel = mat(0x59654a, 0.85);
  const zelT = mat(0x434d39, 0.88);
  const pis = mat(0x77805f, 0.82);
  const guma = mat(0x16181b, 0.95);
  const kov = mat(0x6d747b, 0.5, 0.6);
  const sklo = mat(0x0d1622, 0.08, 0.6);
  const kolo = (x, z, r = 0.6, s = 0.42) => {
    const t = dil(g, valec(r, r, s, 36), guma, x, r, z, 0, 0, Math.PI / 2);
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2;
      const d = dil(g, kvadr(s * 1.01, 0.05, 0.09), guma, x, r + Math.cos(a) * r, z + Math.sin(a) * r, a);
      d.castShadow = false;
    }
    dil(g, valec(r * 0.52, r * 0.52, s * 1.04, 28), zelT, x, r, z, 0, 0, Math.PI / 2);
    dil(g, valec(r * 0.16, r * 0.2, s * 1.2, 16), kov, x, r, z, 0, 0, Math.PI / 2);
    return t;
  };
  // tahač 8×8
  for (const z of [5.6, 4.15, 1.75, 0.35]) for (const x of [-1.02, 1.02]) kolo(x, z);
  dil(g, kvadr(0.95, 0.34, 7.2), zelT, 0, 1.12, 3.0);
  dil(g, profil([[4.1, 1.25], [6.55, 1.25], [6.75, 1.75], [6.5, 2.85], [6.1, 3.0], [4.35, 3.0], [4.1, 2.8]], 2.42, 0.06), zel);
  for (const x of [-0.56, 0.56]) dil(g, kvadr(0.98, 0.72, 0.03), sklo, x, 2.36, 6.655, -0.225);
  for (const x of [-1.225, 1.225]) {
    dil(g, kvadr(0.02, 0.62, 0.8), sklo, x, 2.4, 5.72);
    dil(g, kvadr(0.03, 1.5, 0.02), zelT, x, 2.1, 5.2);
    dil(g, kvadr(0.08, 0.42, 0.24), zelT, x * 1.17, 2.35, 6.45);
    dil(g, kvadr(0.5, 0.12, 2.9), zelT, x * 0.86, 1.32, 4.85);
    dil(g, kvadr(0.5, 0.1, 2.7), zelT, x * 0.86, 1.3, 1.05);
  }
  dil(g, kvadr(2.35, 0.36, 0.2), zelT, 0, 1.12, 6.82);
  for (const x of [-0.85, 0.85]) dil(g, valec(0.12, 0.12, 0.06, 24), mat(0xfff0cf, 0.3, 0, { emissive: 0xffd9a0, emissiveIntensity: 2.2 }), x, 1.55, 6.78, Math.PI / 2);
  dil(g, kvadr(2.2, 1.15, 0.9), zel, 0, 1.95, 3.45);
  for (let i = 0; i < 7; i++) dil(g, kvadr(1.7, 0.05, 0.03), zelT, 0, 1.6 + i * 0.12, 3.91);
  dil(g, valec(0.09, 0.09, 1.5, 16), kov, 1.0, 2.7, 3.05);
  // návěs
  dil(g, kvadr(1.5, 0.38, 9.0), zelT, 0, 1.55, -2.6);
  for (const x of [-0.95, 0.95]) dil(g, kvadr(0.4, 0.08, 8.6), zel, x, 1.76, -2.6);
  for (const z of [-5.1, -6.35]) for (const x of [-1.05, 1.05]) kolo(x, z);
  // opěrné nohy
  for (const [x, z] of [[-1.9, -0.7], [1.9, -0.7], [-1.9, -3.9], [1.9, -3.9]]) {
    dil(g, kvadr(1.5, 0.18, 0.22), zelT, x * 0.62, 1.42, z);
    dil(g, valec(0.09, 0.09, 1.25, 16), kov, x, 0.78, z);
    dil(g, valec(0.32, 0.36, 0.1, 24), zelT, x, 0.08, z);
  }
  // agregát a skříně elektroniky
  dil(g, kvadr(1.9, 1.05, 1.35), zel, 0, 2.3, 0.75);
  for (let i = 0; i < 6; i++) dil(g, kvadr(0.03, 0.06, 1.0), zelT, 0.965, 2.0 + i * 0.13, 0.75);
  // točna a zvednuté kontejnery
  dil(g, valec(1.0, 1.08, 0.3, 40), zelT, 0, 1.92, -3.3);
  const rameno = new THREE.Group();
  rameno.position.set(0, 2.05, -4.9);
  rameno.rotation.x = -0.66;
  for (const x of [-0.95, 0.95]) dil(rameno, kvadr(0.16, 0.3, 5.2), zelT, x, 0.05, 2.5);
  for (const z of [0.3, 1.9, 3.5, 4.9]) dil(rameno, kvadr(2.1, 0.16, 0.16), zelT, 0, 0.05, z);
  for (const [x, y] of [[-0.56, 0.72], [0.56, 0.72], [-0.56, 1.82], [0.56, 1.82]]) {
    dil(rameno, kvadr(1.04, 1.02, 5.9), pis, x, y, 2.75);
    for (const z of [-0.12, 1.0, 2.2, 3.4, 4.6, 5.62]) dil(rameno, kvadr(1.09, 1.07, 0.1), zel, x, y, z);
    dil(rameno, kvadr(0.9, 0.88, 0.05), mat(0xb9b28f, 0.9), x, y, 5.72);
    dil(rameno, valec(0.3, 0.3, 0.02, 32), mat(0xa59d78, 0.9), x, y, 5.75, Math.PI / 2);
  }
  g.add(rameno);
  for (const x of [-0.7, 0.7]) {
    dil(g, valec(0.11, 0.11, 1.5, 18), zelT, x, 2.65, -2.75, 0.25);
    dil(g, valec(0.07, 0.07, 2.0, 18), mat(0xc4cad0, 0.2, 0.9), x, 3.25, -2.58, 0.25);
  }
  g.scale.setScalar(0.34);
  const o = new THREE.Group();
  g.position.z = 0.15;
  o.add(g);
  o.userData = { vyska: 0, letici: false, delka: 13 };
  return o;
}

export function pocetTrojuhelniku(o) {
  let n = 0;
  o.traverse((m) => { if (m.isMesh) n += (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3; });
  return Math.round(n);
}
