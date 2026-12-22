import { preklad, t } from '../../i18n';
import { briefing, type DruhHrozby } from '../../sim';
import { el, tlacitko } from '../dom';
import { BARVY_HROZEB, css, ikonaHrozby } from '../ikony';
import type { Ridic, Uklid } from '../ridic';
import { povel } from '../zvuk/hlas';
import { otevriPomoc } from './pomoc';
import { horniLista, karta, modelHost, nazevHrozby, smerSMestem } from './spolecne';

/** Co dnes poletí: přepínač strojů a otočný 3D model. */
function kartaHrozeb(typy: DruhHrozby[], cas: (d: DruhHrozby) => number): HTMLElement {
  const detail = el('div', { cls: 'hrozba-detail' });
  const volby = el('div', { cls: 'hrozba-volby', attrs: { role: 'group' } });
  const ukaz = (d: DruhHrozby): void => {
    detail.replaceChildren(
      modelHost(d, ikonaHrozby(d, 60), css(BARVY_HROZEB[d])),
      el('strong', { text: nazevHrozby(d) }),
      el('p', { text: t(`hrozbyPopis.${d}`) }),
      el('p', { cls: 'poznamka', text: t('brifink.prulet', { s: cas(d) }) }),
    );
    for (const tl of volby.children)
      tl.setAttribute('aria-pressed', String((tl as HTMLElement).dataset['druh'] === d));
  };
  for (const d of typy)
    volby.appendChild(tlacitko(nazevHrozby(d), () => ukaz(d), 'tl-druhotne', { 'data-druh': d }));
  if (typy[0]) queueMicrotask(() => ukaz(typy[0] as DruhHrozby));
  return karta(el('h2', { text: t('brifink.technika') }), volby, detail);
}

export function brifinkObrazovka(r: Ridic): Uklid {
  const s = r.stav;
  const br = briefing(s);
  let zruseno = false;
  let raf = 0;

  if (s.night === 1) povel('uvod', 1, { odstup: 60000 });
  povel('rozvedka', 1, { odstup: 30000 });
  r.horni.appendChild(horniLista(t('brifink.nadpis', { noc: s.night }), s.budget));

  const smery = preklad().seznam(br.hlavniSmery.map((k) => smerSMestem(s, k)));
  const pomocStav = s.aid.late
    ? t('brifink.pomocPozde')
    : s.aid.requestedThisNight !== null
      ? t('brifink.pomocUzPozadano')
      : null;

  const posledni = s.night >= s.balance.casovani.pocetNoci;
  const pomocTl = tlacitko(
    t('brifink.pomocTlacitko'),
    () => {
      const d = otevriPomoc(r, () => r.zobraz());
      document.body.appendChild(d);
      (d.querySelector('button') as HTMLElement | null)?.focus();
    },
    ['tl-pomoc', 'tl-velke', pomocStav ? 'tl-druhotne' : 'tl-hlavni'],
    pomocStav ? { disabled: '' } : {},
  );

  r.obsah.append(
    karta(
      el('p', { cls: 'rozvedka', text: t('brifink.rozvedka', { pocet: br.odhadKusu, smery }) }),
      s.night === 1 ? el('p', { cls: 'poznamka', text: t('brifink.rozvedkaPoznamka') }) : null,
      el('p', { cls: 'uci', text: t('brifink.ucime', { text: t(`ucime.n${s.night}`) }) }),
    ),
    karta(
      pomocStav || posledni ? null : el('h2', { text: t('brifink.pomocNadpis') }),
      pomocStav ? null : el('p', { text: t('brifink.pomocProc') }),
      pomocTl,
      pomocStav ? el('p', { cls: 'poznamka', text: pomocStav }) : null,
    ),
    kartaHrozeb(br.typy, (d) => s.balance.hrozby[d].casPruletu),
    tlacitko(
      t('brifink.dal'),
      () => {
        r.poslat({ typ: 'dokoncitBrifink' });
        r.poFazi();
      },
      // dokud jde o pomoc požádat, je hlavní tlačítko ta žádost
      [pomocStav || posledni ? 'tl-hlavni' : 'tl-druhotne', 'tl-velke', 'tl-lepkavy'],
    ),
  );

  void r.zajistiMapu().then((m) => {
    if (zruseno || !m) return;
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
