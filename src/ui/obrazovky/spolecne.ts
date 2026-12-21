// Společné pomůcky obrazovek: názvy z překladů, jednoduché bloky.

import { preklad, t } from '../../i18n';
import { ucinnost } from '../../sim';
import type { DruhHrozby, DruhJednotky, GameState } from '../../sim';
import { el } from '../dom';
import { BARVY_JEDNOTEK, css, ikonaJednotky } from '../ikony';
import { MESTA, POCET_USEKU } from '../mapa/geometrie';

const KLIC_JEDNOTKY: Record<DruhJednotky, string> = {
  mobilni: 'jednotky.mobilni',
  zachytne: 'jednotky.zachytne',
  protidronove: 'jednotky.protidronove',
  reb: 'jednotky.reb',
  stredni: 'jednotky.stredni',
  stihacka: 'jednotky.stihacky',
  patriot: 'jednotky.patriot',
};

export function nazevJednotky(druh: DruhJednotky): string {
  return t(KLIC_JEDNOTKY[druh]);
}

export function nazevHrozby(druh: DruhHrozby): string {
  return t(`hrozby.${druh}`);
}

export function nazevMesta(koridor: number): string {
  return t(`mesta.${MESTA[koridor]?.id ?? 'kyjev'}`);
}

/** Například „2 Charkov“. */
export function popisKoridoru(koridor: number): string {
  return `${koridor + 1} ${nazevMesta(koridor)}`;
}

export function nazevSmeru(state: GameState, koridor: number): string {
  const id = state.balance.mapa.koridory[koridor]?.id ?? 'sever';
  return t(`koridory.${id}`);
}

/** Například „Severovýchod (Charkov)“. */
export function smerSMestem(state: GameState, koridor: number): string {
  return `${nazevSmeru(state, koridor)} (${nazevMesta(koridor)})`;
}

export function karta(...deti: (Node | string | null | false | undefined)[]): HTMLElement {
  return el('section', { cls: 'karta' }, ...deti);
}

export function odstavec(text: string, cls = ''): HTMLElement {
  return el('p', { cls, text });
}

export function procento(a: number, b: number): number {
  return b <= 0 ? 100 : Math.round((100 * a) / b);
}

const HROZBY_V_KARTE: DruhHrozby[] = ['vrtulovy', 'proudovy', 'plocha', 'balisticka'];

/** Co jednotka umí: k čemu je, dosah v úsecích a šance na zásah podle balance.json. */
export function kartaJednotky(state: GameState, druh: DruhJednotky): HTMLElement {
  const b = state.balance;
  const cfg = b.jednotky[druh];
  const ikona = el('span', { cls: 'info-ikona' });
  ikona.style.color = css(BARVY_JEDNOTEK[druh]);
  ikona.appendChild(ikonaJednotky(druh, 34));
  const dosah = el('span', { cls: 'info-dosah', attrs: { 'aria-hidden': 'true' } });
  for (let i = 0; i < POCET_USEKU; i++)
    dosah.appendChild(el('i', { cls: i < cfg.dosah ? 'ano' : '' }));
  const sance = el('dl', { cls: 'info-sance' });
  const klic = druh === 'patriot' ? 'patriot2' : druh;
  for (const h of HROZBY_V_KARTE) {
    const p = ucinnost(b, klic, h);
    const pruh = el('span', { cls: 'info-pruh' }, el('i'));
    (pruh.firstElementChild as HTMLElement).style.width = `${p * 100}%`;
    sance.append(
      el('dt', { text: nazevHrozby(h) }),
      el('dd', { cls: p === 0 ? 'nula' : '' }, pruh, `${preklad().cislo(Math.round(p * 100))} %`),
    );
  }
  return el(
    'div',
    { cls: 'info' },
    el(
      'div',
      { cls: 'info-hlava' },
      ikona,
      el(
        'div',
        {},
        el('strong', { text: nazevJednotky(druh) }),
        el('p', { text: t(`role.${druh}`) }),
      ),
    ),
    druh === 'patriot'
      ? null
      : el('p', { cls: 'info-radek' }, el('span', { text: t('rozmisteni.dosah') }), dosah),
    el('p', { cls: 'info-radek', text: t('rozmisteni.sance') }),
    sance,
  );
}

/** Horní lišta pro obrazovky mimo noc: nadpis vlevo, rozpočet vpravo. */
export function horniLista(nadpis: string, rozpocet: number | null): HTMLElement {
  return el(
    'div',
    { cls: 'lista' },
    el('h1', { cls: 'lista-nadpis', text: nadpis }),
    rozpocet === null
      ? null
      : el(
          'div',
          { cls: 'lista-rozpocet' },
          el('span', { cls: 'lista-popis', text: t('rozmisteni.rozpocet') }),
          el('strong', { text: preklad().dolary(rozpocet) }),
        ),
  );
}

/** Modální okno nad obrazovkou. Zavře se tlačítkem, klávesou Escape nebo klepnutím mimo. */
export function dialog(obsah: Node[], naZavreni: () => void): HTMLElement {
  const okno = el(
    'div',
    { cls: 'dialog', attrs: { role: 'dialog', 'aria-modal': 'true' } },
    ...obsah,
  );
  const pozadi = el('div', {
    cls: 'prekryti',
    on: {
      click: (e) => {
        if (e.target === pozadi) naZavreni();
      },
      keydown: (e) => {
        if ((e as KeyboardEvent).key === 'Escape') naZavreni();
      },
    },
  });
  pozadi.appendChild(okno);
  return pozadi;
}
