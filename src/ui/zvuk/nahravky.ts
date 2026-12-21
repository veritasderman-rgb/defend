// Nahrávky z vlastní domény: hlášky velitele, hudba a pár velkých zvuků.
// Stahují se až po prvním dotyku. Když se některá nenačte, hra jede dál bez ní.

const ADRESY = import.meta.glob<string>('./nahravky/**/*.mp3', {
  query: '?url',
  import: 'default',
  eager: true,
});

const pamet = new Map<string, Promise<AudioBuffer | null>>();
const hotove = new Map<string, AudioBuffer>();

export function maNahravku(nazev: string): boolean {
  return `./nahravky/${nazev}.mp3` in ADRESY;
}

export function hotova(nazev: string): AudioBuffer | null {
  return hotove.get(nazev) ?? null;
}

async function data(adresa: string): Promise<ArrayBuffer> {
  // jednosouborová zkušební verze má nahrávky vložené přímo v textu
  if (adresa.startsWith('data:')) {
    const b = atob(adresa.slice(adresa.indexOf(',') + 1));
    return Uint8Array.from(b, (z) => z.charCodeAt(0)).buffer;
  }
  const r = await fetch(adresa);
  if (!r.ok) throw new Error(String(r.status));
  return r.arrayBuffer();
}

export function nactiNahravku(c: BaseAudioContext, nazev: string): Promise<AudioBuffer | null> {
  const mam = pamet.get(nazev);
  if (mam) return mam;
  const adresa = ADRESY[`./nahravky/${nazev}.mp3`];
  const slib = adresa
    ? data(adresa)
        .then((d) => c.decodeAudioData(d))
        .then((b) => {
          hotove.set(nazev, b);
          return b;
        })
        .catch(() => {
          pamet.delete(nazev);
          return null;
        })
    : Promise.resolve(null);
  pamet.set(nazev, slib);
  return slib;
}

/** Stáhne postupně všechny s daným začátkem: „cs/“ jsou české hlášky, „z-“ velké zvuky. */
export async function nactiVse(c: BaseAudioContext, zacatek: string): Promise<void> {
  for (const k of Object.keys(ADRESY)) {
    const nazev = k.slice('./nahravky/'.length, -'.mp3'.length);
    if (nazev.startsWith(zacatek)) await nactiNahravku(c, nazev);
  }
}
