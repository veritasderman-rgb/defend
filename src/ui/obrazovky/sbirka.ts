// Tlačítko Přispět a text pod ním: stejná pravidla na kartě v brífinku i na závěrečné obrazovce.

import { jazykAktualni, t } from '../../i18n';
import { el } from '../dom';
import { udalost } from '../mereni';
import { sbirka, type MistoSbirky } from '../sbirka';

export function blokSbirky(misto: MistoSbirky): HTMLElement {
  const s = sbirka(jazykAktualni(), misto);
  const blok = el('div', { cls: 'sbirka-blok' });
  if (s.aktivni) {
    if (s.nazev)
      blok.appendChild(el('p', { cls: 'partner', text: t('sbirka.partner', { nazev: s.nazev }) }));
    blok.appendChild(
      el('a', {
        cls: ['tl', 'tl-hlavni', 'tl-velke'],
        text: t('sbirka.prispet'),
        attrs: { href: s.odkaz, target: '_blank', rel: 'noopener noreferrer' },
        on: { click: () => udalost('klik_sbirka', { misto }) },
      }),
    );
  } else {
    blok.appendChild(
      el('button', {
        cls: ['tl', 'tl-hlavni', 'tl-velke'],
        text: t('sbirka.prispet'),
        attrs: { type: 'button', disabled: '', 'aria-disabled': 'true' },
      }),
    );
    blok.appendChild(el('p', { cls: 'vypnuto', text: t('sbirka.vypnutoText') }));
  }
  return blok;
}
