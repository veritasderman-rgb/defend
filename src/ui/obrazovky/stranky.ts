// Stránky z patičky: „Kde hra zjednodušuje“ a „Odkud čísla jsou“.

import { t } from '../../i18n';
import { el, tlacitko } from '../dom';
import type { Ridic } from '../ridic';

export type DruhStranky = 'zjednoduseni' | 'zdroje';

/** Adresa se zobrazuje jako prostý text, ne jako odkaz. */
export const ADRESA_ZDROJU = 'https://github.com/veritasderman-rgb/defend/blob/main/docs/ZDROJE.md';

export function stranka(_r: Ridic, druh: DruhStranky, zavrit: () => void): HTMLElement {
  const telo = el('div', { cls: 'stranka-telo' });
  if (druh === 'zjednoduseni') {
    telo.append(
      el('h2', { text: t('zjednoduseni.nadpis') }),
      el('p', { text: t('zjednoduseni.rozpocet') }),
      el('p', { text: t('zjednoduseni.oslabeni') }),
      el('p', { text: t('zjednoduseni.poradi') }),
      el('p', { text: t('zjednoduseni.obeti') }),
      el('p', { text: t('zjednoduseni.hlaseni') }),
      el('p', { text: t('zjednoduseni.mereni') }),
    );
  } else {
    telo.append(
      el('h2', { text: t('zjednoduseni.cisla') }),
      el('p', { text: t('zdroje.text') }),
      el('p', { cls: 'adresa', text: ADRESA_ZDROJU }),
    );
  }
  const okno = el(
    'div',
    {
      cls: 'stranka',
      attrs: { role: 'dialog', 'aria-modal': 'true' },
      on: {
        keydown: (e) => {
          if ((e as KeyboardEvent).key === 'Escape') zavrit();
        },
      },
    },
    tlacitko(t('obecne.zavrit'), zavrit, 'tl-druhotne stranka-zavrit'),
    telo,
  );
  return okno;
}
