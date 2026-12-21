// Společné pomůcky obrazovek: názvy z překladů, jednoduché bloky.

import { preklad, t } from '../../i18n';
import { ucinnost } from '../../sim';
import type { DruhHrozby, DruhJednotky, GameState } from '../../sim';
import { el, svg } from '../dom';
import { BARVY_JEDNOTEK, css, ikonaJednotky } from '../ikony';
import type { DruhModelu } from '../svet/modely';
import { povel } from '../zvuk/hlas';
import { zvuk } from '../zvuk/zvuk';
import type { Ukol } from '../ukol';
import { MESTA } from '../mapa/geometrie';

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

/** Krátký název jednotky pro záložky a tlačítka. */
export function nazevKratky(druh: DruhJednotky): string {
  return t(`kratce.${druh}`);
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

/** Co jednotka umí: k čemu je a jaká je šance na zásah podle balance.json. */
export function kartaJednotky(state: GameState, druh: DruhJednotky): HTMLElement {
  const b = state.balance;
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
    modelHost(
      druh === 'zachytne' ? 'zachytnyDron' : druh,
      ikonaJednotky(druh, 60),
      css(BARVY_JEDNOTEK[druh]),
    ),
    el(
      'div',
      { cls: 'info-hlava' },
      el(
        'div',
        {},
        el('strong', { text: nazevJednotky(druh) }),
        el('p', { text: t(`role.${druh}`) }),
      ),
    ),
    el('p', { cls: 'info-radek', text: t('rozmisteni.sance') }),
    sance,
  );
}

/** Otočný 3D model. Než se načte, nebo když 3D nejde, je na jeho místě silueta. */
export function modelHost(druh: DruhModelu, zaloha: Element, barva: string): HTMLElement {
  const host = el('div', { cls: 'model-host' }, zaloha);
  host.style.color = barva;
  void import('../svet/prohlizec').then(({ Prohlizec }) => {
    const p = host.isConnected ? Prohlizec.ziskej() : null;
    if (!p) return;
    p.ukaz(druh, host);
    zaloha.remove();
  });
  return host;
}

/** Tlačítko zapnutí a vypnutí zvuku. */
export function tlZvuk(): HTMLButtonElement {
  const vlny = svg('path', {
    d: 'M15 8.5a5 5 0 0 1 0 7M17.8 5.7a9 9 0 0 1 0 12.6',
    fill: 'none',
    stroke: 'currentColor',
    'stroke-width': '2',
    'stroke-linecap': 'round',
  });
  const skrt = svg('path', {
    d: 'M15 9l6 6M21 9l-6 6',
    stroke: 'currentColor',
    'stroke-width': '2',
    'stroke-linecap': 'round',
  });
  const ikona = svg(
    'svg',
    { viewBox: '0 0 24 24', width: '22', height: '22', 'aria-hidden': 'true' },
    svg('path', { d: 'M3 9v6h4l5 4V5L7 9z', fill: 'currentColor' }),
    vlny,
    skrt,
  );
  const tl = el('button', { cls: 'tl tl-druhotne tl-zvuk', attrs: { type: 'button' } }, ikona);
  const obnov = (): void => {
    vlny.style.display = zvuk.zapnuto ? '' : 'none';
    skrt.style.display = zvuk.zapnuto ? 'none' : '';
    tl.setAttribute('aria-label', t(zvuk.zapnuto ? 'zvuk.vypnout' : 'zvuk.zapnout'));
  };
  tl.addEventListener('click', () => {
    zvuk.nastav(!zvuk.zapnuto);
    obnov();
  });
  obnov();
  return tl;
}

/** Která nahraná hláška patří ke kterému pokynu. */
const HLASKA_UKOLU: Record<string, string> = {
  patriot: 'balistika',
  patriotNabiji: 'nabiji',
  bezPatriotu: 'bezpatriotu',
  nasvit: 'nasvit',
  strili: 'strili',
  stihacka: 'strela',
  stihackyPomoc: 'hodne',
  presun: 'presun',
  cekej: 'kontakt',
  strelecMir: 'zamer',
  strelecPal: 'pal',
  strelecPrazdno: 'cisto',
  nakup: 'nakup',
  zaloha: 'zaloha',
  zacni: 'zacni',
};

/** Jeden velký pokyn, co teď udělat. Důležité pokyny hra i řekne. */
export class PruhUkolu {
  readonly koren = el('p', { cls: 'ukol', attrs: { role: 'status', 'aria-live': 'polite' } });
  private podpis = '';
  private readonly receno = new Map<string, number>();

  ukaz(u: Ukol, mluvit: boolean): void {
    const podpis = `${u.klic}|${u.koridor}`;
    if (podpis === this.podpis) return;
    this.podpis = podpis;
    const text = t(`ukol.${u.klic}`, u.koridor === null ? {} : { mesto: nazevMesta(u.koridor) });
    this.koren.textContent = text;
    this.koren.dataset['uroven'] = u.uroven;
    // každý pokyn zazní nahlas nejvýš dvakrát, poplach pokaždé
    const n = this.receno.get(u.klic) ?? 0;
    if (!mluvit) return;
    if ((u.uroven === 'klid' && n > 0) || (u.uroven === 'akce' && n > 1)) {
      // pokyn už hráč zná, stačí zakřičet jméno města
      if (u.uroven === 'akce' && u.koridor !== null) povel(null, 0, { mesto: u.koridor });
      return;
    }
    this.receno.set(u.klic, n + 1);
    const naleh = u.uroven === 'poplach' ? 2 : 1;
    povel(HLASKA_UKOLU[u.klic] ?? null, naleh, {
      mesto: u.uroven === 'klid' ? null : u.koridor,
      odstup: 2500,
    });
  }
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
    tlZvuk(),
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
