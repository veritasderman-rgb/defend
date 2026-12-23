// Řídicí vrstva rozhraní: drží stav hry, přepíná obrazovky podle fáze a ukládá hru.

import { JAZYKY, nastavJazyk, preklad, t, type Jazyk } from '../i18n';
import { command, createGame, vychoziBalance } from '../sim';
import type { Command, CommandResult, GameState } from '../sim';
import { el, vyprazdni } from './dom';
import type { MapaView } from './mapa/mapa';
import { MESTA } from './mapa/geometrie';
import { udalost } from './mereni';
import { brifinkObrazovka } from './obrazovky/brifink';
import { konecObrazovka } from './obrazovky/konec';
import { nocObrazovka } from './obrazovky/noc';
import { odvetaObrazovka } from './obrazovky/odveta';
import { ranoObrazovka } from './obrazovky/rano';
import { rozmisteniObrazovka } from './obrazovky/rozmisteni';
import { odkazSbirky } from './obrazovky/sbirka';
import { stranka, type DruhStranky } from './obrazovky/stranky';
import { uvodObrazovka } from './obrazovky/uvod';
import { nacti, smaz, uloz } from './uloziste';
import { mlc, povel } from './zvuk/hlas';
import { zvuk } from './zvuk/zvuk';

export type Uklid = (() => void) | void;

function novySeed(): number {
  try {
    const a = new Uint32Array(1);
    crypto.getRandomValues(a);
    return a[0] as number;
  } catch {
    return (Math.floor(performance.now() * 1000) ^ (Date.now() & 0xffffffff)) >>> 0;
  }
}

export class Ridic {
  stav!: GameState;
  uvod = true;
  mapa: MapaView | null = null;
  readonly okno: HTMLElement;
  readonly horni: HTMLElement;
  readonly mapaHost: HTMLElement;
  readonly obsah: HTMLElement;
  /** vrstva nad mapou: hlášky, rozkazy a poplach; na telefonu drží u spodního okraje */
  readonly dok: HTMLElement;
  readonly nadMapou: HTMLElement;
  readonly paticka: HTMLElement;
  private uklid: Uklid = undefined;
  private konecOhlasen = false;
  private mapaSlib: Promise<MapaView | null> | null = null;
  private prekryti: HTMLElement | null = null;

  constructor(readonly koren: HTMLElement) {
    this.okno = el('div', { cls: 'okno' });
    this.horni = el('header', { cls: 'horni' });
    this.mapaHost = el('div', { cls: ['mapa-host', 'skryto'] });
    this.dok = el('div', { cls: 'dok' });
    this.nadMapou = el('div', { cls: 'nad-mapou' });
    this.mapaHost.append(this.nadMapou);
    this.obsah = el('main', { cls: 'obsah', attrs: { id: 'obsah' } });
    this.paticka = el('footer', { cls: 'paticka' });
    this.okno.append(this.horni, this.mapaHost, this.obsah, this.paticka, this.dok);
    koren.appendChild(this.okno);
    // zvuk smí začít až po dotyku; každé tlačítko krátce klapne
    const odemkni = (): void => zvuk.odemkni();
    document.addEventListener('pointerdown', odemkni);
    document.addEventListener('keydown', odemkni);
    document.addEventListener('click', (e) => {
      odemkni();
      if ((e.target as Element | null)?.closest('button')) zvuk.hraj('klik');
    });
  }

  /** Spustí aplikaci: úvodní obrazovka, případně s nabídkou pokračování. */
  spust(): void {
    this.uvod = true;
    this.zobraz();
  }

  hasUlozenou(): boolean {
    const s = nacti(vychoziBalance);
    return s !== null;
  }

  novaHra(): void {
    smaz();
    this.stav = createGame(novySeed(), vychoziBalance);
    this.mapa?.vycistiEfekty();
    this.konecOhlasen = false;
    this.uvod = false;
    udalost('start');
    uloz(this.stav);
    this.zobraz();
  }

  pokracovat(): void {
    const s = nacti(vychoziBalance);
    if (!s) {
      this.novaHra();
      return;
    }
    this.stav = s;
    this.konecOhlasen = s.phase === 'konec' || s.phase === 'odveta';
    this.uvod = false;
    try {
      this.zobraz();
    } catch {
      // Uložení prošlo ověřením, ale obrazovka z něj nejde postavit. Zahodit ho, aby se
      // chyba neopakovala po každém obnovení stránky, a začít novou hru.
      this.novaHra();
    }
  }

  /** Zpět na úvodní obrazovku (např. po Hrát znovu). */
  naUvod(): void {
    this.uvod = true;
    this.zobraz();
  }

  /** Pošle příkaz simulaci. Ve fázi rozmístění se po každém příkazu hra uloží. */
  poslat(cmd: Command): CommandResult {
    const r = command(this.stav, cmd);
    if (r.ok && (this.stav.phase === 'rozmisteni' || this.stav.phase === 'rano')) uloz(this.stav);
    return r;
  }

  /** Volá obrazovka, když se změnila fáze simulace (noc skončila, příkaz přepnul fázi). */
  poFazi(): void {
    const s = this.stav;
    if (s.phase === 'rano') udalost('noc_dokoncena', { noc: s.night });
    if ((s.phase === 'konec' || s.phase === 'odveta') && s.ending && !this.konecOhlasen) {
      this.konecOhlasen = true;
      udalost('konec', { typ: s.ending });
    }
    uloz(s);
    this.zobraz();
  }

  /** Vytvoří 3D plátno. Vrátí null, když ho prohlížeč nezvládne; hra pak jede přes tabulku. */
  async zajistiMapu(): Promise<MapaView | null> {
    if (this.mapa) return this.mapa;
    this.mapaSlib ??= import('./mapa/mapa')
      .then(async (m) => {
        this.mapaHost.classList.remove('skryto');
        this.mapa = await m.MapaView.vytvor(this.mapaHost);
        return this.mapa;
      })
      .catch(() => null);
    const v = await this.mapaSlib;
    // bez 3D zůstane z mapy jen pruh s pokyny a rozkazy, ne prázdná plocha
    this.koren.classList.toggle('bez-3d', v === null);
    this.popiskyMapy();
    return v;
  }

  popiskyMapy(): void {
    this.mapa?.nastavPopisky({ mesta: MESTA.map((m) => t(`mesta.${m.id}`)) }, t('noc.celaMapa'));
  }

  zobrazMapu(zap: boolean): void {
    this.mapaHost.classList.toggle('skryto', !zap);
    this.okno.classList.toggle('s-mapou', zap);
  }

  async zmenJazyk(j: Jazyk): Promise<void> {
    await nastavJazyk(j, true);
    zvuk.zmenaJazyka();
    this.popiskyMapy();
    this.zobraz();
  }

  otevriStranku(druh: DruhStranky): void {
    this.zavriStranku();
    const p = stranka(this, druh, () => this.zavriStranku());
    this.prekryti = p;
    this.koren.appendChild(p);
    (p.querySelector('button') as HTMLElement | null)?.focus();
  }

  zavriStranku(): void {
    this.prekryti?.remove();
    this.prekryti = null;
  }

  /** Vybere obrazovku podle fáze a vyčistí předchozí. */
  zobraz(): void {
    this.zavriStranku();
    if (typeof this.uklid === 'function') this.uklid();
    this.uklid = undefined;
    zvuk.ticho();
    mlc();
    if (this.mapa) {
      this.mapa.naKlepnuti = null;
      this.mapa.zemniRezim(false);
      this.mapa.soustred(null, true);
    }
    vyprazdni(this.horni);
    vyprazdni(this.obsah);
    vyprazdni(this.dok);
    vyprazdni(this.nadMapou);
    this.okno.className = 'okno';
    this.obsah.scrollTop = 0;
    // na telefonu se posouvá celá stránka; nová obrazovka začíná vždy nahoře
    window.scrollTo(0, 0);
    this.postavPatici();
    document.title = t('hra.nazev');
    let faze: string;
    if (this.uvod) faze = 'uvod';
    else faze = this.stav.phase;
    this.okno.classList.add(`faze-${faze}`);
    // příprava má pochod, noc si poplach pustí sama, ráno je ticho
    zvuk.hudba(faze === 'rano' || faze === 'konec' ? null : 'priprava');
    if (faze === 'rano') povel('konec', 1, { odstup: 0 });
    switch (faze) {
      case 'uvod':
        this.uklid = uvodObrazovka(this);
        break;
      case 'brifink':
        this.uklid = brifinkObrazovka(this);
        break;
      case 'rozmisteni':
        this.uklid = rozmisteniObrazovka(this);
        break;
      case 'noc':
        this.uklid = nocObrazovka(this);
        break;
      case 'rano':
        this.uklid = ranoObrazovka(this);
        break;
      case 'odveta':
        this.uklid = odvetaObrazovka(this);
        break;
      default:
        this.zobrazMapu(false);
        this.uklid = konecObrazovka(this);
    }
  }

  private postavPatici(): void {
    vyprazdni(this.paticka);
    const aktualni = preklad().jazyk;
    const vyber = el('select', {
      cls: 'vyber-jazyka',
      attrs: { 'aria-label': t('obecne.jazyk'), id: 'vyber-jazyka' },
      on: {
        change: (e) => {
          const hodnota = (e.target as HTMLSelectElement).value;
          const j = JAZYKY.find((x) => x === hodnota);
          if (j) void this.zmenJazyk(j);
        },
      },
    });
    for (const j of JAZYKY) {
      const o = el('option', { text: t(`jazyk.${j}`), attrs: { value: j } });
      if (j === aktualni) o.selected = true;
      vyber.appendChild(o);
    }
    const odkaz = odkazSbirky('paticka');
    if (odkaz) this.paticka.append(odkaz);
    this.paticka.append(
      el('button', {
        cls: 'odkaz-tl',
        text: t('zjednoduseni.nadpis'),
        attrs: { type: 'button' },
        on: { click: () => this.otevriStranku('zjednoduseni') },
      }),
      el('button', {
        cls: 'odkaz-tl',
        text: t('zjednoduseni.cisla'),
        attrs: { type: 'button' },
        on: { click: () => this.otevriStranku('zdroje') },
      }),
      vyber,
    );
  }
}
