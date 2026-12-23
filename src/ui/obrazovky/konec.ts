import { preklad, t } from '../../i18n';
import { souhrnHry, type NightStats } from '../../sim';
import { el, tlacitko } from '../dom';
import { udalost } from '../mereni';
import { doSouboru, obrazekVysledku, stahni } from '../obrazek';
import type { Ridic, Uklid } from '../ridic';
import { smaz } from '../uloziste';
import { blokSbirky } from './sbirka';
import { horniLista } from './spolecne';

function klicKonce(e: string): string {
  return e === 'tezke-ztraty' ? 'tezkeZtraty' : e;
}

/** Text ke sdílení: jen úspěšnost a adresa hry, žádné počty obětí. */
export function textKeSdileni(uspesnost: number): { text: string; url: string } {
  const url = `${location.origin}${location.pathname}`;
  return { text: t('sdilet.text', { uspesnost, url }), url };
}

/** Nabídne obrázek i text systémovému sdílení. Kde není, zkopíruje text. */
async function sdilej(
  text: string,
  url: string,
  soubor: File | null,
  hlaseni: HTMLElement,
): Promise<void> {
  udalost('sdileni', { zpusob: 'sdilet' });
  try {
    if (typeof navigator.share === 'function') {
      const sObrazkem = { text, files: soubor ? [soubor] : [] };
      const jde = soubor && navigator.canShare?.(sObrazkem);
      await navigator.share(jde ? sObrazkem : { title: t('hra.nazev'), text, url });
      return;
    }
  } catch (e) {
    if ((e as { name?: string }).name === 'AbortError') return;
  }
  try {
    await navigator.clipboard.writeText(text);
    hlaseni.textContent = t('sdilet.zkopirovano');
  } catch {
    hlaseni.textContent = text;
  }
}

/** Pět nocí v pruzích: co zastavila vlastní obrana, co zahraniční pomoc a co prošlo. */
function grafNoci(noci: NightStats[]): HTMLElement {
  const pr = preklad();
  const nejvic = Math.max(1, ...noci.map((n) => n.kusuCelkem));
  const graf = el('div', { cls: 'graf' }, el('h3', { text: t('sbirka.grafNadpis') }));
  for (const n of noci) {
    const dily: [string, number][] = [
      ['vlastni', n.kusuZneskodneno - n.kusuPomoci],
      ['pomoc', n.kusuPomoci],
      ['proslo', n.kusuProslo],
    ];
    const pruh = el('div', {
      cls: 'graf-pruh',
      attrs: {
        role: 'img',
        'aria-label': t('sbirka.grafNoc', {
          noc: n.noc,
          vlastni: n.kusuZneskodneno - n.kusuPomoci,
          pomoc: n.kusuPomoci,
          proslo: n.kusuProslo,
        }),
      },
    });
    for (const [druh, kusu] of dily) {
      if (kusu <= 0) continue;
      const podil = (100 * kusu) / nejvic;
      const d = el('i', { cls: `graf-${druh}`, text: podil > 9 ? pr.cislo(kusu) : '' });
      d.style.width = `${podil}%`;
      pruh.appendChild(d);
    }
    graf.appendChild(el('div', { cls: 'graf-radek' }, el('span', { text: pr.cislo(n.noc) }), pruh));
  }
  const legenda = el('p', { cls: 'graf-legenda' });
  for (const [druh, klic] of [
    ['vlastni', 'grafVlastni'],
    ['pomoc', 'grafPomoc'],
    ['proslo', 'grafProslo'],
  ] as const)
    legenda.appendChild(
      el('span', {}, el('i', { cls: `graf-${druh}` }), ` ${t(`sbirka.${klic}`)}`),
    );
  graf.appendChild(legenda);
  return graf;
}

export function konecObrazovka(r: Ridic): Uklid {
  const s = r.stav;
  const b = s.balance;
  const pr = preklad();
  const sh = souhrnHry(s);
  const uspesnost = Math.round(sh.uspesnost);
  const skutecna = Math.round(
    (100 * b.kontrola.skutecneZneskodneni19_12.zneskodneno) /
      b.kontrola.skutecneZneskodneni19_12.celkem,
  );
  const ending = s.ending ?? 'ubraneno';
  const k = klicKonce(ending);

  r.horni.appendChild(horniLista(t('hra.nazev'), null));

  const cislo = (hodnota: string, popis: string, dodatek?: string): HTMLElement =>
    el(
      'div',
      { cls: 'cislo' },
      el('strong', { cls: 'cislo-hodnota', text: hodnota }),
      el('span', { cls: 'cislo-popis', text: popis }),
      dodatek ? el('span', { cls: 'cislo-dodatek', text: dodatek }) : null,
    );

  const cenaDronu = b.jednotky.zachytne.cenaDronu ?? 3000;
  const cenaPatriot = b.jednotky.patriot.realnaCenaZasahu;

  const hlaseni = el('p', { cls: 'zprava', attrs: { role: 'status', 'aria-live': 'polite' } });
  const { text, url } = textKeSdileni(uspesnost);

  const obrazek = obrazekVysledku(uspesnost, skutecna, s.history, location.host);
  obrazek.className = 'obrazek-vysledku';
  obrazek.setAttribute('role', 'img');
  obrazek.setAttribute('aria-label', t('sdilet.obrazekPopis', { uspesnost }));
  // soubor musí být hotový předem, sdílení smí začít jen přímo po klepnutí
  let soubor: File | null = null;
  void doSouboru(obrazek).then((f) => (soubor = f));

  // nahoře jen to hlavní: jak to dopadlo, co udělala pomoc a kam ji poslat doopravdy
  r.obsah.append(
    el(
      'section',
      { cls: 'karta zaver' },
      el('h2', { cls: 'zaver-nadpis', text: t(`konce.${k}.nadpis`) }),
      el('p', {
        cls: 'pomoc-cislo',
        text:
          sh.baliciku === 0
            ? t('sbirka.zaverBezPomoci')
            : sh.kusuPomoci > 0
              ? t('sbirka.zaverZastavila', { n: sh.kusuPomoci })
              : t('sbirka.zaverPomoc', { n: sh.baliciku }),
      }),
      el('p', { cls: 'zaver-veta', text: t('sbirka.zaverNadpis') }),
      blokSbirky('zaver'),
      el('p', {
        cls: 'poznamka',
        text: t('sbirka.zaverLide', {
          lidi: pr.cislo(Math.round(cenaDronu / b.pomoc.prikladDaruUSD)),
          castka: pr.dolary(b.pomoc.prikladDaruUSD),
          dronu: pr.cislo(Math.round(cenaPatriot / cenaDronu / 100) * 100),
        }),
      }),
    ),
    el(
      'section',
      { cls: 'karta konec' },
      obrazek,
      el(
        'div',
        { cls: 'zaver-druhotne' },
        tlacitko(t('sbirka.sdilet'), () => void sdilej(text, url, soubor, hlaseni), 'tl-druhotne'),
        tlacitko(
          t('sdilet.obrazek'),
          () => {
            udalost('sdileni', { zpusob: 'obrazek' });
            if (soubor) stahni(soubor);
          },
          'tl-druhotne',
        ),
      ),
      hlaseni,
      el('p', { text: t(`konce.${k}.text`) }),
      el(
        'div',
        { cls: 'cisla' },
        cislo(
          `${uspesnost} %`,
          t('sbirka.cisloUspesnost'),
          t('sbirka.cisloSkutecnost', { skutecna }),
        ),
        cislo(pr.dolary(sh.municeUSD), t('sbirka.cisloCena'), t('sbirka.cisloCenaRusko')),
        cislo(
          `${pr.dolary(cenaDronu)} · ${pr.dolary(cenaPatriot)}`,
          t('sbirka.cisloKusy'),
          t('sbirka.cisloKusyDodatek'),
        ),
        cislo(pr.cislo(sh.baliciku), t('sbirka.cisloBalicky')),
      ),
      sh.kusuBezMunice > 0
        ? el('p', { text: t('sbirka.zaverBezMunice', { n: sh.kusuBezMunice }) })
        : null,
      grafNoci(s.history),
      el('p', { text: t('sbirka.zaverText', { uspesnost }) }),
      el('p', { text: t('sbirka.zaverDarci') }),
    ),
    tlacitko(
      t('sbirka.znovu'),
      () => {
        smaz();
        r.novaHra();
      },
      'tl-druhotne tl-velke',
    ),
  );
  return undefined;
}
