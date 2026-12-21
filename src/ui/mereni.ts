// Měření událostí. Výchozí implementace je prázdná, napojení na analytiku je konfigurace nasazení.

export type NazevUdalosti = 'start' | 'noc_dokoncena' | 'konec' | 'klik_sbirka' | 'sdileni';

export type DataUdalosti = Record<string, string | number | boolean>;

/** Obsluha události. Dokud ji nikdo nenastaví, nedělá nic a nic se neposílá. */
let obsluha: ((nazev: NazevUdalosti, data?: DataUdalosti) => void) | null = null;

export function nastavMereni(
  f: ((nazev: NazevUdalosti, data?: DataUdalosti) => void) | null,
): void {
  obsluha = f;
}

export function udalost(nazev: NazevUdalosti, data?: DataUdalosti): void {
  try {
    obsluha?.(nazev, data);
  } catch {
    /* měření nesmí rozbít hru */
  }
}
