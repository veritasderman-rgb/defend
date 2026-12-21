// Závěrečná odveta: výběr cíle a krátký let dronů ve 3D bez záběrů na lidi.

import { preklad, t } from '../../i18n';
import type { DruhUderu } from '../../sim';
import { el, tlacitko } from '../dom';
import type { Ridic, Uklid } from '../ridic';
import { povel } from '../zvuk/hlas';
import { zvuk } from '../zvuk/zvuk';
import { horniLista, karta } from './spolecne';

const CILE: { cil: DruhUderu; klic: string }[] = [
  { cil: 'sklad', klic: 'uderSklad' },
  { cil: 'letiste', klic: 'uderLetiste' },
  { cil: 'rafinerie', klic: 'uderRafinerie' },
];

export function odvetaObrazovka(r: Ridic): Uklid {
  const s = r.stav;
  const b = s.balance;
  const pr = preklad();
  r.horni.appendChild(horniLista(t('odveta.nadpis'), s.budget));
  const vyzva = el('p', { text: t('odveta.text', { rozpocet: pr.dolary(s.budget) }) });
  const volby = el('div', { cls: 'odveta-volby' });
  const vysledek = el('p', {
    cls: 'odveta-vysledek',
    attrs: { role: 'status', 'aria-live': 'polite' },
  });
  const dal = tlacitko(t('odveta.dal'), () => r.poFazi(), ['tl-hlavni', 'tl-velke', 'skryto']);
  let leti: DruhUderu | null = null;
  let poLetu: (() => void) | null = null;
  // náhled ukazuje nejsilnější cíl, na který zbylo
  const nahled: DruhUderu =
    [...CILE].reverse().find((c) => s.budget >= b.udery[c.cil].cena)?.cil ?? 'sklad';

  function spust(cil: DruhUderu): void {
    const res = r.poslat({ typ: 'zaverecnaOdveta', cil });
    if (!res.ok) {
      vysledek.textContent = t(`duvody.${res.duvod}`);
      return;
    }
    r.horni.replaceChildren(horniLista(t('odveta.nadpis'), s.budget));
    volby.classList.add('skryto');
    vyzva.classList.add('skryto');
    const hotovo = (): void => {
      vysledek.textContent = t(`odveta.${cil}`);
      dal.classList.remove('skryto');
    };
    if (!r.mapa) {
      hotovo();
      return;
    }
    leti = cil;
    r.okno.classList.add('leti');
    r.mapa.zem.spustOdvetu(cil, performance.now());
    r.mapaHost.scrollIntoView({ block: 'start' });
    zvuk.hraj('raketa', { sila: 0.6 });
    povel('odveta', 1, { odstup: 0 });
    poLetu = hotovo;
  }

  let zruseno = false;
  let raf = 0;
  void r.zajistiMapu().then((m) => {
    if (zruseno || !m) return;
    r.zobrazMapu(true);
    m.zemniRezim(true);
    m.zem.naEfekt = (_, pan, sila) => zvuk.hraj('dopad', { pan, sila });
    const smyc = (cas: number): void => {
      if (m.zem.odveta(cas, leti ?? nahled) && poLetu) {
        poLetu();
        poLetu = null;
        r.okno.classList.remove('leti');
      }
      raf = requestAnimationFrame(smyc);
    };
    raf = requestAnimationFrame(smyc);
  });

  for (const c of CILE) {
    const u = b.udery[c.cil];
    volby.appendChild(
      el(
        'div',
        { cls: 'uder' },
        el('div', { cls: 'uder-popis' }, el('strong', { text: t(`rano.${c.klic}`) })),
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
  r.obsah.append(karta(vyzva, volby, vysledek), dal);
  // pojistka: kdyby nebylo na žádný cíl, hráč nezůstane na obrazovce
  if (CILE.every((c) => s.budget < b.udery[c.cil].cena)) volby.appendChild(kdyzNic);
  return () => {
    zruseno = true;
    cancelAnimationFrame(raf);
    if (r.mapa) {
      r.mapa.zem.naEfekt = null;
      r.mapa.zem.vycisti();
    }
  };
}
