import { preklad, t } from '../../i18n';
import { briefing } from '../../sim';
import { el, tlacitko } from '../dom';
import type { Ridic, Uklid } from '../ridic';
import { otevriPomoc } from './pomoc';
import { horniLista, karta, nazevHrozby, smerSMestem } from './spolecne';

export function brifinkObrazovka(r: Ridic): Uklid {
  const s = r.stav;
  const br = briefing(s);
  let zruseno = false;
  let raf = 0;

  r.horni.appendChild(horniLista(t('brifink.nadpis', { noc: s.night }), s.budget));

  const smery = preklad().seznam(br.hlavniSmery.map((k) => smerSMestem(s, k)));
  const typy = preklad().seznam(br.typy.map((d) => nazevHrozby(d)));
  const pomocStav = s.aid.late
    ? t('brifink.pomocPozde')
    : s.aid.requestedThisNight !== null
      ? t('brifink.pomocUzPozadano')
      : null;

  const pomocTl = tlacitko(
    t('brifink.pomocTlacitko'),
    () => {
      const d = otevriPomoc(r, () => r.zobraz());
      document.body.appendChild(d);
      (d.querySelector('button') as HTMLElement | null)?.focus();
    },
    'tl-druhotne tl-velke',
    pomocStav ? { disabled: '' } : {},
  );

  r.obsah.append(
    karta(
      el('p', { cls: 'rozvedka', text: t('brifink.rozvedka', { pocet: br.odhadKusu, smery }) }),
      el('p', { cls: 'poznamka', text: t('brifink.rozvedkaPoznamka') }),
      el('p', { text: t('brifink.typy', { typy }) }),
      el('p', { cls: 'uci', text: t('brifink.ucime', { text: t(`ucime.n${s.night}`) }) }),
    ),
    karta(pomocTl, pomocStav ? el('p', { cls: 'poznamka', text: pomocStav }) : null),
    tlacitko(
      t('brifink.dal'),
      () => {
        r.poslat({ typ: 'dokoncitBrifink' });
        r.poFazi();
      },
      'tl-hlavni tl-velke tl-lepkavy',
    ),
  );

  void r.zajistiMapu().then((m) => {
    if (zruseno) return;
    r.zobrazMapu(true);
    const smyc = (t0: number): void => {
      m.vykresli({
        state: s,
        vybranaJednotka: null,
        vybranaHrozba: null,
        zvyraznit: br.hlavniSmery,
        zobrazHrozby: false,
        cas: t0,
      });
      raf = requestAnimationFrame(smyc);
    };
    raf = requestAnimationFrame(smyc);
  });

  return () => {
    zruseno = true;
    cancelAnimationFrame(raf);
  };
}
