// Odkaz na sbírku: velké tlačítko v kartě pomoci a v závěru, drobný odkaz ráno a v patičce.
// Dokud je sbírka v konfiguraci vypnutá, nezobrazí se nic.

import { jazykAktualni, t } from '../../i18n';
import { el } from '../dom';
import { udalost } from '../mereni';
import { sbirka, type MistoSbirky } from '../sbirka';

function odkaz(misto: MistoSbirky, href: string, text: string, cls: string[]): HTMLElement {
  return el('a', {
    cls,
    text,
    attrs: { href, target: '_blank', rel: 'noopener noreferrer' },
    on: { click: () => udalost('klik_sbirka', { misto }) },
  });
}

export function blokSbirky(misto: MistoSbirky): HTMLElement {
  const s = sbirka(jazykAktualni(), misto);
  const blok = el('div', { cls: 'sbirka-blok' });
  if (!s.aktivni) return blok;
  blok.append(
    el('p', { cls: 'partner', text: t('sbirka.partner', { nazev: s.nazev }) }),
    odkaz(misto, s.odkaz, t('sbirka.prispet'), ['tl', 'tl-hlavni', 'tl-velke']),
    el('p', { cls: 'sbirka-kam', text: t('sbirka.kam', { host: s.host }) }),
  );
  return blok;
}

/** Nenápadný textový odkaz, nebo null, když je sbírka vypnutá. */
export function odkazSbirky(misto: MistoSbirky): HTMLElement | null {
  const s = sbirka(jazykAktualni(), misto);
  if (!s.aktivni) return null;
  return odkaz(misto, s.odkaz, t('sbirka.odkaz', { nazev: s.nazev }), ['odkaz-tl', 'odkaz-sbirka']);
}
