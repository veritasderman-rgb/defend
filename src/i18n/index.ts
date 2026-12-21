// Líné načítání jazykových souborů a sdílený překladač pro rozhraní.

import {
  JAZYKY,
  jeJazyk,
  vyberJazyk,
  vytvorPrekladac,
  zplosti,
  type Jazyk,
  type Prekladac,
  type Promenne,
  type Slovnik,
} from './prekladac';

export { JAZYKY, jeJazyk };
export type { Jazyk, Prekladac, Promenne };

const KLIC_ULOZENI = 'defend-ukraine.jazyk';

const nacitace = import.meta.glob('../../texty/*.json', { import: 'default' }) as Record<
  string,
  () => Promise<unknown>
>;
const slovniky = new Map<Jazyk, Slovnik>();

async function nacti(j: Jazyk): Promise<Slovnik> {
  const hotovo = slovniky.get(j);
  if (hotovo) return hotovo;
  const nacitac = nacitace[`../../texty/${j}.json`];
  if (!nacitac) throw new Error(`Chybí jazykový soubor ${j}`);
  const s = zplosti(await nacitac());
  slovniky.set(j, s);
  return s;
}

let aktualni: Prekladac | null = null;

function ulozenyJazyk(): string | null {
  try {
    return localStorage.getItem(KLIC_ULOZENI);
  } catch {
    return null;
  }
}

/** Jazyk podle adresy, uložené volby a prohlížeče. */
export function urciJazyk(): Jazyk {
  let parametr: string | null = null;
  try {
    parametr = new URLSearchParams(location.search).get('lang');
  } catch {
    parametr = null;
  }
  return vyberJazyk(parametr, ulozenyJazyk(), navigator.languages);
}

/** Načte jazyk (a jen ten; angličtina a čeština jako záloha až když chybí klíč) a nastaví ho. */
export async function nastavJazyk(j: Jazyk, ulozit = false): Promise<void> {
  const hlavni = await nacti(j);
  // Test hlídá úplnost souborů, záloha (en, cs) se použije jen když už je náhodou načtená.
  const zalohy = (['en', 'cs'] as const)
    .filter((z) => z !== j)
    .map((z) => slovniky.get(z))
    .filter((x): x is Slovnik => x !== undefined);
  aktualni = vytvorPrekladac(j, [hlavni, ...zalohy]);
  document.documentElement.lang = j;
  if (ulozit) {
    try {
      localStorage.setItem(KLIC_ULOZENI, j);
    } catch {
      /* uložení je jen pohodlí */
    }
  }
}

export function preklad(): Prekladac {
  if (!aktualni) throw new Error('Jazyk ještě není načtený');
  return aktualni;
}

export function t(klic: string, promenne?: Promenne): string {
  return preklad().t(klic, promenne);
}

export function jazykAktualni(): Jazyk {
  return preklad().jazyk;
}

export { vyberJazyk };
