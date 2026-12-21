import { JAZYKY, jazykAktualni, t } from '../../i18n';
import { el, tlacitko } from '../dom';
import type { Ridic, Uklid } from '../ridic';

export function uvodObrazovka(r: Ridic): Uklid {
  const ulozena = r.hasUlozenou();
  const jazyky = el('div', {
    cls: 'jazyky',
    attrs: { role: 'group', 'aria-label': t('obecne.jazyk') },
  });
  for (const j of JAZYKY) {
    jazyky.appendChild(
      el('button', {
        cls: ['jazyk-tl', j === jazykAktualni() ? 'jazyk-tl-aktivni' : ''],
        text: t(`jazyk.${j}`),
        attrs: {
          type: 'button',
          lang: j,
          'aria-pressed': j === jazykAktualni() ? 'true' : 'false',
        },
        on: { click: () => void r.zmenJazyk(j) },
      }),
    );
  }
  const karta = el(
    'section',
    { cls: ['karta', 'uvod'] },
    el('h1', { cls: 'uvod-nazev', text: t('hra.nazev') }),
    el('p', { cls: 'uvod-podtitul', text: t('hra.podtitul') }),
    el('p', { cls: 'uvod-text', text: t('hra.uvod') }),
    jazyky,
  );
  if (ulozena) {
    karta.appendChild(tlacitko(t('hra.pokracovat'), () => r.pokracovat(), 'tl-hlavni tl-velke'));
    karta.appendChild(tlacitko(t('hra.novaHra'), () => r.novaHra(), 'tl-druhotne'));
  } else {
    karta.appendChild(tlacitko(t('hra.start'), () => r.novaHra(), 'tl-hlavni tl-velke'));
  }
  r.obsah.appendChild(karta);
  return undefined;
}
