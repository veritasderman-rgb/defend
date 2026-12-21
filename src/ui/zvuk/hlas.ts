// Mluvené pokyny. Mluví jen hlas nainstalovaný v zařízení (localService), nic se neposílá na cizí server.
// Když zařízení pro jazyk hlas nemá, pokyn zůstane jen napsaný.

import { jazykAktualni } from '../../i18n';
import { zvuk } from './zvuk';

let posledniText = '';
let posledniCas = 0;

function najdiHlas(): SpeechSynthesisVoice | null {
  if (typeof window.speechSynthesis === 'undefined') return null;
  const j = jazykAktualni();
  const hlasy = window.speechSynthesis
    .getVoices()
    .filter((h) => h.localService && h.lang.toLowerCase().startsWith(j));
  return hlasy.find((h) => h.default) ?? hlasy[0] ?? null;
}

/** Řekne pokyn. Naléhavý přeruší ten, který právě zní. */
export function rekni(text: string, nalehave = false): void {
  if (!zvuk.zapnuto || !text) return;
  const ted = performance.now();
  if (text === posledniText && ted - posledniCas < 9000) return;
  const h = najdiHlas();
  if (!h) return;
  const s = window.speechSynthesis;
  if (s.speaking) {
    if (!nalehave) return;
    s.cancel();
  }
  posledniText = text;
  posledniCas = ted;
  const u = new SpeechSynthesisUtterance(text);
  u.voice = h;
  u.lang = h.lang;
  u.rate = nalehave ? 1.2 : 1.05;
  u.volume = 0.95;
  s.speak(u);
}

export function mlc(): void {
  if (typeof window.speechSynthesis !== 'undefined') window.speechSynthesis.cancel();
}
