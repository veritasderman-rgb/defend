// Seznam šesti měst: jeden řádek na město, bez čísel koridorů a úseků.
// V rozmístění se jednotky přidávají tlačítky + a −, v noci řádek ukazuje, jak blízko jsou drony.

import { t } from '../../i18n';
import { podilyKoridoru } from '../../sim';
import type { DruhJednotky, GameState, Unit, VisibleThreat } from '../../sim';
import { el, vyprazdni } from '../dom';
import { BARVY_JEDNOTEK, css, ikonaJednotky } from '../ikony';
import { POCET_USEKU } from '../mapa/geometrie';
import { nazevJednotky, nazevMesta } from './spolecne';
import { znackaKlavesy } from '../znacka';

const PORADI: DruhJednotky[] = ['mobilni', 'zachytne', 'protidronove', 'stredni', 'reb', 'patriot'];

/** Jak silný útok na město rozvědka čeká: 3 = hlavní směr, 1 = nejslabší. */
export function silaUtoku(s: GameState, koridor: number): 1 | 2 | 3 {
  if (s.brief.hlavniSmery.includes(koridor as (typeof s.brief.hlavniSmery)[number])) return 3;
  const vedlejsi = podilyKoridoru(s.balance, s.brief.hlavniSmery).filter(
    (_, k) => !s.brief.hlavniSmery.includes(k as (typeof s.brief.hlavniSmery)[number]),
  );
  const prumer = vedlejsi.reduce((a, x) => a + x, 0) / vedlejsi.length;
  const podil = podilyKoridoru(s.balance, s.brief.hlavniSmery)[koridor] as number;
  return podil >= prumer ? 2 : 1;
}

/** Města seřazená od nejohroženějšího. */
export function podleHrozby(s: GameState): number[] {
  const podily = podilyKoridoru(s.balance, s.brief.hlavniSmery);
  return podily.map((_, k) => k).sort((a, b) => (podily[b] as number) - (podily[a] as number));
}

/** Ikony jednotek u města, po druzích: „ikona 2× ikona“. */
function obrana(jednotky: Unit[], zvyraznit: DruhJednotky | null): HTMLElement[] {
  return PORADI.flatMap((druh) => {
    const n = jednotky.filter((u) => u.druh === druh).length;
    if (n === 0) return [];
    const e = el('span', {
      cls: ['obrana-druh', zvyraznit === druh ? 'zv' : ''],
      attrs: { title: nazevJednotky(druh) },
    });
    e.style.color = css(BARVY_JEDNOTEK[druh]);
    for (let i = 0; i < n; i++) e.appendChild(ikonaJednotky(druh, 18));
    return [e];
  });
}

// ---------- rozmístění ----------

export interface NastaveniRozmisteni {
  pridat: (koridor: number) => void;
  ubrat: (koridor: number) => void;
}

/** Řádky měst s počítadlem pro právě vybraný druh jednotky. */
export function radkyRozmisteni(
  s: GameState,
  druh: DruhJednotky,
  nast: NastaveniRozmisteni,
): HTMLElement {
  const seznam = el('div', { cls: 'mesta', attrs: { role: 'group' } });
  for (const k of podleHrozby(s)) {
    const zde = s.units.filter((u) => u.koridor === k && u.druh !== 'stihacka');
    const n = zde.filter((u) => u.druh === druh).length;
    const sila = silaUtoku(s, k);
    const krok = (znak: string, klic: string, akce: () => void, vyp: boolean): HTMLElement =>
      el('button', {
        cls: ['tl', 'krok', znak === '+' ? 'krok-plus' : ''],
        text: znak,
        attrs: {
          type: 'button',
          'aria-label': t(klic, { jednotka: nazevJednotky(druh), mesto: nazevMesta(k) }),
          ...(vyp ? { disabled: '' } : {}),
        },
        on: { click: akce },
      });
    seznam.appendChild(
      el(
        'div',
        { cls: 'mesto', attrs: { 'data-mesto': String(k), 'data-sila': String(sila) } },
        el(
          'div',
          { cls: 'mesto-popis' },
          el(
            'span',
            { cls: 'mesto-hlava' },
            el('strong', { text: nazevMesta(k) }),
            el('span', { cls: 'mesto-sila', text: t(`rozmisteni.sila${sila}`) }),
          ),
          el(
            'span',
            { cls: 'mesto-obrana' },
            ...(zde.length > 0
              ? obrana(zde, druh)
              : [el('span', { cls: 'mesto-nic', text: t('rozmisteni.bezObrany') })]),
          ),
        ),
        el(
          'div',
          { cls: 'pocitadlo' },
          krok('−', 'rozmisteni.ubrat', () => nast.ubrat(k), n === 0),
          el('output', { text: String(n) }),
          krok('+', 'rozmisteni.pridat', () => nast.pridat(k), false),
        ),
      ),
    );
  }
  return seznam;
}

// ---------- noc ----------

/** Šest měst pod mapou: co je brání a jak blízko je nejbližší cíl. Klepnutí obslouží obrazovka. */
export class MestaNoci {
  readonly koren = el('div', { cls: 'mesta mesta-noc', attrs: { role: 'group' } });
  private readonly radky: {
    tl: HTMLButtonElement;
    obrana: HTMLElement;
    draha: HTMLElement;
    podpis: string;
  }[] = [];

  constructor(
    private readonly s: GameState,
    naMesto: (koridor: number) => void,
  ) {
    s.balance.mapa.koridory.forEach((_, k) => {
      const o = el('span', { cls: 'mesto-obrana' });
      const draha = el('span', { cls: 'draha', attrs: { 'aria-hidden': 'true' } });
      const tl = el(
        'button',
        {
          // dlouhý název (Saporischschja) se na úzký telefon vejde jen menším písmem
          cls: ['mesto', 'mesto-tl', nazevMesta(k).length > 10 ? 'dlouhy-nazev' : ''],
          attrs: { type: 'button', 'data-mesto': String(k) },
          on: { click: () => naMesto(k) },
        },
        el('strong', { text: nazevMesta(k) }),
        o,
        draha,
      );
      tl.appendChild(znackaKlavesy(tl, String(k + 1)));
      this.radky.push({ tl, obrana: o, draha, podpis: '' });
      this.koren.appendChild(tl);
    });
  }

  /** `volba` říká, která města jdou zrovna vybrat pro přesun auta; null = nic se nevybírá. */
  aktualizuj(hrozby: VisibleThreat[], volba: ((koridor: number) => boolean) | null): void {
    this.radky.forEach((r, k) => {
      const zde = this.s.units.filter((u) =>
        u.druh === 'stihacka' ? false : u.presun ? u.presun.koridor === k : u.koridor === k,
      );
      const cile = hrozby.filter((h) => h.koridor === k);
      const vyber = volba === null ? null : volba(k);
      const kroky = 20;
      const podpis = `${zde.map((u) => u.id + (u.presun ? '!' : '')).join()}|${cile
        .map((h) => `${h.druh}${Math.round((h.poloha / POCET_USEKU) * kroky)}`)
        .join()}|${vyber}`;
      if (podpis === r.podpis) return;
      r.podpis = podpis;
      r.obrana.replaceChildren(...obrana(zde, null));
      vyprazdni(r.draha);
      for (const h of cile) {
        const bod = el('i', {
          cls: [
            h.druh === 'balisticka' ? 'bod-balisticka' : '',
            h.odhalenaNavnada ? 'bod-navnada' : '',
          ],
        });
        bod.style.left = `${Math.min(97, (h.poloha / POCET_USEKU) * 100)}%`;
        r.draha.appendChild(bod);
      }
      const nejbliz = Math.max(0, ...cile.map((h) => h.poloha));
      r.tl.dataset['stav'] =
        cile.length === 0 ? 'klid' : nejbliz > POCET_USEKU / 2 ? 'blizko' : 'leti';
      r.tl.classList.toggle('vyber', vyber === true);
      r.tl.classList.toggle('nejde', vyber === false);
      r.tl.setAttribute(
        'aria-label',
        `${nazevMesta(k)}. ${t(cile.length > 0 ? 'noc.mestoCile' : 'noc.mestoKlid', { n: cile.length })}`,
      );
    });
  }
}
