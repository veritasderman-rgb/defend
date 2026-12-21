// Tabulka koridorů (6 řádků × 4 úseky) a lišta jednotek. Dotykové plochy mají aspoň 44 px.

import { t } from '../../i18n';
import type { DruhJednotky, GameState, Unit, VisibleThreat } from '../../sim';
import { el, vyprazdni } from '../dom';
import { BARVY_JEDNOTEK, css, ikonaJednotky } from '../ikony';
import { POCET_USEKU } from '../mapa/geometrie';
import { nazevJednotky, nazevMesta, nazevSmeru } from './spolecne';

export interface NastaveniTabulky {
  /** klepnutí nebo pustění tažené jednotky na úsek */
  naBunku: (koridor: number, usek: number) => void;
}

export class Tabulka {
  readonly koren: HTMLElement;
  private bunky: HTMLElement[][] = [];
  private podpisy = new Map<string, string>();
  private nazvyRadku: HTMLElement[] = [];

  constructor(
    private state: GameState,
    private nast: NastaveniTabulky,
  ) {
    this.koren = el('div', { cls: 'tabulka', attrs: { role: 'group' } });
    this.postav();
  }

  /** Znovu postaví popisky (po změně jazyka). */
  postav(): void {
    vyprazdni(this.koren);
    this.bunky = [];
    this.podpisy.clear();
    this.nazvyRadku = [];
    const n = this.state.balance.mapa.koridory.length;
    for (let k = 0; k < n; k++) {
      const radek = el('div', { cls: 'radek', attrs: { 'data-radek': String(k) } });
      const popis = el(
        'div',
        { cls: 'radek-popis' },
        el('span', { cls: 'radek-cislo', text: String(k + 1) }),
        el('span', { cls: 'radek-mesto', text: nazevMesta(k) }),
        el('span', { cls: 'radek-smer', text: nazevSmeru(this.state, k) }),
      );
      this.nazvyRadku.push(popis);
      radek.appendChild(popis);
      const rada: HTMLElement[] = [];
      for (let u = 0; u < POCET_USEKU; u++) {
        const b = el('button', {
          cls: 'bunka',
          attrs: {
            type: 'button',
            'data-k': String(k),
            'data-u': String(u),
            'aria-label': `${nazevMesta(k)}, ${t('rozmisteni.usek', { n: u + 1 })}`,
          },
          on: { click: () => this.nast.naBunku(k, u) },
        });
        b.appendChild(el('span', { cls: 'bunka-jednotky' }));
        b.appendChild(el('span', { cls: 'bunka-hrozby' }));
        rada.push(b);
        radek.appendChild(b);
      }
      this.bunky.push(rada);
      this.koren.appendChild(radek);
    }
  }

  /** Překreslí jednotky a hrozby v buňkách. Levné, volá se několikrát za sekundu. */
  aktualizuj(vybrana: Unit | null, hrozby: VisibleThreat[]): void {
    const b = this.state.balance;
    const n = this.bunky.length;
    const jednotky: Unit[][][] = Array.from({ length: n }, () =>
      Array.from({ length: POCET_USEKU }, () => []),
    );
    for (const u of this.state.units) {
      if (u.koridor === null || u.druh === 'stihacka') continue;
      const usek = u.druh === 'patriot' ? POCET_USEKU - 1 : u.usek;
      (jednotky[u.koridor] as Unit[][])[usek]?.push(u);
    }
    const hrozbyPocty: number[][] = Array.from({ length: n }, () =>
      new Array<number>(POCET_USEKU).fill(0),
    );
    for (const h of hrozby) {
      const r = hrozbyPocty[h.koridor];
      if (r) r[h.usek] = (r[h.usek] as number) + 1;
    }
    // pokrytí vybrané jednotky
    const kryje = new Set<string>();
    if (vybrana && vybrana.koridor !== null) {
      const cfg = b.jednotky[vybrana.druh];
      if (cfg.dosahTyp === 'mesto') kryje.add(`${vybrana.koridor}:${POCET_USEKU - 1}`);
      else if (cfg.dosahTyp === 'useky')
        for (
          let u = vybrana.usek;
          u <= Math.min(POCET_USEKU - 1, vybrana.usek + cfg.dosah - 1);
          u++
        )
          kryje.add(`${vybrana.koridor}:${u}`);
    }
    for (let k = 0; k < n; k++) {
      for (let u = 0; u < POCET_USEKU; u++) {
        const bunka = (this.bunky[k] as HTMLElement[])[u] as HTMLElement;
        const us = (jednotky[k] as Unit[][])[u] as Unit[];
        const pocetH = (hrozbyPocty[k] as number[])[u] as number;
        const podpis = `${us.map((x) => `${x.id}${x.presun ? '!' : ''}`).join(',')}|${pocetH}|${kryje.has(`${k}:${u}`) ? 1 : 0}|${vybrana && us.includes(vybrana) ? 1 : 0}`;
        const klic = `${k}:${u}`;
        if (this.podpisy.get(klic) === podpis) continue;
        this.podpisy.set(klic, podpis);
        const j = bunka.querySelector('.bunka-jednotky') as HTMLElement;
        const h = bunka.querySelector('.bunka-hrozby') as HTMLElement;
        vyprazdni(j);
        for (const x of us) {
          const znak = el('span', { cls: ['znak', x.presun ? 'znak-presun' : ''] });
          znak.style.color = css(BARVY_JEDNOTEK[x.druh]);
          znak.appendChild(ikonaJednotky(x.druh, 16));
          if (vybrana && x.id === vybrana.id) znak.classList.add('znak-vybrany');
          j.appendChild(znak);
        }
        h.textContent = pocetH > 0 ? String(pocetH) : '';
        bunka.classList.toggle('s-hrozbou', pocetH > 0);
        bunka.classList.toggle('kryte', kryje.has(klic));
      }
    }
    // označení řádku s baterií Patriot
    for (let k = 0; k < n; k++) {
      const maPatriot = this.state.units.some((x) => x.druh === 'patriot' && x.koridor === k);
      (this.nazvyRadku[k] as HTMLElement).classList.toggle('s-patriot', maPatriot);
    }
  }
}

/** Čip jednotky: ikona a poloha ve tvaru „koridor·úsek“. */
export function cipJednotky(u: Unit, vybrana: boolean, naKlik: () => void): HTMLButtonElement {
  const poloha =
    u.koridor === null
      ? '–'
      : u.druh === 'patriot'
        ? `${u.koridor + 1}`
        : `${u.koridor + 1}·${u.usek + 1}`;
  const c = el('button', {
    cls: ['cip', vybrana ? 'cip-vybrany' : ''],
    attrs: {
      type: 'button',
      'data-unit': u.id,
      'aria-pressed': vybrana ? 'true' : 'false',
      'aria-label': `${nazevJednotky(u.druh)} ${poloha}`,
    },
    on: { click: () => naKlik() },
  });
  const ik = el('span', { cls: 'cip-ikona' });
  ik.style.color = css(BARVY_JEDNOTEK[u.druh]);
  const silueta = ikonaJednotky(u.druh, 22);
  ik.appendChild(silueta);
  void import('../svet/prohlizec').then(({ Prohlizec }) => {
    const p = ik.isConnected ? Prohlizec.ziskej() : null;
    if (p) ik.replaceChildren(p.nahled(u.druh === 'zachytne' ? 'zachytnyDron' : u.druh, 38));
  });
  c.appendChild(ik);
  c.appendChild(el('span', { cls: 'cip-poloha', text: poloha }));
  return c;
}

/** Plovoucí kopie ikony při tažení. */
export function duch(druh: DruhJednotky): HTMLElement {
  const d = el('div', { cls: 'duch' });
  d.style.color = css(BARVY_JEDNOTEK[druh]);
  d.appendChild(ikonaJednotky(druh, 28));
  document.body.appendChild(d);
  return d;
}
