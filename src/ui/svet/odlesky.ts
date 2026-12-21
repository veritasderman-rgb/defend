import { CanvasTexture, EquirectangularReflectionMapping, SRGBColorSpace } from 'three';

/** Noční obloha se září města na obzoru. Slouží jen na odlesky. */
export function odlesky(): CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const g = c.getContext('2d') as CanvasRenderingContext2D;
  const z = g.createLinearGradient(0, 0, 0, 256);
  z.addColorStop(0, '#1a2c4e');
  z.addColorStop(0.42, '#4a6494');
  z.addColorStop(0.5, '#c08d68');
  z.addColorStop(0.53, '#1a2230');
  z.addColorStop(1, '#0c121c');
  g.fillStyle = z;
  g.fillRect(0, 0, 512, 256);
  for (const [x, sila] of [
    [120, 0.9],
    [350, 0.6],
  ] as const) {
    const q = g.createRadialGradient(x, 122, 0, x, 122, 90);
    q.addColorStop(0, `rgba(255,196,130,${sila})`);
    q.addColorStop(1, 'rgba(255,170,90,0)');
    g.fillStyle = q;
    g.fillRect(0, 60, 512, 80);
  }
  const t = new CanvasTexture(c);
  t.mapping = EquirectangularReflectionMapping;
  t.colorSpace = SRGBColorSpace;
  return t;
}
