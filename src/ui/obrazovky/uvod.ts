import { JAZYKY, jazykAktualni, t } from '../../i18n';
import { el, tlacitko } from '../dom';
import { MESTA, VH, VW } from '../mapa/geometrie';
import { podkladMapy, texturaMesta } from '../mapa/podklad';
import type { Ridic, Uklid } from '../ridic';

/** Ukrajina v noci s rozsvícenými městy, jeden nehybný obraz. */
function scena(): HTMLElement {
  const c = el('canvas', { attrs: { 'aria-hidden': 'true' } });
  const sirka = Math.min(560, window.innerWidth);
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const vyska = (sirka * VH) / VW;
  c.width = Math.round(sirka * dpr);
  c.height = Math.round(sirka * 0.7 * dpr);
  const g = c.getContext('2d');
  if (g) {
    const posun = -vyska * 0.11 * dpr;
    g.drawImage(podkladMapy(sirka, vyska, dpr), 0, posun);
    g.globalCompositeOperation = 'lighter';
    MESTA.forEach((m, i) => {
      const d = sirka * 0.24 * dpr;
      const k = c.width / VW;
      g.drawImage(texturaMesta(i + 1, 220), m.x * k - d / 2, m.y * k + posun - d / 2, d, d);
    });
  }
  return el('div', { cls: 'uvod-scena' }, c);
}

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
    scena(),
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
