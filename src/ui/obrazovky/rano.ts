import { preklad, t } from '../../i18n';
import { ranniBonus } from '../../sim';
import type { DruhUderu } from '../../sim';
import { el, tlacitko, vyprazdni } from '../dom';
import type { Ridic, Uklid } from '../ridic';
import { odkazSbirky } from './sbirka';
import { horniLista, nazevMesta, procento } from './spolecne';

const UDERY: { cil: DruhUderu; klic: string }[] = [
  { cil: 'sklad', klic: 'uderSklad' },
  { cil: 'letiste', klic: 'uderLetiste' },
  { cil: 'rafinerie', klic: 'uderRafinerie' },
];

export function ranoObrazovka(r: Ridic): Uklid {
  const s = r.stav;
  const b = s.balance;
  const pr = preklad();
  const noc = s.history[s.history.length - 1];
  const posledni = s.night >= b.casovani.pocetNoci;
  const hlavicka = el('div');
  const hlaseni = el('section', { cls: 'karta hlaseni' });
  const pomoc = el('section', { cls: 'karta karta-pomoc' });
  const udery = el('section', { cls: 'karta' });
  const zprava = el('p', { cls: 'zprava', attrs: { role: 'status', 'aria-live': 'polite' } });

  function sestavHlaseni(): void {
    vyprazdni(hlaseni);
    if (!noc) return;
    const radky: HTMLElement[] = [];
    radky.push(
      el('p', {
        cls: 'hlaseni-hlavni',
        text: t('rano.znezkodneno', {
          sestreleno: noc.kusuZneskodneno,
          celkem: noc.kusuCelkem,
          procent: procento(noc.kusuZneskodneno, noc.kusuCelkem),
        }),
      }),
    );
    radky.push(
      el('p', {
        cls: 'poznamka',
        text:
          noc.noc === 2
            ? t('rano.bezPredlohy')
            : t('rano.predloha', { predloha: t(`predlohy.n${noc.noc}`) }),
      }),
    );
    // druhá noc skutečnou předlohu nemá
    if (noc.noc !== 2)
      radky.push(el('p', { cls: 'skutecnost', text: t(`skutecnost.n${noc.noc}`) }));
    const zasahy: string[] = [];
    noc.zasahyMesta.forEach((n, k) => {
      if (n > 0) zasahy.push(`${nazevMesta(k)} (${pr.cislo(n)})`);
    });
    radky.push(
      el('p', {
        text: zasahy.length ? t('rano.zasahy', { mesta: pr.seznam(zasahy) }) : t('rano.bezZasahu'),
      }),
    );
    radky.push(
      el('p', { text: noc.mrtvi > 0 ? t('rano.obeti', { n: noc.mrtvi }) : t('rano.bezObeti') }),
    );
    if (noc.zranenych > 0) radky.push(el('p', { text: t('rano.zranenych', { n: noc.zranenych }) }));
    const bezProudu = s.targets
      .filter((x) => x.druh === 'energeticky' && x.hp < b.konce.odolnostMin)
      .map((x) => nazevMesta(x.koridor));
    if (bezProudu.length)
      radky.push(el('p', { text: t('rano.bezProudu', { mesta: pr.seznam(bezProudu) }) }));
    radky.push(el('p', { text: t('rano.munice', { cena: pr.dolary(noc.municeUSD) }) }));
    if (!posledni) {
      const dalsi = s.budget + b.ekonomika.ranniPrijem + ranniBonus(s);
      radky.push(el('p', { text: t('rano.rozpocet', { rozpocet: pr.dolary(dalsi) }) }));
    }
    hlaseni.append(...radky);
  }

  /** Co zastavila darovaná munice, co prošlo, když munice došla, a co dorazilo dnes. */
  function sestavPomoc(): void {
    vyprazdni(pomoc);
    if (!noc) return;
    pomoc.append(el('h2', { text: t('rano.pomocNadpis') }));
    if (noc.kusuPomoci > 0)
      pomoc.append(
        el('p', { cls: 'pomoc-cislo', text: t('rano.pomocZastavila', { n: noc.kusuPomoci }) }),
      );
    if (noc.kusuBezMunice > 0)
      pomoc.append(
        el('p', { cls: 'upozorneni', text: t('rano.bezMunice', { n: noc.kusuBezMunice }) }),
      );
    if (s.aid.arriving)
      pomoc.append(
        el('p', { text: t('rano.pomocDorazila', { balicek: t(`pomoc.${s.aid.arriving}`) }) }),
      );
    else if (noc.kusuPomoci === 0 && !posledni)
      pomoc.append(el('p', { text: t('rano.pomocZadna') }));
    const odkaz = odkazSbirky('rano');
    if (odkaz) pomoc.append(odkaz);
  }

  function mozeUder(cil: DruhUderu): boolean {
    const u = b.udery[cil];
    if (s.budget < u.cena) return false;
    if (cil === 'sklad')
      return (
        s.strikesRano.sklad < (u.limitZaRano ?? Infinity) &&
        s.strikes.sklad < (u.limitCelkem ?? Infinity)
      );
    if (cil === 'letiste')
      return !s.strikes.letiste && s.strikesRano.letiste < (u.limitZaRano ?? Infinity);
    return true;
  }

  function sestavUdery(): void {
    vyprazdni(udery);
    udery.appendChild(el('h2', { text: t('rano.uderNadpis') }));
    if (posledni) {
      udery.appendChild(el('p', { text: t('rano.posledniRano') }));
      return;
    }
    udery.appendChild(el('p', { text: t('rano.uderText') }));
    for (const { cil, klic } of UDERY) {
      const u = b.udery[cil];
      const tl = tlacitko(
        t('rano.provest', { cena: pr.dolary(u.cena) }),
        () => {
          const res = r.poslat({ typ: 'uder', cil });
          zprava.textContent = res.ok ? t('rano.uderProveden') : t(`duvody.${res.duvod}`);
          if (res.ok) obnov();
        },
        'tl-druhotne',
        mozeUder(cil) ? {} : { disabled: '' },
      );
      udery.appendChild(
        el(
          'div',
          { cls: 'uder' },
          el(
            'div',
            { cls: 'uder-popis' },
            el('strong', { text: t(`rano.${klic}`) }),
            el('span', { text: t(`rano.${klic}Popis`) }),
          ),
          tl,
        ),
      );
    }
    udery.appendChild(zprava);
  }

  function obnov(): void {
    vyprazdni(hlavicka);
    hlavicka.appendChild(horniLista(t('rano.nadpis', { noc: s.night }), s.budget));
    sestavHlaseni();
    sestavPomoc();
    sestavUdery();
  }

  r.horni.appendChild(hlavicka);
  r.obsah.append(
    hlaseni,
    pomoc,
    udery,
    tlacitko(
      posledni ? t('rano.vyhodnotit') : t('rano.dal'),
      () => {
        r.poslat({ typ: 'dalsiNoc' });
        r.poFazi();
      },
      'tl-hlavni tl-velke tl-lepkavy',
    ),
  );
  obnov();
  let zruseno = false;
  let raf = 0;
  // mapa za svítání: kde hoří a která města jsou bez proudu
  void r.zajistiMapu().then((m) => {
    if (zruseno || !m) return;
    r.zobrazMapu(true);
    const smyc = (cas: number): void => {
      m.vykresli({
        state: s,
        vybranaJednotka: null,
        vybranaHrozba: null,
        zvyraznit: [],
        zobrazHrozby: false,
        bezJednotek: true,
        svitani: 1,
        cas,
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
