// Generátor mulberry32. Stav je jedno 32bitové číslo uložené ve GameState.rng.

/** Vrátí číslo v intervalu [0, 1) a posune stav generátoru. */
export function nahodne(s: { rng: number }): number {
  s.rng = (s.rng + 0x6d2b79f5) >>> 0;
  let t = s.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/** Celé číslo 0 až n − 1. */
export function nahodneCele(s: { rng: number }, n: number): number {
  return Math.floor(nahodne(s) * n);
}

/** Fisher–Yates, míchá pole na místě. */
export function michej<T>(s: { rng: number }, pole: T[]): void {
  for (let i = pole.length - 1; i > 0; i--) {
    const j = nahodneCele(s, i + 1);
    const tmp = pole[i] as T;
    pole[i] = pole[j] as T;
    pole[j] = tmp;
  }
}
