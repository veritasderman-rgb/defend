// Přehled noci: čipy zásob v horní liště a na počítači karty Zásoby a Hlášení v pravém panelu.

import { preklad, t } from '../../i18n';
import { vzletyNoci } from '../../sim';
import type { DruhZasoby, GameState } from '../../sim';
import { el } from '../dom';
import { BARVY_JEDNOTEK, css, ikonaJednotky } from '../ikony';
import { nazevKratky } from './spolecne';

const MUNICE: DruhZasoby[] = ['zachytne', 'protidronove', 'stredni', 'patriot'];
const DRUHY = [...MUNICE, 'stihacka'] as const;
const POCET_HLASENI = 5;

function barevnaIkona(druh: (typeof DRUHY)[number], velikost: number): HTMLElement {
  const e = el('span', { cls: 'zasoba-ikona' }, ikonaJednotky(druh, velikost));
  e.style.color = css(BARVY_JEDNOTEK[druh]);
  return e;
}

interface Polozka {
  cip: HTMLElement;
  cipPocet: HTMLElement;
  radek: HTMLElement;
  pocet: HTMLElement;
  pruh: HTMLElement;
  /** stav na začátku noci, proti němu se kreslí ukazatel */
  zacatek: number;
  posledni: number;
}

export class PrehledZasob {
  readonly cipy = el('div', { cls: 'cipy' });
  readonly karta: HTMLElement;
  private readonly polozky = new Map<(typeof DRUHY)[number], Polozka>();

  constructor(private readonly s: GameState) {
    const seznam = el('ul', { cls: 'zasoby-seznam' });
    for (const druh of DRUHY) {
      // letka, která dnes nelétá, není došlá zásoba
      if (druh === 'stihacka' && vzletyNoci(s.balance, s.night) === 0) continue;
      const cipPocet = el('strong');
      const cip = el(
        'span',
        { cls: 'cip', attrs: { role: 'img', 'data-druh': druh } },
        barevnaIkona(druh, 18),
        cipPocet,
      );
      const pocet = el('strong', { cls: 'zasoby-pocet' });
      const pruh = el('i');
      pruh.style.background = css(BARVY_JEDNOTEK[druh]);
      const radek = el(
        'li',
        {},
        barevnaIkona(druh, 22),
        el(
          'span',
          { cls: 'zasoby-popis' },
          el('span', { cls: 'zasoby-nazev', text: nazevKratky(druh) }),
          el('span', { cls: 'zasoby-proti', text: t(`proti.${druh}`) }),
        ),
        pocet,
        el('span', { cls: 'zasoby-pruh', attrs: { 'aria-hidden': 'true' } }, pruh),
      );
      this.cipy.appendChild(cip);
      seznam.appendChild(radek);
      this.polozky.set(druh, {
        cip,
        cipPocet,
        radek,
        pocet,
        pruh,
        zacatek: this.stav(druh),
        posledni: NaN,
      });
    }
    this.karta = el(
      'section',
      { cls: 'karta karta-zasoby' },
      el('h2', { text: t('noc.zasobyNadpis') }),
      seznam,
    );
  }

  private stav(druh: (typeof DRUHY)[number]): number {
    return druh === 'stihacka' ? this.s.stihacka.vzletyZbyva : this.s.stock[druh];
  }

  aktualizuj(): void {
    for (const [druh, p] of this.polozky) {
      const n = this.stav(druh);
      if (n === p.posledni) continue;
      p.posledni = n;
      const text = preklad().cislo(n);
      p.cipPocet.textContent = text;
      p.pocet.textContent = text;
      const popis =
        druh === 'stihacka'
          ? t('noc.stihackyZbyva', { n })
          : `${nazevKratky(druh)}: ${preklad().cislo(n)}`;
      p.cip.setAttribute('aria-label', popis);
      p.cip.setAttribute('title', popis);
      // co hráč na tuhle noc vůbec neměl, jen zešedne; červená patří tomu, co došlo
      const stavZasoby = n >= 1 ? '' : p.zacatek < 1 ? 'nema' : 'dosla';
      for (const e of [p.cip, p.radek]) {
        e.classList.toggle('dosla', stavZasoby === 'dosla');
        e.classList.toggle('nema', stavZasoby === 'nema');
      }
      p.pruh.style.width = `${p.zacatek > 0 ? Math.min(100, (100 * n) / p.zacatek) : 0}%`;
    }
  }
}

/** Posledních pár hlášek noci, nejnovější nahoře. */
export class DenikHlaseni {
  private readonly seznam = el('ol', { cls: 'hlaseni-seznam' });
  private readonly prazdne = el('p', { cls: 'hlaseni-prazdne', text: t('noc.hlaseniPrazdne') });
  readonly karta = el(
    'section',
    { cls: 'karta karta-hlaseni' },
    el('h2', { text: t('noc.hlaseniNadpis') }),
    this.prazdne,
    this.seznam,
  );

  pridej(cas: string, text: string): void {
    this.prazdne.remove();
    // stejná hláška dvakrát po sobě (třeba opakovaný stisk) se jen posune v čase
    const prvni = this.seznam.firstElementChild;
    if (prvni?.lastElementChild?.textContent === text) prvni.remove();
    this.seznam.prepend(
      el('li', {}, el('span', { cls: 'hlaseni-cas', text: cas }), el('span', { text })),
    );
    while (this.seznam.children.length > POCET_HLASENI) this.seznam.lastElementChild?.remove();
  }
}
