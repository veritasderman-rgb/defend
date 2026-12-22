// Klávesové zkratky obrazovky noci. Čisté mapování bez DOM, aby šlo otestovat.

export type AkceKlavesy =
  | { typ: 'mesto'; koridor: number }
  | { typ: 'pauza' | 'kulomet' | 'stihacky' | 'rychlost' | 'auto' | 'patriot' };

export interface Stisk {
  code: string;
  key: string;
  ctrlKey: boolean;
  altKey: boolean;
  metaKey: boolean;
  repeat: boolean;
}

export interface KontextStisku {
  /** je otevřené okno nebo úvodní vysvětlení */
  dialog: boolean;
  /** kde je fokus: ve formulářovém poli, na tlačítku (či odkazu), nebo jinde */
  fokus: 'pole' | 'tlacitko' | 'jinde';
}

const PISMENA: Record<string, 'kulomet' | 'stihacky' | 'rychlost' | 'auto' | 'patriot'> = {
  k: 'kulomet',
  s: 'stihacky',
  r: 'rychlost',
  a: 'auto',
  p: 'patriot',
};

export function akceKlavesy(s: Stisk, k: KontextStisku): AkceKlavesy | null {
  if (k.dialog || k.fokus === 'pole') return null;
  if (s.repeat || s.ctrlKey || s.altKey || s.metaKey) return null;
  // mezerník na tlačítku patří tlačítku
  if (s.code === 'Space') return k.fokus === 'tlacitko' ? null : { typ: 'pauza' };
  // číslice podle polohy klávesy, na francouzské klávesnici jsou bez Shiftu jiné znaky
  const cislo = /^(?:Digit|Numpad)([1-6])$/.exec(s.code);
  if (cislo) return { typ: 'mesto', koridor: Number(cislo[1]) - 1 };
  // latinka podle napsaného písmene, azbuka a jiná písma podle polohy klávesy
  const pismeno = /^[a-z]$/i.test(s.key)
    ? s.key.toLowerCase()
    : (/^Key([A-Z])$/.exec(s.code)?.[1]?.toLowerCase() ?? '');
  const typ = PISMENA[pismeno];
  return typ ? { typ } : null;
}
