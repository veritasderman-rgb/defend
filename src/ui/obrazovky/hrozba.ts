// Pocit ohrožení v noci: obrazovka poplachu, otřes po dopadu, rudý okraj podle blízkosti cílů
// a krátké zprávy z měst. Nic z toho nemění průběh hry.

import { t } from '../../i18n';
import type { BojovaUdalost, GameState, VisibleThreat } from '../../sim';
import { el } from '../dom';
import { POCET_USEKU } from '../mapa/geometrie';
import { zvuk } from '../zvuk/zvuk';
import { nazevMesta } from './spolecne';

const POPLACH_MS = 4200;
const DEPESE_MS = 6500;
const ODSTUP_MS = 8000;
/** kdy ve třetinách noci zazní zpráva z krytu, když se zrovna nic neděje */
const KRYT = [0.22, 0.5, 0.78];

/** Celoobrazovkové vyhlášení poplachu. Samo zmizí, klepnutím hned. */
export function obrazovkaPoplachu(noc: number): HTMLElement {
  const e = el(
    'div',
    { cls: 'poplach', attrs: { role: 'status' }, on: { click: () => e.remove() } },
    el('strong', { text: t('poplach.nadpis') }),
    el('p', { text: t(`poplach.n${noc}`) }),
  );
  setTimeout(() => e.remove(), POPLACH_MS);
  return e;
}

export class Ohrozeni {
  readonly okraj = el('div', { cls: 'okraj-hrozby', attrs: { 'aria-hidden': 'true' } });
  readonly depese = el('p', { cls: 'depese', attrs: { role: 'status', 'aria-live': 'polite' } });
  private zobrazenoOd = -Infinity;
  private kryt = 0;
  private readonly poradi = { obytna: 0, energie: 0, kryt: 0 };
  private sila = -1;

  constructor(
    private readonly s: GameState,
    private readonly host: HTMLElement,
    private readonly naZpravu: (text: string) => void,
  ) {
    // po načtení stránky uprostřed kampaně začne každá noc jinou zprávou
    const n = s.night - 1;
    this.poradi = { obytna: n, energie: n, kryt: n };
  }

  private zprava(druh: 'obytna' | 'energie' | 'kryt', koridor: number, cas: number): void {
    const n = (this.poradi[druh]++ % 3) + 1;
    this.depese.textContent = t(`hlaseni.${druh}${n}`, { mesto: nazevMesta(koridor) });
    this.depese.dataset['druh'] = druh;
    this.zobrazenoOd = cas;
    this.naZpravu(this.depese.textContent);
  }

  aktualizuj(videne: VisibleThreat[], nove: BojovaUdalost[], cas: number): void {
    const b = this.s.balance;
    for (const u of nove) {
      if (u.typ !== 'dopad' || b.hrozby[u.druh].skoda <= 0) continue;
      this.otres(u.druh === 'balisticka' || u.druh === 'plocha');
      if (cas - this.zobrazenoOd > ODSTUP_MS)
        this.zprava(u.cil === 'obytna' ? 'obytna' : 'energie', u.koridor, cas);
    }
    const dalsi = KRYT[this.kryt];
    if (dalsi !== undefined && this.s.time / b.casovani.delkaNoci > dalsi) {
      this.kryt++;
      const nej = [...videne].sort((x, y) => y.poloha - x.poloha)[0];
      if (nej && cas - this.zobrazenoOd > ODSTUP_MS) this.zprava('kryt', nej.koridor, cas);
    }
    if (this.depese.textContent && cas - this.zobrazenoOd > DEPESE_MS) this.depese.textContent = '';

    // okraj obrazu rudne, jak se nejbližší cíl blíží k městu
    const bal = videne.some((h) => h.druh === 'balisticka');
    const nejbliz = videne.reduce(
      (m, h) => (h.odhalenaNavnada ? m : Math.max(m, h.poloha / POCET_USEKU)),
      0,
    );
    const sila = bal ? 1 : Math.round(Math.max(0, (nejbliz - 0.55) / 0.45) * 14) / 20;
    if (sila !== this.sila) {
      this.sila = sila;
      this.okraj.style.opacity = String(sila);
    }
    this.okraj.classList.toggle('bije', bal);
  }

  private otres(silny: boolean): void {
    // telefon při dopadu krátce zavibruje, kdo má zvuk nebo pohyb vypnutý, má klid
    if (zvuk.zapnuto && !window.matchMedia('(prefers-reduced-motion: reduce)').matches)
      navigator.vibrate?.(silny ? [90, 50, 160] : 70);
    this.host.classList.remove('otres', 'otres-silny');
    // vynucené přepočítání, aby animace začala znovu i při dopadech těsně po sobě
    void this.host.offsetWidth;
    this.host.classList.add(silny ? 'otres-silny' : 'otres');
  }

  uklid(): void {
    this.host.classList.remove('otres', 'otres-silny');
    this.okraj.remove();
  }
}
