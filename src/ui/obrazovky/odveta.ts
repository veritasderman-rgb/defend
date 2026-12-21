// Závěrečná odveta: výběr cíle a krátká jednoduchá animace bez záběrů na lidi.

import { preklad, t } from '../../i18n';
import type { DruhUderu } from '../../sim';
import { el, svg, tlacitko } from '../dom';
import { ikonaHrozby } from '../ikony';
import type { Ridic, Uklid } from '../ridic';
import { horniLista, karta } from './spolecne';

const CILE: { cil: DruhUderu; klic: string; popis: string }[] = [
  { cil: 'sklad', klic: 'uderSklad', popis: 'uderSkladPopis' },
  { cil: 'letiste', klic: 'uderLetiste', popis: 'uderLetistePopis' },
  { cil: 'rafinerie', klic: 'uderRafinerie', popis: 'uderRafineriePopis' },
];

/** Jednoduchá silueta cíle: nádrže, hangár nebo věž rafinerie. */
function silueta(cil: DruhUderu): SVGSVGElement {
  const s = svg('svg', { viewBox: '0 0 120 60', class: 'odveta-cil', 'aria-hidden': 'true' });
  const p = (body: string): SVGElement => svg('polygon', { points: body, fill: 'currentColor' });
  if (cil === 'sklad') {
    s.append(
      p('10,60 10,28 18,22 26,22 34,28 34,60'),
      p('44,60 44,28 52,22 60,22 68,28 68,60'),
      p('78,60 78,34 86,28 94,28 102,34 102,60'),
    );
  } else if (cil === 'letiste') {
    s.append(
      p('0,54 120,54 120,60 0,60'),
      p('20,54 20,34 60,28 100,34 100,54'),
      p('56,28 56,14 64,14 64,28'),
    );
  } else {
    s.append(
      p('12,60 12,30 22,30 22,60'),
      p('40,60 40,14 46,14 46,60'),
      p('56,60 56,22 62,22 62,60'),
      p('76,60 76,38 108,38 108,60'),
    );
  }
  return s;
}

export function odvetaObrazovka(r: Ridic): Uklid {
  const s = r.stav;
  const b = s.balance;
  const pr = preklad();
  r.horni.appendChild(horniLista(t('odveta.nadpis'), s.budget));
  const volby = el('div', { cls: 'odveta-volby' });
  const scena = el('div', { cls: ['odveta-scena', 'skryto'] });
  const vysledek = el('p', {
    cls: 'odveta-vysledek',
    attrs: { role: 'status', 'aria-live': 'polite' },
  });
  const dal = tlacitko(t('odveta.dal'), () => r.poFazi(), ['tl-hlavni', 'tl-velke', 'skryto']);
  let casovac = 0;

  function spust(cil: DruhUderu): void {
    const res = r.poslat({ typ: 'zaverecnaOdveta', cil });
    if (!res.ok) {
      vysledek.textContent = t(`duvody.${res.duvod}`);
      return;
    }
    volby.classList.add('skryto');
    scena.classList.remove('skryto');
    scena.replaceChildren(silueta(cil));
    const dron = el('span', { cls: 'odveta-dron' });
    dron.appendChild(ikonaHrozby('vrtulovy', 28));
    scena.appendChild(dron);
    // dvě vteřiny letu, pak záblesk a zhasnutí
    requestAnimationFrame(() => scena.classList.add('leti'));
    casovac = window.setTimeout(() => {
      scena.classList.add('zasah');
      vysledek.textContent = t(`odveta.${cil}`);
      dal.classList.remove('skryto');
    }, 2200);
  }

  for (const c of CILE) {
    const u = b.udery[c.cil];
    volby.appendChild(
      el(
        'div',
        { cls: 'uder' },
        el(
          'div',
          { cls: 'uder-popis' },
          el('strong', { text: t(`rano.${c.klic}`) }),
          el('span', { text: t(`rano.${c.popis}`) }),
        ),
        tlacitko(
          t('odveta.provest', { cena: pr.dolary(u.cena) }),
          () => spust(c.cil),
          'tl-hlavni',
          s.budget >= u.cena ? {} : { disabled: '' },
        ),
      ),
    );
  }
  const kdyzNic = tlacitko(t('odveta.nic'), () => r.poFazi(), 'tl-druhotne');
  r.obsah.append(
    karta(
      el('p', { text: t('odveta.text', { rozpocet: pr.dolary(s.budget) }) }),
      volby,
      scena,
      vysledek,
    ),
    dal,
  );
  // pojistka: kdyby nebylo na žádný cíl, hráč nezůstane na obrazovce
  if (CILE.every((c) => s.budget < b.udery[c.cil].cena)) volby.appendChild(kdyzNic);
  return () => window.clearTimeout(casovac);
}
