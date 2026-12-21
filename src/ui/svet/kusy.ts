// Instancovaný model: jeden stroj vykreslený mnohokrát najednou.

import {
  type BufferGeometry,
  Color,
  Euler,
  InstancedMesh,
  Matrix4,
  MeshLambertMaterial,
  Quaternion,
  Vector3,
  type Material,
} from 'three';
import { postav, type DruhModelu } from './modely';

const m = new Matrix4();
const q = new Quaternion();
const e = new Euler(0, 0, 0, 'YXZ');
const p = new Vector3();
const s = new Vector3();
const c = new Color();

export class Kusy {
  readonly sit: InstancedMesh;
  private n = 0;

  constructor(
    druh: DruhModelu,
    meritko: number,
    private readonly max: number,
    material: Material = new MeshLambertMaterial({ vertexColors: true, emissive: 0x20262e }),
  ) {
    this.sit = new InstancedMesh(postav(druh, false).naGeometrii(meritko), material, max);
    this.sit.frustumCulled = false;
    this.sit.setColorAt(0, c.setHex(0xffffff));
    this.sit.count = 0;
  }

  /** Vymění hrubý model za detailní. */
  vymen(geometrie: BufferGeometry, material: Material[]): void {
    this.sit.geometry = geometrie;
    this.sit.material = material;
  }

  zacni(): void {
    this.n = 0;
  }

  /** `kurz` je otočení kolem svislé osy, `sklon` zvednutí přídě, `naklon` náklon na bok. */
  dej(
    x: number,
    y: number,
    z: number,
    kurz: number,
    sklon = 0,
    naklon = 0,
    velikost = 1,
    barva = 0xffffff,
  ): void {
    if (this.n >= this.max) return;
    e.set(-sklon, kurz, naklon);
    m.compose(p.set(x, y, z), q.setFromEuler(e), s.setScalar(velikost));
    this.sit.setMatrixAt(this.n, m);
    this.sit.setColorAt(this.n, c.setHex(barva));
    this.n += 1;
  }

  skonci(): void {
    this.sit.count = this.n;
    this.sit.visible = this.n > 0;
    this.sit.instanceMatrix.needsUpdate = true;
    if (this.sit.instanceColor) this.sit.instanceColor.needsUpdate = true;
  }
}
