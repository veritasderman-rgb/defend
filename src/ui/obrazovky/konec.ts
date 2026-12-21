import { preklad, t } from '../../i18n';
import { souhrnHry } from '../../sim';
import { el, tlacitko } from '../dom';
import { udalost } from '../mereni';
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

async function sdilej(text: string, url: string, hlaseni: HTMLElement): Promise<void> {
  udalost('sdileni');
  try {
    if (typeof navigator.share === 'function') {
      await navigator.share({ title: t('hra.nazev'), text, url });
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

  r.obsah.append(
    el(
      'section',
      { cls: 'karta konec' },
      el('h2', { text: t(`konce.${k}.nadpis`) }),
      el('p', { text: t(`konce.${k}.text`) }),
    ),
    el(
      'section',
      { cls: 'karta zaver' },
      el('h2', { cls: 'zaver-nadpis', text: t('sbirka.zaverNadpis') }),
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
      el('p', {
        cls: 'pomoc-cislo',
        text:
          sh.baliciku === 0
            ? t('sbirka.zaverBezPomoci')
            : sh.kusuPomoci > 0
              ? t('sbirka.zaverZastavila', { n: sh.kusuPomoci })
              : t('sbirka.zaverPomoc', { n: sh.baliciku }),
      }),
      sh.kusuBezMunice > 0
        ? el('p', { text: t('sbirka.zaverBezMunice', { n: sh.kusuBezMunice }) })
        : null,
      el('p', {
        text: t('sbirka.zaverLide', {
          lidi: pr.cislo(Math.round(cenaDronu / b.pomoc.prikladDaruUSD)),
          castka: pr.dolary(b.pomoc.prikladDaruUSD),
          dronu: pr.cislo(Math.round(cenaPatriot / cenaDronu / 100) * 100),
        }),
      }),
      blokSbirky('zaver'),
      el('p', { text: t('sbirka.zaverDarci') }),
      el('p', { text: t('sbirka.zaverText', { uspesnost }) }),
      el('p', { text: t('sbirka.zaverCena', { cenaObrany: pr.dolary(sh.municeUSD) }) }),
      el(
        'div',
        { cls: 'zaver-druhotne' },
        tlacitko(t('sbirka.sdilet'), () => void sdilej(text, url, hlaseni), 'tl-druhotne'),
        tlacitko(
          t('sbirka.znovu'),
          () => {
            smaz();
            r.novaHra();
          },
          'tl-druhotne',
        ),
      ),
      hlaseni,
    ),
  );
  return undefined;
}
