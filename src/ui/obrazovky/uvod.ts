import { JAZYKY, jazykAktualni, t } from '../../i18n';
import { el, tlacitko } from '../dom';
import type { Ridic, Uklid } from '../ridic';
import { tlZvuk } from './spolecne';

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
  r.nadMapou.append(
    el(
      'div',
      { cls: 'uvod-titul' },
      el('h1', { cls: 'uvod-nazev', text: t('hra.nazev') }),
      el('p', { cls: 'uvod-podtitul', text: t('hra.podtitul') }),
    ),
  );
  const obsah = el('section', { cls: 'uvod' }, el('p', { cls: 'uvod-text', text: t('hra.uvod') }));
  if (ulozena) {
    obsah.append(
      tlacitko(t('hra.pokracovat'), () => r.pokracovat(), 'tl-hlavni tl-velke'),
      tlacitko(t('hra.novaHra'), () => r.novaHra(), 'tl-druhotne'),
    );
  } else obsah.append(tlacitko(t('hra.start'), () => r.novaHra(), 'tl-hlavni tl-velke'));
  obsah.append(el('div', { cls: 'uvod-volby' }, jazyky, tlZvuk()));
  r.obsah.appendChild(obsah);

  let zruseno = false;
  let raf = 0;
  r.zobrazMapu(true);
  void r.zajistiMapu().then((m) => {
    if (zruseno || !m) return;
    m.zemniRezim(true);
    const smyc = (cas: number): void => {
      m.zem.uvod(cas);
      raf = requestAnimationFrame(smyc);
    };
    raf = requestAnimationFrame(smyc);
  });
  return () => {
    zruseno = true;
    cancelAnimationFrame(raf);
    r.mapa?.zem.vycisti();
  };
}
