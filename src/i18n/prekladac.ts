// Čistá logika překladů bez prohlížeče: výběr jazyka, dosazení proměnných, množná čísla.

export const JAZYKY = ['cs', 'uk', 'en', 'fr', 'de', 'it'] as const;
export type Jazyk = (typeof JAZYKY)[number];

/** Zploštělý slovník: klíč s tečkami → text. */
export type Slovnik = Record<string, string>;

export type Promenne = Record<string, string | number>;

export const MNOZNE_PRIPONY = ['zero', 'one', 'two', 'few', 'many', 'other'] as const;

/** Které přípony množných tvarů jazyk potřebuje (čeština: one/few/other; ukrajinština: one/few/many/other). */
export const POTREBNE_PRIPONY: Record<Jazyk, readonly string[]> = {
  cs: ['one', 'few', 'other'],
  uk: ['one', 'few', 'many', 'other'],
  en: ['one', 'other'],
  fr: ['one', 'other'],
  de: ['one', 'other'],
  it: ['one', 'other'],
};

export function jeJazyk(x: unknown): x is Jazyk {
  return typeof x === 'string' && (JAZYKY as readonly string[]).includes(x);
}

/** Rozdělí klíč na základ a příponu množného čísla (nebo null). */
export function rozdelKlic(klic: string): { zaklad: string; pripona: string | null } {
  const m = /^(.*)_(zero|one|two|few|many|other)$/.exec(klic);
  return m ? { zaklad: m[1] as string, pripona: m[2] as string } : { zaklad: klic, pripona: null };
}

/** Zploštění vnořeného JSONu; klíče začínající podtržítkem (poznámky) se přeskočí. */
export function zplosti(obj: unknown, predpona = '', out: Slovnik = {}): Slovnik {
  if (obj === null || typeof obj !== 'object') return out;
  for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
    if (k.startsWith('_')) continue;
    if (typeof v === 'string') out[predpona + k] = v;
    else if (v && typeof v === 'object') zplosti(v, `${predpona}${k}.`, out);
  }
  return out;
}

/**
 * Výběr jazyka: parametr ?lang= → uložená volba → navigator.languages → angličtina.
 * Cokoli mimo seznam šesti jazyků se ignoruje.
 */
export function vyberJazyk(
  parametr: string | null | undefined,
  ulozeny: string | null | undefined,
  prohlizec: readonly string[] | undefined,
): Jazyk {
  if (jeJazyk(parametr)) return parametr;
  if (jeJazyk(ulozeny)) return ulozeny;
  for (const j of prohlizec ?? []) {
    const zaklad = String(j).toLowerCase().split('-')[0];
    if (jeJazyk(zaklad)) return zaklad;
  }
  return 'en';
}

/** Locale pro Intl. */
export function locale(j: Jazyk): string {
  return { cs: 'cs-CZ', uk: 'uk-UA', en: 'en-US', fr: 'fr-FR', de: 'de-DE', it: 'it-IT' }[j];
}

export interface Prekladac {
  jazyk: Jazyk;
  t(klic: string, promenne?: Promenne): string;
  cislo(n: number, maxDesetin?: number): string;
  dolary(n: number): string;
  cas(hodiny: number, minuty: number): string;
  seznam(polozky: string[]): string;
}

/**
 * Vytvoří překladač. `slovniky` jsou v pořadí priority: zvolený jazyk, pak náhradní (angličtina, čeština).
 * Má-li hodnota proměnné `n` typ číslo a existuje tvar klíč_<kategorie>, použije se podle Intl.PluralRules.
 * Čísla v proměnných se formátují přes Intl.NumberFormat.
 */
export function vytvorPrekladac(jazyk: Jazyk, slovniky: Slovnik[]): Prekladac {
  const loc = locale(jazyk);
  const pravidla = new Intl.PluralRules(loc);
  const formatCisla = new Intl.NumberFormat(loc, { maximumFractionDigits: 0 });
  const formatDolaru = new Intl.NumberFormat(loc, {
    style: 'currency',
    currency: 'USD',
    currencyDisplay: 'narrowSymbol',
    maximumFractionDigits: 0,
  });
  const formatCasu = new Intl.DateTimeFormat(loc, {
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    timeZone: 'UTC',
  });
  const formatSeznamu = new Intl.ListFormat(loc, { style: 'long', type: 'conjunction' });

  const najdi = (klic: string): string | undefined => {
    for (const s of slovniky) {
      const v = s[klic];
      if (v !== undefined) return v;
    }
    return undefined;
  };

  const t = (klic: string, promenne: Promenne = {}): string => {
    let text: string | undefined;
    const n = promenne.n;
    if (typeof n === 'number') {
      const kat = pravidla.select(n);
      text = najdi(`${klic}_${kat}`) ?? najdi(`${klic}_other`);
    }
    text ??= najdi(klic);
    if (text === undefined) return klic;
    return text.replace(/\{([A-Za-z0-9_]+)\}/g, (cele, nazev: string) => {
      const v = promenne[nazev];
      if (v === undefined) return cele;
      return typeof v === 'number' ? formatCisla.format(v) : String(v);
    });
  };

  return {
    jazyk,
    t,
    cislo: (n, maxDesetin = 0) =>
      maxDesetin === 0
        ? formatCisla.format(n)
        : new Intl.NumberFormat(loc, { maximumFractionDigits: maxDesetin }).format(n),
    dolary: (n) => formatDolaru.format(n),
    cas: (h, m) => formatCasu.format(new Date(Date.UTC(2026, 0, 1, h, m))),
    seznam: (p) => formatSeznamu.format(p),
  };
}
