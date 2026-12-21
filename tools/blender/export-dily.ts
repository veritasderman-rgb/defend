// Krok 1: vypíše díly strojů z src/ui/svet/modely.ts pro Blender (tools/blender/detaily.py).
import { writeFileSync } from 'node:fs';
import { DRUHY_MODELU, postav } from '../../src/ui/svet/modely';

const out: Record<string, unknown> = {};
for (const d of DRUHY_MODELU) {
  const s = postav(d, true);
  out[d] = {
    vrtule: s.vrtule,
    dily: s.dily.map((x) => {
      const p = x.geo.getAttribute('position');
      const i = x.geo.index;
      return {
        barva: x.barva,
        drsnost: x.drsnost,
        kov: x.kov,
        svit: x.svit,
        body: Array.from(p.array as Float32Array, (v) => Math.round(v * 1e5) / 1e5),
        trojuhelniky: i ? Array.from(i.array) : Array.from({ length: p.count }, (_, k) => k),
      };
    }),
  };
}
writeFileSync(process.argv[2] as string, JSON.stringify(out));
