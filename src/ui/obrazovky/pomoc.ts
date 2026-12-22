// Žádost o zahraniční pomoc: výběr balíčku, potvrzení a karta sbírky.

import { t } from '../../i18n';
import { doporucenaPomoc, type DruhBalicku } from '../../sim';
import { el, tlacitko } from '../dom';
import type { Ridic } from '../ridic';
import { blokSbirky } from './sbirka';
import { dialog } from './spolecne';

const BALICKY: DruhBalicku[] = ['zachytne', 'stredni', 'patriot'];

export function otevriPomoc(r: Ridic, naZavreni: () => void): HTMLElement {
  const hodiSe = doporucenaPomoc(r.stav);
  let vybrany: DruhBalicku | null = hodiSe ?? 'patriot';
  const telo = el('div', { cls: 'dialog-telo' });
  let zavrit: () => void = () => undefined;
  const okno = dialog([telo], () => zavrit());
  zavrit = () => {
    okno.remove();
    naZavreni();
  };

  const vykresliVyber = (): void => {
    telo.replaceChildren();
    telo.appendChild(el('h2', { text: t('pomoc.nadpis') }));
    telo.appendChild(el('p', { text: t(hodiSe ? 'pomoc.vyber' : 'pomoc.vyberPozde') }));
    const seznam = el('div', {
      cls: 'balicky',
      attrs: { role: 'radiogroup', 'aria-label': t('pomoc.nadpis') },
    });
    for (const b of BALICKY) {
      const volba = el(
        'button',
        {
          cls: ['balicek', vybrany === b ? 'balicek-vybrany' : ''],
          attrs: {
            type: 'button',
            role: 'radio',
            'aria-checked': vybrany === b ? 'true' : 'false',
          },
          on: {
            click: () => {
              vybrany = b;
              vykresliVyber();
            },
          },
        },
        hodiSe === b ? el('em', { cls: 'balicek-hodi', text: t('pomoc.hodiSe') }) : null,
        el('strong', { text: t(`pomoc.${b}`) }),
        el('span', { text: t(`pomoc.${b}Popis`) }),
      );
      seznam.appendChild(volba);
    }
    telo.appendChild(seznam);
    const potvrdit = tlacitko(
      t('pomoc.potvrdit'),
      () => {
        if (!vybrany) return;
        const odpoved = r.poslat({ typ: 'zadostOPomoc', balicek: vybrany });
        if (!odpoved.ok) {
          zavrit();
          return;
        }
        vykresliKartu(odpoved.pozde === true);
      },
      'tl-hlavni tl-velke',
      vybrany ? {} : { disabled: '' },
    );
    telo.append(potvrdit, tlacitko(t('sbirka.zpet'), zavrit, 'tl-druhotne'));
  };

  const vykresliKartu = (pozde: boolean): void => {
    telo.replaceChildren();
    telo.appendChild(el('h2', { text: t('sbirka.kartaNadpis') }));
    if (pozde) telo.appendChild(el('p', { cls: 'upozorneni', text: t('brifink.pomocPozde') }));
    telo.appendChild(el('p', { text: t('sbirka.kartaText') }));
    telo.appendChild(el('p', { cls: 'poznamka', text: t('sbirka.kartaPoznamka') }));
    telo.appendChild(blokSbirky('brifink'));
    telo.appendChild(tlacitko(t('sbirka.zpet'), zavrit, 'tl-druhotne'));
  };

  vykresliVyber();
  return okno;
}
