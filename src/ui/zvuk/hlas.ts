// Hlášky velitele: nahraný hlas rodilého mluvčího v jazyce hry (nahravky/<jazyk>/h-*.mp3).
// Naléhavá hláška přeruší méně důležitou, drobná hlášení se za sebe nestaví.

import { jazykAktualni } from '../../i18n';
import { maNahravku } from './nahravky';
import { zvuk } from './zvuk';

/** 0 = potvrzení a hlášení, 1 = rozkaz, 2 = poplach. Vyšší přeruší nižší. */
export type Naleh = 0 | 1 | 2;

let bezi: { konec: number; naleh: Naleh; stop: () => void } | null = null;
let fronta: { nazvy: string[]; naleh: Naleh } | null = null;
/** jak dlouho v ms má smysl čekat na nestaženou hlášku */
const CEKANI = 5000;

let hlidac = 0;
let pokus = 0;
const naposled = new Map<string, number>();

function dalsi(): void {
  bezi = null;
  const f = fronta;
  fronta = null;
  if (f) pust(f.nazvy, f.naleh);
}

function pust(nazvy: string[], naleh: Naleh, podruhe = false): void {
  window.clearTimeout(hlidac);
  const moje = ++pokus;
  const ted = performance.now();
  const p = zvuk.mluv(nazvy);
  if (p) {
    bezi = { konec: ted + p.delka * 1000, naleh, stop: p.stop };
    hlidac = window.setTimeout(dalsi, p.delka * 1000 + 60);
    return;
  }
  if (podruhe) {
    dalsi();
    return;
  }
  // první hlášky zazní, jakmile se stáhnou; opožděné už by mátly
  bezi = { konec: ted + CEKANI, naleh, stop: () => pokus++ };
  void zvuk.pripravHlasky(nazvy).then((ano) => {
    if (moje !== pokus) return;
    if (ano && performance.now() - ted < CEKANI) pust(nazvy, naleh, true);
    else dalsi();
  });
}

/**
 * Hláška velitele. `mesto` před ni přidá jméno města. Stejná hláška nezazní dřív než za `odstup` ms.
 */
export function povel(
  hlaska: string | null,
  naleh: Naleh,
  { mesto, odstup = 6000 }: { mesto?: number | null; odstup?: number } = {},
): void {
  const j = jazykAktualni();
  const nazvy = [
    ...(mesto === null || mesto === undefined ? [] : [`${j}/h-mesto${mesto}`]),
    ...(hlaska ? [`${j}/h-${hlaska}`] : []),
  ].filter(maNahravku);
  if (nazvy.length === 0) return;
  const klic = nazvy.join('+');
  const ted = performance.now();
  if (ted - (naposled.get(klic) ?? -Infinity) < odstup) return;
  if (bezi && ted < bezi.konec) {
    if (naleh > bezi.naleh) {
      bezi.stop();
      fronta = null;
    } else {
      // čeká nejvýš jedna hláška, drobná hlášení se zahazují
      if (naleh > 0 && !fronta) {
        fronta = { nazvy, naleh };
        naposled.set(klic, ted);
      }
      return;
    }
  }
  naposled.set(klic, ted);
  pust(nazvy, naleh);
}

let kolik = 0;
/** Střídá podobné hlášky, ať se neopakuje pořád ta samá. */
export function jednaZ(...h: string[]): string {
  return h[kolik++ % h.length] as string;
}

/** Umlčí velitele, třeba při přechodu na jinou obrazovku. */
export function mlc(): void {
  bezi?.stop();
  bezi = null;
  fronta = null;
  window.clearTimeout(hlidac);
  pokus++;
}
