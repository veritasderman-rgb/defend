// Odkaz na sbírku se skládá výhradně z config/sbirka.json.

import konfigurace from '../../config/sbirka.json';
import type { Jazyk } from '../i18n/prekladac';

export interface PolozkaSbirky {
  enabled: boolean;
  nazev: string;
  url: string;
}

export interface KonfiguraceSbirky {
  znaceniBrifink: string;
  znaceniZaver: string;
  jazyky: Record<string, PolozkaSbirky | undefined>;
}

export type MistoSbirky = 'brifink' | 'zaver';

export interface StavSbirky {
  aktivni: boolean;
  /** jméno partnera, jen když je sbírka zapnutá */
  nazev: string;
  /** hotový odkaz včetně značení, jen když je sbírka zapnutá */
  odkaz: string;
}

const VYPNUTO: StavSbirky = { aktivni: false, nazev: '', odkaz: '' };

export function sestavOdkaz(
  cfg: KonfiguraceSbirky,
  jazyk: Jazyk | string,
  misto: MistoSbirky,
): StavSbirky {
  const polozka = cfg.jazyky[jazyk] ?? cfg.jazyky['default'];
  if (!polozka || polozka.enabled !== true || typeof polozka.url !== 'string') return VYPNUTO;
  let u: URL;
  try {
    u = new URL(polozka.url);
  } catch {
    return VYPNUTO;
  }
  if (u.protocol !== 'https:') return VYPNUTO;
  const znaceni = misto === 'brifink' ? cfg.znaceniBrifink : cfg.znaceniZaver;
  for (const [k, v] of new URLSearchParams(znaceni)) u.searchParams.set(k, v);
  return { aktivni: true, nazev: String(polozka.nazev), odkaz: u.href };
}

export function sbirka(jazyk: Jazyk | string, misto: MistoSbirky): StavSbirky {
  return sestavOdkaz(konfigurace as unknown as KonfiguraceSbirky, jazyk, misto);
}
