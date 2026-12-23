// Rozmístění: hráč vybere druh jednotky a tlačítky + a − řekne, ke kterému městu pojede.
// Přesné místo na trase vybere hra sama.

import { preklad, t } from '../../i18n';
import {
  doplneniZalohy,
  doporuceneRozmisteni,
  doporucenyNakup,
  obvyklyUsek,
  vzletyNoci,
} from '../../sim';
import type { DruhJednotky, DruhNakupu, Unit } from '../../sim';
import { el, tlacitko, vyprazdni } from '../dom';
import { BARVY_JEDNOTEK, css, ikonaJednotky } from '../ikony';
import type { MapaView } from '../mapa/mapa';
import type { Ridic, Uklid } from '../ridic';
import { ukolRozmisteni } from '../ukol';
import { jednaZ, povel } from '../zvuk/hlas';
import { zvuk } from '../zvuk/zvuk';
import { podleHrozby, radkyRozmisteni } from './mesta';
import { PruhUkolu, horniLista, karta, kartaJednotky, nazevKratky, nazevMesta } from './spolecne';

const DAVKY = [1, 5];
const PORADI: DruhJednotky[] = [
  'mobilni',
  'zachytne',
  'protidronove',
  'stredni',
  'reb',
  'patriot',
  'stihacka',
];

export function rozmisteniObrazovka(r: Ridic): Uklid {
  const s = r.stav;
  const b = s.balance;
  let druh: DruhJednotky = 'mobilni';
  let zruseno = false;
  let mapa: MapaView | null = null;
  let zpetKamery = 0;
  const dolary = (n: number): string => preklad().dolary(n);

  const lista = el('div');
  r.horni.appendChild(lista);
  const zalozky = el('div', { cls: 'zalozky', attrs: { role: 'tablist' } });
  const role = el('p', { cls: 'zalozka-role' });
  const zaloha = el('p', { cls: 'zaloha', attrs: { role: 'status', 'aria-live': 'polite' } });
  const mesta = el('div');
  const coUmi = el('details', { cls: 'co-umi' }, el('summary', { text: t('rozmisteni.coUmi') }));
  const umiObsah = el('div');
  coUmi.appendChild(umiObsah);
  coUmi.addEventListener('toggle', () => ukazCoUmi());
  const nakup = el('div', { cls: 'nakup' });
  const zasoby = el('p', { cls: 'zasoby-radek' });
  const varovani = el('p', {
    cls: ['upozorneni', 'skryto'],
    text: t('rozmisteni.bezMunice'),
    attrs: { role: 'status' },
  });
  const pruh = new PruhUkolu();
  const startTl = tlacitko(t('rozmisteni.start'), () => start(), 'tl-hlavni tl-velke tl-lepkavy');

  const vZaloze = (d: DruhJednotky): Unit[] =>
    s.units.filter((u) => u.druh === d && u.koridor === null);
  const uMesta = (d: DruhJednotky, k: number): Unit[] =>
    s.units.filter((u) => u.druh === d && u.koridor === k);

  function start(): void {
    // co zůstalo v záloze, vyrazí samo tam, kde je to nejvíc potřeba
    for (const m of doplneniZalohy(s)) r.poslat({ typ: 'rozmistit', ...m });
    r.poslat({ typ: 'zacitNoc' });
    r.poFazi();
  }

  /** Rozmístí jednotky podle brífinku a koupí rozumnou dávku munice. */
  function pripravit(): void {
    for (const m of doporuceneRozmisteni(s)) r.poslat({ typ: 'rozmistit', ...m });
    const n = doporucenyNakup(s);
    for (const d of ['protidronove', 'zachytne'] as const)
      if (n[d] > 0) r.poslat({ typ: 'koupit', druh: d, pocetZasahu: n[d] });
    zvuk.hraj('umisteni');
    povel('napozici', 0, { odstup: 1500 });
    obnov();
    zaloha.textContent = t('rozmisteni.pripraveno');
  }

  /** Kamera na chvíli ukáže město, kterého se změna týká. */
  function ukazMesto(k: number): void {
    if (!mapa) return;
    window.clearTimeout(zpetKamery);
    mapa.soustred(k, true);
    zpetKamery = window.setTimeout(() => mapa?.soustred(null, true), 2200);
  }

  function pridat(k: number): void {
    if (druh === 'stihacka') return;
    let u = vZaloze(druh)[0];
    let odkud: number | null = null;
    if (!u) {
      // záloha je prázdná: jednotka přijede z nejméně ohroženého města, kde nějaká stojí
      odkud =
        (podleHrozby(s)
          .reverse()
          .find((x) => x !== k && uMesta(druh, x).length > 0) as number | undefined) ?? null;
      if (odkud !== null) u = uMesta(druh, odkud)[0];
    }
    const res = u
      ? r.poslat({ typ: 'rozmistit', unitId: u.id, koridor: k, usek: obvyklyUsek(s, druh) })
      : null;
    if (!res?.ok) {
      zvuk.hraj('chyba');
      return;
    }
    zvuk.hraj('umisteni', { pan: mapa?.panorama(k, 3) ?? 0 });
    povel(jednaZ('vyrazime', 'provedu', 'napozici'), 0, { odstup: 4000 });
    ukazMesto(k);
    obnov();
    if (odkud !== null)
      zaloha.textContent = t('rozmisteni.presun', {
        odkud: nazevMesta(odkud),
        kam: nazevMesta(k),
      });
  }

  function ubrat(k: number): void {
    const u = uMesta(druh, k)[0];
    if (!u || !r.poslat({ typ: 'stahnout', unitId: u.id }).ok) return;
    zvuk.hraj('vyber');
    povel('stahujeme', 0, { odstup: 5000 });
    ukazMesto(k);
    obnov();
  }

  function koupit(d: DruhNakupu, n: number): void {
    const res = r.poslat({ typ: 'koupit', druh: d, pocetZasahu: n });
    zvuk.hraj(res.ok ? 'nakup' : 'chyba');
    if (res.ok) povel('nalozeno', 0, { odstup: 7000 });
    obnov();
  }

  // ---------- vykreslení ----------

  const zalozkaTl = new Map<DruhJednotky, { tl: HTMLButtonElement; pocet: HTMLElement }>();
  for (const d of PORADI) {
    const ik = el('span', { cls: 'zalozka-ikona' });
    ik.style.color = css(BARVY_JEDNOTEK[d]);
    ik.appendChild(ikonaJednotky(d, 30));
    void import('../svet/prohlizec').then(({ Prohlizec }) => {
      const p = ik.isConnected ? Prohlizec.ziskej() : null;
      if (p) ik.replaceChildren(p.nahled(d === 'zachytne' ? 'zachytnyDron' : d, 52));
    });
    const pocet = el('span', { cls: 'zalozka-pocet' });
    const tl = el(
      'button',
      {
        cls: 'zalozka',
        attrs: { type: 'button', role: 'tab', 'data-druh': d },
        on: {
          click: () => {
            druh = d;
            zaloha.textContent = '';
            obnov();
            tl.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
          },
        },
      },
      ik,
      el('span', { cls: 'zalozka-nazev', text: nazevKratky(d) }),
      pocet,
    );
    zalozkaTl.set(d, { tl, pocet });
    zalozky.appendChild(tl);
  }

  function ukazCoUmi(): void {
    if (coUmi.open) umiObsah.replaceChildren(kartaJednotky(s, druh));
    else vyprazdni(umiObsah);
  }

  function obnovNakup(): void {
    vyprazdni(nakup);
    for (const d of ['zachytne', 'protidronove'] as DruhNakupu[]) {
      const cena = b.jednotky[d].cenaZasahu;
      const tl = el('div', { cls: 'nakup-tl' });
      for (const n of DAVKY)
        tl.appendChild(
          tlacitko(
            `+${n}`,
            () => koupit(d, n),
            'tl-druhotne',
            s.budget < n * cena ? { disabled: '' } : {},
          ),
        );
      nakup.appendChild(
        el(
          'div',
          { cls: 'nakup-radek' },
          el(
            'div',
            { cls: 'nakup-popis' },
            el('strong', { text: t(`rozmisteni.${d}`, { cena: dolary(cena) }) }),
            el('span', { text: t('rozmisteni.naSklade', { n: s.stock[d] }) }),
          ),
          tl,
        ),
      );
    }
  }

  let ukazanyDruh: DruhJednotky | null = null;
  function obnov(): void {
    if (zruseno) return;
    vyprazdni(lista);
    lista.appendChild(horniLista(t('rozmisteni.nadpis'), s.budget));
    obnovNakup();
    zasoby.textContent = t('rozmisteni.zasobyPomoc', {
      stredni: s.stock.stredni,
      patriot: s.stock.patriot,
    });
    for (const [d, z] of zalozkaTl) {
      const n = vZaloze(d).length;
      z.tl.setAttribute('aria-selected', String(d === druh));
      z.pocet.textContent = d !== 'stihacka' && n > 0 ? preklad().cislo(n) : '';
      z.pocet.classList.toggle('skryto', d === 'stihacka' || n === 0);
    }
    const vzletu = vzletyNoci(b, s.night);
    role.textContent =
      druh === 'stihacka' && vzletu === 0
        ? t('rozmisteni.letkaDnesNe')
        : t(`role.${druh}`, { vzletu, cilu: b.jednotky.stihacka.ciluNaVzlet ?? 0 });
    const n = vZaloze(druh).length;
    zaloha.classList.toggle('ceka', n > 0);
    zaloha.textContent =
      druh === 'stihacka' ? '' : n > 0 ? t('rozmisteni.vZaloze', { n }) : t('rozmisteni.vsePryc');
    mesta.replaceChildren(
      ...(druh === 'stihacka' ? [] : [radkyRozmisteni(s, druh, { pridat, ubrat })]),
    );
    if (ukazanyDruh !== druh) {
      ukazanyDruh = druh;
      ukazCoUmi();
    }
    varovani.classList.toggle('skryto', s.stock.zachytne > 0);
    const u = ukolRozmisteni(s);
    pruh.ukaz(u, true);
    nakup.classList.toggle('zv', u.prvek === 'nakup');
    startTl.classList.toggle('pulzuje', u.prvek === 'start');
  }

  r.nadMapou.append(pruh.koren);
  r.obsah.append(
    tlacitko(t('rozmisteni.pripravit'), pripravit, 'tl-druhotne tl-velke tl-pripravit'),
    karta(
      el('h2', { text: t('rozmisteni.jednotky') }),
      el('p', { cls: 'poznamka', text: t('rozmisteni.napoveda') }),
      zalozky,
      role,
      zaloha,
      mesta,
      coUmi,
    ),
    karta(
      el('h2', { text: t('rozmisteni.koupit') }),
      nakup,
      varovani,
      zasoby,
      el('p', { cls: 'poznamka', text: t('rozmisteni.nelzeKoupit') }),
    ),
    startTl,
  );

  let raf = 0;
  void r.zajistiMapu().then((m) => {
    if (zruseno || !m) return;
    mapa = m;
    r.zobrazMapu(true);
    // klepnutí na město na mapě pošle vybranou jednotku rovnou tam
    m.naKlepnuti = (cx, cy) => {
      const k = m.mestoPod(cx, cy);
      if (k === null || druh === 'stihacka') return false;
      pridat(k);
      return true;
    };
    const smyc = (cas: number): void => {
      m.vykresli({
        state: s,
        vybranaJednotka: null,
        vybranaHrozba: null,
        zvyraznit: s.brief.hlavniSmery,
        zobrazHrozby: false,
        cas,
      });
      raf = requestAnimationFrame(smyc);
    };
    raf = requestAnimationFrame(smyc);
  });
  povel('rozmistit', 1);
  obnov();

  return () => {
    zruseno = true;
    window.clearTimeout(zpetKamery);
    cancelAnimationFrame(raf);
  };
}
