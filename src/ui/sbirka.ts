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

/**
 * Povolené hosty sbírky (přesná shoda, bez zástupných znaků). Seznam platí za běhu,
 * při sestavení (tools/over-dist.ts) i v testu. Při získání souhlasu partnera sem přidej
 * jeho přesný host malými písmeny, u domény s diakritikou v podobě punycode (například 'www.priklad.org') a ve stejném pull requestu zapni enabled
 * v config/sbirka.json. Prázdný seznam znamená, že žádný odkaz se nezobrazí.
 */
export const POVOLENE_HOSTY: readonly string[] = Object.freeze([]);

/** Ověří adresu sbírky: jen https, povolený host, bez přihlašovacích údajů a bez portu. */
export function overAdresuSbirky(
  adresa: unknown,
  povolene: readonly string[] = POVOLENE_HOSTY,
): URL | null {
  if (typeof adresa !== 'string' || adresa.length > 2000) return null;
  let u: URL;
  try {
    u = new URL(adresa);
  } catch {
    return null;
  }
  if (u.protocol !== 'https:') return null;
  if (u.username !== '' || u.password !== '' || u.port !== '') return null;
  if (!povolene.includes(u.hostname)) return null;
  return u;
}

export function sestavOdkaz(
  cfg: KonfiguraceSbirky,
  jazyk: Jazyk | string,
  misto: MistoSbirky,
  povolene: readonly string[] = POVOLENE_HOSTY,
): StavSbirky {
  const vlastni = Object.prototype.hasOwnProperty.call(cfg.jazyky, jazyk)
    ? cfg.jazyky[jazyk]
    : undefined;
  const polozka = vlastni ?? cfg.jazyky['default'];
  if (!polozka || polozka.enabled !== true) return VYPNUTO;
  const u = overAdresuSbirky(polozka.url, povolene);
  if (!u) return VYPNUTO;
  const znaceni = misto === 'brifink' ? cfg.znaceniBrifink : cfg.znaceniZaver;
  for (const [k, v] of new URLSearchParams(znaceni)) u.searchParams.set(k, v);
  return { aktivni: true, nazev: String(polozka.nazev), odkaz: u.href };
}

export function sbirka(jazyk: Jazyk | string, misto: MistoSbirky): StavSbirky {
  return sestavOdkaz(konfigurace as unknown as KonfiguraceSbirky, jazyk, misto);
}
