// Měření událostí přes Vercel Web Analytics: skript běží z téže domény, bez cookies.
// Posílá se jen název události a pár pevných hodnot, nikdy nic, co by hráče poznalo.

import { jazykAktualni } from '../i18n';

export type NazevUdalosti = 'start' | 'noc_dokoncena' | 'konec' | 'klik_sbirka' | 'sdileni';

export type DataUdalosti = Record<string, string | number | boolean>;

type Fronta = Window & { va?: (...a: unknown[]) => void; vaq?: unknown[][] };

/** Fronta, kterou si skript po načtení převezme. Když se nenačte, nic se neposílá. */
export function zapniMereni(): void {
  const w = window as Fronta;
  w.va ??= (...a) => {
    (w.vaq ??= []).push(a);
  };
}

export function udalost(nazev: NazevUdalosti, data: DataUdalosti = {}): void {
  try {
    const w = window as Fronta;
    w.va?.('event', { name: nazev, data: { ...data, jazyk: jazykAktualni() } });
  } catch {
    /* měření nesmí rozbít hru */
  }
}
