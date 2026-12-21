import { preklad, t } from '../../i18n';
import type { DruhJednotky, DruhNakupu, Unit } from '../../sim';
import { el, tlacitko, vyprazdni } from '../dom';
import type { Ridic, Uklid } from '../ridic';
import { povolPretahovani } from './pretahovani';
import { horniLista, karta, kartaJednotky, nazevJednotky, nazevMesta } from './spolecne';
import { Tabulka, cipJednotky } from './tabulka';

const DAVKY = [1, 5];
const PORADI: DruhJednotky[] = ['mobilni', 'zachytne', 'protidronove', 'stredni', 'reb', 'patriot'];

export function rozmisteniObrazovka(r: Ridic): Uklid {
  const s = r.stav;
  const b = s.balance;
  let vybrana: string | null = null;
  let zruseno = false;
  const dolary = (n: number): string => preklad().dolary(n);

  const lista = el('div');
  r.horni.appendChild(lista);
  const nakup = el('div', { cls: 'nakup' });
  const zasoby = el('p', { cls: 'zasoby-radek' });
  const zprava = el('p', { cls: 'zprava', attrs: { role: 'status', 'aria-live': 'polite' } });
  const cipy = el('div', { cls: 'skupiny' });
  const info = el('div', { cls: 'jednotka-info' });
  const varovani = el('p', { cls: ['upozorneni', 'skryto'], attrs: { role: 'status' } });
  const tabulka = new Tabulka(s, { naBunku: (k, u) => umistit(k, u) });

  varovani.textContent = t('rozmisteni.bezMunice');

  const vybranaJednotka = (): Unit | null => s.units.find((u) => u.id === vybrana) ?? null;

  function umistit(koridor: number, usek: number): void {
    const u = vybranaJednotka();
    if (!u) {
      zprava.textContent = t('rozmisteni.vyberJednotku');
      return;
    }
    const res = r.poslat({ typ: 'rozmistit', unitId: u.id, koridor, usek });
    zprava.textContent = res.ok
      ? u.druh === 'patriot'
        ? t('rozmisteni.patriotMesto', { mesto: nazevMesta(koridor) })
        : ''
      : t(`duvody.${res.duvod}`);
    obnov();
  }

  function umistitNaTah(id: string, cx: number, cy: number): void {
    vybrana = id;
    const pod = document.elementFromPoint(cx, cy);
    const bunka = pod?.closest('[data-k]') as HTMLElement | null;
    if (bunka) {
      umistit(Number(bunka.dataset['k']), Number(bunka.dataset['u']));
      return;
    }
    const hit = r.mapa?.hitUsek(cx, cy);
    if (hit && pod?.closest('.mapa-host')) umistit(hit.koridor, hit.usek);
    else obnov();
  }

  function koupit(druh: DruhNakupu, n: number): void {
    const res = r.poslat({ typ: 'koupit', druh, pocetZasahu: n });
    zprava.textContent = res.ok ? '' : t(`duvody.${res.duvod}`);
    obnov();
  }

  function obnovNakup(): void {
    vyprazdni(nakup);
    for (const druh of ['zachytne', 'protidronove'] as DruhNakupu[]) {
      const cena = b.jednotky[druh].cenaZasahu;
      const radek = el(
        'div',
        { cls: 'nakup-radek' },
        el(
          'div',
          { cls: 'nakup-popis' },
          el('strong', { text: t(`rozmisteni.${druh}`, { cena: dolary(cena) }) }),
          el('span', { text: t('rozmisteni.naSklade', { n: s.stock[druh] }) }),
        ),
      );
      const tl = el('div', { cls: 'nakup-tl' });
      for (const n of DAVKY) {
        tl.appendChild(
          tlacitko(
            `+${n}`,
            () => koupit(druh, n),
            'tl-druhotne',
            s.budget < n * cena ? { disabled: '' } : {},
          ),
        );
      }
      radek.appendChild(tl);
      nakup.appendChild(radek);
    }
  }

  function obnov(): void {
    if (zruseno) return;
    vyprazdni(lista);
    lista.appendChild(horniLista(t('rozmisteni.nadpis'), s.budget));
    obnovNakup();
    zasoby.textContent = t('rozmisteni.zasobyPomoc', {
      stredni: s.stock.stredni,
      patriot: s.stock.patriot,
    });
    vyprazdni(cipy);
    for (const druh of PORADI) {
      const rada = el('div', { cls: 'cipy' });
      for (const u of s.units) {
        if (u.druh !== druh) continue;
        const c = cipJednotky(u, u.id === vybrana, () => {
          vybrana = vybrana === u.id ? null : u.id;
          obnov();
        });
        povolPretahovani(c, u.druh, (x, y) => umistitNaTah(u.id, x, y));
        rada.appendChild(c);
      }
      cipy.appendChild(
        el(
          'div',
          { cls: 'skupina' },
          el('span', { cls: 'skupina-nazev', text: nazevJednotky(druh) }),
          rada,
        ),
      );
    }
    const vyb = vybranaJednotka();
    info.replaceChildren(
      vyb ? kartaJednotky(s, vyb.druh) : el('p', { cls: 'poznamka', text: t('rozmisteni.vyber') }),
    );
    varovani.classList.toggle('skryto', s.stock.zachytne > 0);
    tabulka.aktualizuj(vybranaJednotka(), []);
    r.mapa?.vykresli({
      state: s,
      vybranaJednotka: vybrana,
      vybranaHrozba: null,
      zvyraznit: [],
      zobrazHrozby: false,
      cas: 0,
    });
  }
  r.obsah.append(
    karta(
      el('h2', { text: t('rozmisteni.koupit') }),
      nakup,
      varovani,
      zasoby,
      el('p', { cls: 'poznamka', text: t('rozmisteni.nelzeKoupit') }),
    ),
    karta(
      el('h2', { text: t('rozmisteni.jednotky') }),
      el('p', { cls: 'poznamka', text: t('rozmisteni.napoveda') }),
      cipy,
      info,
      zprava,
      tabulka.koren,
    ),
    tlacitko(
      t('rozmisteni.start'),
      () => {
        r.poslat({ typ: 'zacitNoc' });
        r.poFazi();
      },
      'tl-hlavni tl-velke tl-lepkavy',
    ),
  );

  let odhlasit: (() => void) | null = null;
  void r.zajistiMapu().then((mapa) => {
    if (zruseno) return;
    r.zobrazMapu(true);
    const klik = (e: PointerEvent): void => {
      const j = mapa.hitJednotka(e.clientX, e.clientY);
      if (j && (!vybrana || j === vybrana)) {
        vybrana = j === vybrana ? null : j;
        obnov();
        return;
      }
      const hit = mapa.hitUsek(e.clientX, e.clientY);
      if (hit) umistit(hit.koridor, hit.usek);
    };
    mapa.platno().addEventListener('pointerdown', klik);
    odhlasit = () => mapa.platno().removeEventListener('pointerdown', klik);
    obnov();
  });
  obnov();

  return () => {
    zruseno = true;
    odhlasit?.();
  };
}
