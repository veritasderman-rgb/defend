// Obrazovka noci: pevný krok simulace 0,1 s podle skutečného času, 3D bojiště nebo pohled střelce,
// ovládání v DOM a jeden velký pokyn, co má hráč právě udělat.

import { preklad, t } from '../../i18n';
import { obvyklyUsek, step, visibleThreats, vzletyNoci } from '../../sim';
import type { BojovaUdalost, DruhHrozby, DruhJednotky, Unit, VisibleThreat } from '../../sim';
import { el, tlacitko, vyprazdni } from '../dom';
import { BARVY_HROZEB, css, ikonaHrozby, ikonaJednotky } from '../ikony';
import type { MapaView } from '../mapa/mapa';
import type { Ridic, Uklid } from '../ridic';
import {
  cileStihacek,
  muzeVzletnout,
  naDostrel,
  navrhPresunu,
  stoji,
  ukolNoci,
  ukolStrelce,
  type Ukol,
} from '../ukol';
import { jednaZ, povel } from '../zvuk/hlas';
import { zvuk, type Zvuk } from '../zvuk/zvuk';
import { PruhUkolu, nazevHrozby, nazevMesta, tlZvuk } from './spolecne';
import { Ohrozeni, obrazovkaPoplachu } from './hrozba';
import { MestaNoci } from './mesta';
import { DenikHlaseni, PrehledZasob } from './prehled';
import { akceKlavesy, type KontextStisku } from '../klavesy';
import { znackaKlavesy } from '../znacka';

const DRONY: DruhHrozby[] = ['vrtulovy', 'proudovy', 'navnada'];

export function nocObrazovka(r: Ridic): Uklid {
  const s = r.stav;
  const b = s.balance;
  const dt = b.casovani.dt;
  let vybranaJ: string | null = null;
  let vybranaH: number | null = null;
  let cekaPatriot: 1 | 2 | null = null;
  let zruseno = false;
  let raf = 0;
  let predchozi = 0;
  let akumulator = 0;
  /** noc, která přináší něco nového, začíná krátkým vysvětlením; čas se do té doby nehýbe */
  const NOVINKY: Record<number, { nadpis: string; body: string[] }> = {
    1: { nadpis: 'nadpis', body: ['bod1', 'bod2'] },
    2: { nadpis: 'nadpis2', body: ['bod4'] },
    4: { nadpis: 'nadpis4', body: ['bod3'] },
  };
  const novinka = s.tick === 0 ? NOVINKY[s.night] : undefined;
  let uvodNoci = novinka !== undefined;
  /** nabídka kulometu přijde až v první volné chvíli po prvním světle */
  let kulometNabidnut = s.night !== 1;
  let strelec: string | null = null;
  let stisk = false;
  let mapa: MapaView | null = null;
  let videne: VisibleThreat[] = [];
  let zpravaDo = 0;
  let rychlost: 1 | 2 = 1;
  /** hráč právě nemá co dělat */
  let klid = false;
  let tempo = 1;
  let udalosti: BojovaUdalost[] = [];

  const pr = preklad();
  let posledniHodiny = '';

  // ---------- horní lišta ----------
  const hodiny = el('strong', { cls: 'hud-hodiny', attrs: { 'aria-label': t('noc.hodiny') } });
  const postup = el('div', { cls: 'hud-postup' }, el('span', { cls: 'hud-postup-vypln' }));
  const rozpocet = el('strong', { cls: 'hud-rozpocet' });
  const prepniPauzu = (): void => {
    const res = r.poslat({ typ: 'pauza' });
    if (!res.ok) hlas(t(`duvody.${res.duvod}`));
  };
  const pauzaTl = tlacitko('', prepniPauzu, 'tl-druhotne hud-pauza');
  const pauzaPopis = el('span', { cls: 'hud-pauza-popis' });
  pauzaTl.append(pauzaPopis, znackaKlavesy(pauzaTl, '␣', 'Space'));
  const rychlostTl = tlacitko('', () => prepniRychlost(), 'tl-druhotne hud-rychlost', {
    'aria-label': t('noc.rychlost'),
  });
  const rychlostPopis = el('span', { text: '1×' });
  rychlostTl.append(rychlostPopis, znackaKlavesy(rychlostTl, 'R'));
  const prepniRychlost = (): void => {
    rychlost = rychlost === 1 ? 2 : 1;
    rychlostPopis.textContent = `${rychlost}×`;
    rychlostTl.classList.toggle('tl-zapnuto', rychlost === 2);
  };
  // bilance: dvě čísla se značkou a krátkým popiskem, celý název je v popisku pro čtečku
  const zneskodneno = el('strong');
  const proslo = el('strong');
  const polozkaBilance = (cls: string, cislo: HTMLElement, popis: string): HTMLElement =>
    el(
      'span',
      { cls: ['bilance-polozka', cls], attrs: { role: 'img' } },
      cislo,
      el('small', { text: popis }),
    );
  const bilanceOk = polozkaBilance('bilance-ok', zneskodneno, t('noc.kratceZneskodneno'));
  const bilanceZle = polozkaBilance('bilance-zle', proslo, t('noc.kratceProslo'));
  const zasoby = new PrehledZasob(s);
  const denik = new DenikHlaseni();
  const zasobyEl = el(
    'div',
    { cls: 'hud-zasoby' },
    zasoby.cipy,
    el('div', { cls: 'hud-bilance' }, bilanceOk, bilanceZle),
  );
  r.horni.append(
    el(
      'div',
      { cls: 'hud' },
      el('div', { cls: 'hud-radek' }, hodiny, postup, rozpocet, tlZvuk(), rychlostTl, pauzaTl),
      zasobyEl,
    ),
  );

  // ---------- obsah ----------
  const pauzaBanner = el('div', { cls: 'baner baner-pauza skryto', attrs: { role: 'status' } });
  const balistika = el('div', { cls: 'baner baner-balisticka skryto', attrs: { role: 'alert' } });
  const panel = el('section', { cls: 'panel-hrozby skryto' });
  const zprava = el('p', { cls: 'zprava', attrs: { role: 'status', 'aria-live': 'polite' } });
  const pokynMest = el('p', { cls: 'poznamka', text: t('noc.napoveda') });
  const mesta = new MestaNoci(s, (k) => klepnutiNaMesto(k));
  // hráč ručně posílá auto: nejdřív odkud, potom kam
  let presunKrok: 'odkud' | 'kam' | null = null;
  const rucniPresunTl = tlacitko(
    t('noc.presunAuto'),
    () => {
      if (uvodNoci) return;
      presunKrok = presunKrok ? null : 'odkud';
      vybranaJ = null;
    },
    'tl-druhotne tl-velke tl-presun-rucne',
  );
  const pruh = new PruhUkolu();
  // u kulometu: zaměřovač, šipka k cíli a návrat
  const potvrzeni = el('i', { cls: 'potvrzeni-zasahu' });
  const krizek = el('div', { cls: 'zamerovac', attrs: { 'aria-hidden': 'true' } }, potvrzeni);
  const sipka = el('div', { cls: ['sipka-cile', 'skryto'], attrs: { 'aria-hidden': 'true' } });
  const strelecTl = tlacitko(t('noc.strelec'), () => keKulometu(), 'tl-hlavni tl-strelec');
  const stihackyTl = tlacitko('', () => vysliStihacky(), 'tl-druhotne tl-stihacky');
  const stihackyPocet = el('strong');
  stihackyTl.append(
    ikonaJednotky('stihacka', 22),
    el('span', { text: t('kratce.stihacka') }),
    stihackyPocet,
    znackaKlavesy(stihackyTl, 'S'),
  );
  const posliAutoTl = tlacitko('', () => posliAuto(), ['tl-hlavni', 'tl-posli-auto', 'skryto']);
  const posliAutoPopis = el('span');
  posliAutoTl.append(posliAutoPopis, znackaKlavesy(posliAutoTl, 'A'));
  strelecTl.appendChild(znackaKlavesy(strelecTl, 'K'));
  // v noci, kdy letka nelétá, tlačítko jen překáží
  stihackyTl.classList.toggle('skryto', vzletyNoci(b, s.night) === 0);
  const akceMapy = el('div', { cls: 'akce-mapy' }, strelecTl, stihackyTl, posliAutoTl);
  const jinaTl = tlacitko(t('noc.jinaSkupina'), () => keKulometu(true), 'tl-druhotne');
  const zpetTl = tlacitko(t('noc.zpetMapa'), () => zpetNaMapu(), 'tl-druhotne');
  zpetTl.appendChild(znackaKlavesy(zpetTl, 'K'));
  const strelecVrstva = el(
    'div',
    { cls: ['strelec-vrstva', 'skryto'] },
    krizek,
    sipka,
    el('div', { cls: 'strelec-tl' }, zpetTl, jinaTl),
  );
  const ohrozeni = new Ohrozeni(s, r.mapaHost, (text) => zapisHlaseni(text));
  r.nadMapou.append(pruh.koren, pauzaBanner, zprava, ohrozeni.depese);
  r.mapaHost.append(ohrozeni.okraj, strelecVrstva, akceMapy);
  r.dok.append(balistika, panel);
  r.obsah.append(
    el('section', { cls: 'karta karta-ovladani' }, pokynMest, mesta.koren, rucniPresunTl),
    zasoby.karta,
    denik.karta,
  );

  function hlas(text: string, doDeniku = true): void {
    zprava.textContent = text;
    zpravaDo = performance.now() + 4000;
    if (doDeniku) zapisHlaseni(text);
  }

  function zapisHlaseni(text: string): void {
    denik.pridej(posledniHodiny, text);
  }

  // ---------- ovládání ----------
  function vybranaMobilni(): Unit | null {
    return s.units.find((u) => u.id === vybranaJ) ?? null;
  }

  function presunout(koridor: number, usek: number): void {
    if (uvodNoci) return;
    const u = vybranaMobilni();
    if (!u) return;
    const res = r.poslat({ typ: 'presunout', unitId: u.id, koridor, usek });
    if (res.ok) {
      vybranaJ = null;
      zvuk.hraj('potvrzeni');
      povel('vyrazime', 0, { odstup: 2000 });
      hlas(t('noc.presunZahajen', { mesto: nazevMesta(koridor) }));
    } else hlas(t(`duvody.${res.duvod}`));
  }

  /** Jedním klepnutím pošle nejbližší volné auto tam, kde nemá kdo střílet. */
  function posliAuto(): void {
    const n = navrhPresunu(s, videne);
    if (!n) return;
    vybranaJ = n.unitId;
    presunout(n.koridor, n.usek);
  }

  const volneAuto = (k: number): Unit | undefined =>
    s.units.find((u) => stoji(u) && u.koridor === k);

  /** Řádek města pod mapou: nasvítí nejbližší drony, nebo vybere, odkud a kam pojede auto. */
  function klepnutiNaMesto(k: number): void {
    if (uvodNoci) return;
    if (presunKrok === 'odkud') {
      const u = volneAuto(k);
      if (!u) {
        zvuk.hraj('chyba');
        hlas(t('noc.zadneAuto', { mesto: nazevMesta(k) }));
        return;
      }
      vybranaJ = u.id;
      presunKrok = 'kam';
      zvuk.hraj('vyber');
      return;
    }
    if (vybranaMobilni()) {
      presunout(k, obvyklyUsek(s, 'mobilni'));
      presunKrok = null;
      return;
    }
    const cil = videne
      .filter((h) => h.koridor === k && DRONY.includes(h.druh) && !h.odhalenaNavnada)
      .sort((x, y) => y.poloha - x.poloha)[0];
    if (cil) nasvitRucne(cil);
    mapa?.soustred(k, true);
  }

  function vysliStihacky(): void {
    if (uvodNoci) return;
    if (!muzeVzletnout(s)) {
      hlas(t(s.stihacka.vzletyZbyva > 0 ? 'duvody.letka-se-pripravuje' : 'duvody.zadne-vzlety'));
      return;
    }
    const cile = cileStihacek(s, videne);
    if (cile.length === 0) {
      hlas(t('noc.stihackyBezCile'));
      return;
    }
    const letka = s.units.find((u) => u.druh === 'stihacka');
    let zasahu = 0;
    let poslano = 0;
    for (const h of cile) {
      const res = r.poslat({ typ: 'stihacka', threatId: h.id });
      if (!res.ok) break;
      poslano++;
      if (res.zneskodneno) zasahu++;
      ukazVystrel(res, h, letka);
    }
    povel('startuji', 1, { odstup: 1500 });
    hlas(t('noc.stihackyVysledek', { zasahu, poslano }));
    podpisPanelu = '';
  }

  function vysledek(res: ReturnType<Ridic['poslat']>): void {
    if (!res.ok) {
      zvuk.hraj('chyba');
      hlas(t(`duvody.${res.duvod}`));
    } else {
      hlas(res.zneskodneno === true ? t('noc.zasah') : t('noc.minulo'));
      povel(res.zneskodneno === true ? 'zasah1' : 'vedle', 1, { odstup: 800 });
    }
  }

  function patriotPro(h: VisibleThreat): Unit | null {
    const kandidati = s.units.filter((u) => u.druh === 'patriot' && u.koridor === h.koridor);
    return kandidati.find((u) => s.tick >= u.prebitiDoTicku) ?? kandidati[0] ?? null;
  }

  /** Výstřel na rozkaz se vyhodnotí hned, na mapu se ale musí teprve dostat. */
  function ukazVystrel(
    res: ReturnType<Ridic['poslat']>,
    h: VisibleThreat,
    u: Unit | undefined,
  ): void {
    if (!res.ok || !u) return;
    udalosti.push({
      typ: 'vystrel',
      druhJednotky: u.druh,
      unitId: u.id,
      threatId: h.id,
      druh: h.odhalenaNavnada ? 'navnada' : h.druh,
      odhaleno: h.odhalenaNavnada,
      kusu: h.kusu,
      koridor: h.koridor,
      poloha: h.poloha,
      zasah: res.zneskodneno === true,
    });
  }

  function vystrelPatriot(h: VisibleThreat, pocet: 1 | 2): void {
    const u = patriotPro(h);
    if (!u) return;
    cekaPatriot = null;
    const res = r.poslat({ typ: 'patriot', unitId: u.id, threatId: h.id, pocet });
    ukazVystrel(res, h, u);
    if (res.ok) povel('odpalen', 2, { odstup: 800 });
    vysledek(res);
    podpisPanelu = '';
  }

  function kliknutiPatriot(h: VisibleThreat, pocet: 1 | 2): void {
    if (DRONY.includes(h.druh) && cekaPatriot !== pocet) {
      cekaPatriot = pocet;
      podpisPanelu = '';
      return;
    }
    vystrelPatriot(h, pocet);
  }

  let podpisPanelu = '';
  function obnovPanel(): void {
    const vybrana = videne.find((x) => x.id === vybranaH) ?? null;
    // obyčejný dron stačí nasvítit; volby má jen řízená střela a odhalená návnada
    const h = vybrana && (vybrana.druh === 'plocha' || vybrana.odhalenaNavnada) ? vybrana : null;
    if (!h) {
      if (vybranaH !== null) vybranaH = null;
      cekaPatriot = null;
      panel.classList.add('skryto');
      podpisPanelu = '';
      return;
    }
    const maPatriot = s.units.some((u) => u.druh === 'patriot' && u.koridor === h.koridor);
    const podpis = `${h.id}|${h.druh}|${h.kusu}|${h.zakazPalby}|${h.odhalenaNavnada}|${maPatriot}|${cekaPatriot}|${s.stihacka.vzletyZbyva}`;
    if (podpis === podpisPanelu) return;
    podpisPanelu = podpis;
    vyprazdni(panel);
    panel.classList.remove('skryto');
    const ikona = el('span', { cls: 'panel-ikona' });
    ikona.style.color = css(h.odhalenaNavnada ? BARVY_HROZEB.navnada : BARVY_HROZEB[h.druh]);
    ikona.appendChild(ikonaHrozby(h.odhalenaNavnada ? 'navnada' : h.druh, 26));
    panel.appendChild(
      el(
        'div',
        { cls: 'panel-hlava' },
        ikona,
        el('strong', {
          text: `${h.odhalenaNavnada ? t('noc.navnada') : nazevHrozby(h.druh)}${h.kusu > 1 ? ` ×${h.kusu}` : ''} · ${nazevMesta(h.koridor)}`,
        }),
        tlacitko(
          '×',
          () => {
            vybranaH = null;
            cekaPatriot = null;
            obnovPanel();
          },
          'tl-druhotne panel-zavrit',
          { 'aria-label': t('obecne.zavrit') },
        ),
      ),
    );
    const akce = el('div', { cls: 'panel-akce' });
    akce.appendChild(
      tlacitko(
        t('noc.stihacka'),
        () => {
          const res = r.poslat({ typ: 'stihacka', threatId: h.id });
          ukazVystrel(
            res,
            h,
            s.units.find((u) => u.druh === 'stihacka'),
          );
          vysledek(res);
        },
        'tl-hlavni',
        h.druh === 'balisticka' ? { disabled: '' } : {},
      ),
    );
    if (maPatriot) {
      akce.appendChild(tlacitko(t('noc.patriot1'), () => kliknutiPatriot(h, 1), 'tl-druhotne'));
      akce.appendChild(tlacitko(t('noc.patriot2'), () => kliknutiPatriot(h, 2), 'tl-druhotne'));
    }
    akce.appendChild(
      tlacitko(
        h.zakazPalby ? t('noc.povolitPalbu') : t('noc.zakazPalby'),
        () => {
          r.poslat({ typ: 'zakazPalby', threatId: h.id, ano: !h.zakazPalby });
          podpisPanelu = '';
        },
        'tl-druhotne',
      ),
    );
    panel.appendChild(akce);
    if (cekaPatriot !== null && DRONY.includes(h.druh)) {
      const pocet = cekaPatriot;
      panel.appendChild(
        el(
          'div',
          { cls: 'varovani' },
          el('p', { text: t('noc.varovaniPatriot') }),
          tlacitko(t('noc.presto'), () => vystrelPatriot(h, pocet), 'tl-nebezpeci'),
          tlacitko(
            t('noc.zrusit'),
            () => {
              cekaPatriot = null;
              podpisPanelu = '';
            },
            'tl-druhotne',
          ),
        ),
      );
    }
  }

  let podpisBalistiky = '';
  /** odpočty do dopadu balistických střel podle id */
  const odpocty = new Map<number, HTMLElement>();
  function obnovBalistiku(): void {
    const bal = videne.filter((h) => h.druh === 'balisticka');
    // Kolik střel může baterie právě teď vypustit: 0 znamená, že se nabíjí nebo nemá munici.
    const muze = (u: Unit | null): number =>
      !u || s.tick < u.prebitiDoTicku ? 0 : Math.min(2, s.stock.patriot);
    const podpis = bal
      .map((h) => `${h.id}:${patriotPro(h)?.id ?? '-'}:${muze(patriotPro(h))}`)
      .join(',');
    if (podpis !== podpisBalistiky) sestavBalistiku(bal, muze);
    podpisBalistiky = podpis;
    for (const h of bal) {
      const e = odpocty.get(h.id);
      const cas = b.hrozby.balisticka.casPruletu * (1 - h.poloha / b.mapa.pocetUseku);
      const text = t('noc.dopadZa', { s: Math.max(0, Math.ceil(cas)) });
      if (e && e.textContent !== text) e.textContent = text;
    }
  }

  const tlacitkoPatriotu = (): HTMLButtonElement | null =>
    balistika.querySelector<HTMLButtonElement>('button:enabled');

  function sestavBalistiku(bal: VisibleThreat[], muze: (u: Unit | null) => number): void {
    vyprazdni(balistika);
    balistika.classList.toggle('skryto', bal.length === 0);
    odpocty.clear();
    for (const h of bal) {
      const odpocet = el('span', { cls: 'odpocet' });
      odpocty.set(h.id, odpocet);
      const radek = el(
        'div',
        { cls: 'baner-radek' },
        el('strong', { text: `${nazevMesta(h.koridor)}: ${t('noc.balisticka')}` }),
        odpocet,
      );
      const baterie = patriotPro(h);
      if (baterie) {
        const strel = muze(baterie);
        radek.appendChild(
          tlacitko(
            t('noc.patriot2'),
            () => vystrelPatriot(h, 2),
            'tl-nebezpeci tl-velke',
            strel < 2 ? { disabled: '' } : {},
          ),
        );
        radek.appendChild(
          tlacitko(
            t('noc.patriot1'),
            () => vystrelPatriot(h, 1),
            'tl-druhotne tl-velke',
            strel < 1 ? { disabled: '' } : {},
          ),
        );
      } else radek.appendChild(el('span', { text: t('noc.bezPatriotu') }));
      balistika.appendChild(radek);
      // klávesa P odpálí první použitelné tlačítko banneru
      const prvni = tlacitkoPatriotu();
      if (prvni && !balistika.querySelector('.klavesa'))
        prvni.appendChild(znackaKlavesy(prvni, 'P'));
    }
  }

  // ---------- vysvětlení před první nocí ----------
  /** Začátek noci: siréna, hudba a rozkaz na pozice. */
  function vyhlasPoplach(): void {
    zvuk.hraj('sirena');
    zvuk.hudba('poplach');
    povel('poplach', 2, { odstup: 0 });
    r.nadMapou.parentElement?.appendChild(obrazovkaPoplachu(s.night));
  }
  if (novinka) {
    const uvodEl = el('div', {
      cls: 'tutorial',
      attrs: { role: 'dialog', 'aria-modal': 'false' },
    });
    uvodEl.append(
      el('h2', { text: t(`tutorial.${novinka.nadpis}`) }),
      ...novinka.body.map((klic) =>
        el('p', { text: t(`tutorial.${klic}`, { s: b.hrozby.balisticka.casPruletu }) }),
      ),
      tlacitko(
        t('tutorial.hotovo'),
        () => {
          uvodNoci = false;
          uvodEl.remove();
          vyhlasPoplach();
        },
        'tl-hlavni tl-velke',
      ),
    );
    r.dok.appendChild(uvodEl);
  } else vyhlasPoplach();

  // ---------- u kulometu ----------
  /** Skupina, u které se právě něco děje. `jina` přeskočí tu současnou. */
  function vyberStrelce(jina: boolean): Unit | null {
    const volne = s.units.filter((u) => stoji(u) && !(jina && u.id === strelec));
    const skore = (u: Unit): number =>
      videne.reduce((n, h) => {
        const d = u.usek + 0.5 - h.poloha;
        return h.koridor === u.koridor && DRONY.includes(h.druh) && d > -0.6 && d < 2
          ? n + 2 - Math.abs(d)
          : n;
      }, 0);
    const vybrana = volne.find((u) => u.id === vybranaJ);
    return vybrana ?? [...volne].sort((a, c) => skore(c) - skore(a))[0] ?? null;
  }

  function keKulometu(jina = false): void {
    const u = vyberStrelce(jina);
    if (!u || !mapa || uvodNoci) return;
    if (strelec === null) mapa.zem.vycisti();
    strelec = u.id;
    vybranaJ = null;
    vybranaH = null;
    mapa.zemniRezim(true);
    mapa.strelecDotyk((ano) => {
      stisk = ano;
    });
    mapa.zem.natocK({ hrozby: videne, koridor: u.koridor as number, usek: u.usek, cas: 0 });
    strelecVrstva.classList.remove('skryto');
    strelecTl.classList.add('skryto');
    r.okno.classList.add('u-kulometu');
    window.scrollTo(0, 0);
    zvuk.hraj('potvrzeni');
    // jen popisek, kde hráč stojí; do deníku nepatří
    hlas(nazevMesta(u.koridor as number), false);
  }

  function zpetNaMapu(): void {
    strelec = null;
    stisk = false;
    if (mapa) {
      mapa.zem.strili = false;
      mapa.zemniRezim(false);
    }
    strelecVrstva.classList.add('skryto');
    strelecTl.classList.remove('skryto');
    r.okno.classList.remove('u-kulometu');
  }

  /** Hráč ukázal na drony: světlomet, zvuk a zpráva, jestli na ně kulomety dosáhnou. */
  function nasvitRucne(cil: VisibleThreat): void {
    vybranaH = cil.id;
    cekaPatriot = null;
    podpisPanelu = '';
    if (!DRONY.includes(cil.druh) || !nasvit(cil.id)) {
      zvuk.hraj('vyber');
      return;
    }
    zvuk.hraj('svetlomet', { pan: mapa?.panorama(cil.koridor, cil.poloha) ?? 0 });
    const dosah = naDostrel(s, [cil]).length > 0;
    // když obrana dosáhne, řekne to pokyn nahoře
    if (!dosah) hlas(t('noc.nasvicenoDaleko'));
  }

  function nasvit(id: number): boolean {
    const res = r.poslat({ typ: 'nasvitit', threatId: id });
    return res.ok;
  }

  // ---------- zvuky boje ----------
  const ZVUK_JEDNOTKY: Record<DruhJednotky, Zvuk> = {
    mobilni: 'kulomet',
    zachytne: 'zachytny',
    protidronove: 'raketa',
    reb: 'ruseni',
    stredni: 'raketa',
    stihacka: 'stihacka',
    patriot: 'patriot',
  };
  const bezProudu = new Set<number>();
  const dosla = new Set<string>();
  let sestrelu = 0;
  function ozvuc(nove: BojovaUdalost[]): void {
    for (const u of nove) {
      if (u.typ === 'dopad') {
        povel('prosel', 1, { odstup: 9000, mesto: u.koridor });
        continue;
      }
      // hlášení o zásahu jen občas, ať se velitel neopakuje
      if (u.zasah && u.druhJednotky !== 'patriot' && u.druhJednotky !== 'stihacka')
        if (++sestrelu % 3 === 1) povel(jednaZ('zasah1', 'zasah2', 'zasah3'), 0, { odstup: 4000 });
      zvuk.hraj(ZVUK_JEDNOTKY[u.druhJednotky], {
        pan: strelec ? 0 : (mapa?.panorama(u.koridor, u.poloha) ?? 0),
        sila: u.druhJednotky === 'mobilni' ? 0.7 : 1,
      });
    }
    for (const c of s.targets) {
      if (c.druh !== 'energeticky') continue;
      const tma = c.hp < b.konce.odolnostMin;
      if (tma && !bezProudu.has(c.koridor) && s.tick > 5) {
        zvuk.hraj('vypadek');
        povel('bezproudu', 1, { mesto: c.koridor });
      }
      if (tma) bezProudu.add(c.koridor);
    }
    for (const k of ['zachytne', 'protidronove', 'stredni', 'patriot'] as const) {
      if (s.stock[k] >= 1) dosla.delete(k);
      else if (!dosla.has(k)) {
        dosla.add(k);
        if (s.tick > 5) povel('dosla', 1);
      }
    }
    if (videne.some((h) => h.druh === 'balisticka')) zvuk.hraj('poplach');
    const nej = videne.reduce<VisibleThreat | null>(
      (n, h) => (DRONY.includes(h.druh) && (!n || h.poloha > n.poloha) ? h : n),
      null,
    );
    zvuk.noc(
      nej ? (strelec ? 0.75 : 0.15 + (0.6 * nej.poloha) / 4) : 0,
      nej && mapa && !strelec ? mapa.panorama(nej.koridor, nej.poloha) : 0,
      Math.min(1, videne.length / 9),
      nej?.druh === 'proudovy',
    );
  }

  // ---------- hlavní smyčka ----------
  function aktualizujHud(): void {
    const sekundy = Math.min(s.time, b.casovani.delkaNoci);
    const minut = 18 * 60 + Math.floor((sekundy / b.casovani.delkaNoci) * 720);
    const h = pr.cas(Math.floor(minut / 60) % 24, minut % 60);
    if (h !== posledniHodiny) {
      posledniHodiny = h;
      hodiny.textContent = h;
    }
    (postup.firstElementChild as HTMLElement).style.width =
      `${(100 * sekundy) / b.casovani.delkaNoci}%`;
    rozpocet.textContent = pr.dolary(s.budget);
    zasoby.aktualizuj();
    stihackyPocet.textContent = `×${pr.cislo(s.stihacka.vzletyZbyva)}`;
    stihackyTl.setAttribute(
      'aria-label',
      `${t('noc.vysliStihacky')}. ${t('noc.stihackyZbyva', { n: s.stihacka.vzletyZbyva })}`,
    );
    stihackyTl.setAttribute('aria-disabled', String(!muzeVzletnout(s)));
    pauzaPopis.textContent = `${t('noc.pauza')} · ${pr.cislo(s.pausesLeft)}`;
    pauzaTl.setAttribute('aria-label', t('noc.pauzZbyva', { n: s.pausesLeft }));
    zneskodneno.textContent = pr.cislo(s.nightStats.kusuZneskodneno);
    proslo.textContent = pr.cislo(s.nightStats.kusuProslo);
    const popisBilance = (e: HTMLElement, klic: string, n: number): void => {
      const text = `${t(klic)}: ${pr.cislo(n)}`;
      if (e.title === text) return;
      e.title = text;
      e.setAttribute('aria-label', text);
    };
    popisBilance(bilanceOk, 'noc.zneskodneno', s.nightStats.kusuZneskodneno);
    popisBilance(bilanceZle, 'noc.proslo', s.nightStats.kusuProslo);
    pauzaTl.toggleAttribute('disabled', s.pausesLeft <= 0 || s.pauzaKroku > 0);
    if (s.pauzaKroku > 0) {
      pauzaBanner.classList.remove('skryto');
      pauzaBanner.textContent = t('noc.pauzaBezi', { s: Math.ceil(s.pauzaKroku * dt) });
    } else pauzaBanner.classList.add('skryto');
    if (zpravaDo && performance.now() > zpravaDo) {
      zprava.textContent = '';
      zpravaDo = 0;
    }
  }

  let dalsiMireni = 0;
  function snimekStrelce(
    u: Unit,
    m: MapaView,
    nove: BojovaUdalost[],
    cas: number,
    naMape: Ukol,
  ): Ukol {
    const k = u.koridor as number;
    m.zem.pridejUdalosti(nove, k, u.usek);
    m.zem.strili = stisk && !uvodNoci && s.pauzaKroku === 0;
    m.zem.strelec({
      hrozby: videne,
      koridor: k,
      usek: u.usek,
      cas,
      tma: bezProudu.has(k),
      pozaru: s.nightStats.zasahyMesta[k] ?? 0,
    });
    const cil = m.zem.zamereno;
    krizek.classList.toggle('na-cili', cil !== null);
    sipka.classList.toggle('skryto', m.zem.naznak === 0);
    sipka.classList.toggle('vlevo', m.zem.naznak < 0);
    if (m.zem.strili) {
      if (cas > dalsiMireni) {
        dalsiMireni = cas + 430;
        zvuk.hraj('kulomet');
        // střelba do zaměřeného cíle ho nasvítí, zásah počítá simulace
        if (cil !== null) nasvit(cil);
      }
    }
    const leti = videne.some(
      (h) =>
        h.koridor === k &&
        DRONY.includes(h.druh) &&
        h.poloha > u.usek - 1.3 &&
        h.poloha < u.usek + 1.8,
    );
    return ukolStrelce(leti, cil !== null, naMape);
  }

  function snimek(cas: number): void {
    if (zruseno) return;
    const delta = predchozi ? Math.min(0.25, (cas - predchozi) / 1000) : 0;
    predchozi = cas;
    if (!uvodNoci) {
      // dokud drony neletí na dostřel, hráč nečeká: čas se plynule rozběhne a před bojem zase zpomalí
      const chci = klid && s.pauzaKroku === 0 ? b.casovani.zrychleniKlidu : 1;
      tempo += (chci - tempo) * Math.min(1, delta * (chci > tempo ? 1.5 : 8));
      akumulator += delta * Math.max(rychlost, tempo);
      while (akumulator >= dt - 1e-9 && s.phase === 'noc') {
        step(s, udalosti);
        akumulator -= dt;
      }
    }
    if (s.phase !== 'noc') {
      zruseno = true;
      zvuk.hudba(null);
      zvuk.hraj('konecPoplachu');
      r.poFazi();
      return;
    }
    videne = visibleThreats(s);
    if (vybranaH !== null && !videne.some((h) => h.id === vybranaH)) vybranaH = null;
    aktualizujHud();
    obnovPanel();
    obnovBalistiku();
    if (presunKrok === 'kam' && !vybranaMobilni()) presunKrok = null;
    mesta.aktualizuj(
      videne,
      presunKrok === 'odkud'
        ? (k) => volneAuto(k) !== undefined
        : vybranaMobilni()
          ? () => true
          : null,
    );
    const pokyn = t(
      presunKrok === 'odkud'
        ? 'ukol.odkudPresun'
        : vybranaMobilni()
          ? 'ukol.kamPresun'
          : 'noc.napoveda',
    );
    if (pokynMest.textContent !== pokyn) pokynMest.textContent = pokyn;
    pokynMest.classList.toggle('upozorneni', presunKrok !== null || vybranaMobilni() !== null);
    rucniPresunTl.textContent = t(presunKrok ? 'noc.zrusit' : 'noc.presunAuto');
    const nove = udalosti;
    udalosti = [];
    ozvuc(nove);
    ohrozeni.aktualizuj(videne, nove, cas);
    const u = strelec ? s.units.find((x) => x.id === strelec) : null;
    let ukol = ukolNoci(s, videne, { vybranaJednotka: vybranaJ });
    if (presunKrok === 'odkud' && ukol.uroven !== 'poplach')
      ukol = { klic: 'odkudPresun', koridor: null, uroven: 'akce', ukazatel: null };
    if (u && mapa) ukol = snimekStrelce(u, mapa, nove, cas, ukol);
    else if (mapa) {
      if (strelec) zpetNaMapu();
      if (nove.length > 0) mapa.pridejUdalosti(nove, cas);
      // kamera jde za tím, o čem mluví pokyn; při výběru místa pro auto ukáže celou mapu
      const poplach = ukol.uroven === 'poplach';
      const svitim = videne.find((h) => h.nasviceno);
      const blizko =
        ukol.klic === 'nasvit' || ukol.klic === 'stihacka' || ukol.klic === 'presun' || poplach
          ? ukol.koridor
          : ukol.klic === 'strili'
            ? (svitim?.koridor ?? null)
            : null;
      mapa.soustred(uvodNoci ? null : blizko, poplach, cas);
      mapa.vykresli({
        state: s,
        svitani: Math.max(0, (s.time / b.casovani.delkaNoci - 0.82) * 3),
        vybranaJednotka: vybranaJ,
        vybranaHrozba: vybranaH,
        zvyraznit: [],
        zobrazHrozby: true,
        cas,
        ukazatel: uvodNoci ? null : ukol.ukazatel,
      });
    }
    klid =
      !presunKrok &&
      ['klid', 'cekej', 'strelecPrazdno'].includes(ukol.klic) &&
      !videne.some((h) => h.druh === 'plocha' || h.druh === 'balisticka');
    hodiny.classList.toggle('bezi-rychle', tempo > 1.4);
    if (!uvodNoci) pruh.ukaz(ukol, true);
    if (!kulometNabidnut && !strelec && klid && s.nightStats.skupinZneskodneno > 0 && mapa) {
      kulometNabidnut = true;
      zprava.textContent = t('tutorial.bod5');
      zpravaDo = performance.now() + 7000;
    }
    stihackyTl.classList.toggle('pulzuje', ukol.prvek === 'stihacka');
    stihackyTl.classList.toggle('tl-hlavni', ukol.prvek === 'stihacka');
    const posli = ukol.klic === 'presun' && ukol.koridor !== null;
    posliAutoTl.classList.toggle('skryto', !posli);
    if (posli) {
      const popis = t('noc.posliAuto', { mesto: nazevMesta(ukol.koridor as number) });
      if (posliAutoPopis.textContent !== popis) posliAutoPopis.textContent = popis;
      posliAutoTl.classList.add('pulzuje');
    }
    jinaTl.classList.toggle('pulzuje', ukol.prvek === 'jina');
    strelecTl.classList.toggle('pulzuje', !strelec && ukol.klic === 'nasvit');
    raf = requestAnimationFrame(snimek);
  }

  // ---------- klávesy ----------
  const fokus = (): KontextStisku['fokus'] => {
    const a = document.activeElement;
    if (a?.closest('input, select, textarea, [contenteditable]')) return 'pole';
    return a?.closest('button, a, summary') ? 'tlacitko' : 'jinde';
  };
  const klavesa = (e: KeyboardEvent): void => {
    const akce = akceKlavesy(e, {
      dialog: uvodNoci || document.querySelector('.prekryti, [aria-modal="true"]') !== null,
      fokus: fokus(),
    });
    if (!akce) return;
    e.preventDefault();
    switch (akce.typ) {
      case 'mesto':
        klepnutiNaMesto(akce.koridor);
        break;
      case 'pauza':
        prepniPauzu();
        break;
      case 'kulomet':
        if (strelec) zpetNaMapu();
        else keKulometu();
        break;
      case 'stihacky':
        vysliStihacky();
        break;
      case 'rychlost':
        prepniRychlost();
        break;
      case 'auto':
        if (!posliAutoTl.classList.contains('skryto')) posliAuto();
        break;
      case 'patriot':
        tlacitkoPatriotu()?.click();
        break;
    }
  };
  document.addEventListener('keydown', klavesa);
  // po kliknutí myší nesmí fokus zůstat na tlačítku, mezerník by ho místo pauzy stiskl znovu
  const pustFokus = (e: MouseEvent): void => {
    if (e.detail > 0) (e.target as Element | null)?.closest('button')?.blur();
  };
  r.okno.addEventListener('click', pustFokus);

  // hráč se půl minuty jen dívá, obrazovka telefonu mu přitom nesmí zhasnout
  let zamek: WakeLockSentinel | null = null;
  const nechRozsviceno = (): void => {
    if (zruseno || document.visibilityState !== 'visible' || !('wakeLock' in navigator)) return;
    navigator.wakeLock.request('screen').then(
      (z) => {
        zamek = z;
        if (zruseno) void z.release();
      },
      () => undefined,
    );
  };
  nechRozsviceno();
  document.addEventListener('visibilitychange', nechRozsviceno);

  void r.zajistiMapu().then((m) => {
    if (zruseno) return;
    if (!m) {
      // bez 3D se hraje v tabulce
      strelecTl.classList.add('skryto');
      hlas(t('hra.bez3d'));
      raf = requestAnimationFrame(snimek);
      return;
    }
    mapa = m;
    if (s.tick === 0) m.vycistiEfekty();
    r.zobrazMapu(true);
    m.naEfekt = (druh, pan, sila) => zvuk.hraj(druh, { pan, sila });
    m.zem.naEfekt = (druh, pan, sila) => {
      zvuk.hraj(druh, { pan, sila });
      if (druh !== 'zasah') return;
      // zaměřovač potvrdí zásah
      potvrzeni.classList.remove('zasah');
      void potvrzeni.offsetWidth;
      potvrzeni.classList.add('zasah');
    };
    m.naKlepnuti = (cx, cy) => {
      if (uvodNoci) return true;
      const h = m.hitHrozba(
        cx,
        cy,
        naDostrel(s, videne).map((x) => x.id),
      );
      if (h !== null) {
        const cil = videne.find((x) => x.id === h);
        vybranaJ = null;
        presunKrok = null;
        if (cil) nasvitRucne(cil);
        return true;
      }
      const j = s.units.find((u) => u.id === m.hitJednotka(cx, cy));
      if (j?.druh === 'mobilni' && j.id !== vybranaJ) {
        vybranaJ = j.id;
        vybranaH = null;
        zvuk.hraj('vyber');
        return true;
      }
      if (vybranaMobilni()) {
        const k = m.mestoPod(cx, cy);
        const hit = k === null ? m.hitUsek(cx, cy) : null;
        if (k !== null) presunout(k, obvyklyUsek(s, 'mobilni'));
        else if (hit) presunout(hit.koridor, hit.usek);
        if (k !== null || hit) {
          presunKrok = null;
          return true;
        }
      }
      vybranaH = null;
      return false;
    };
    raf = requestAnimationFrame(snimek);
  });

  return () => {
    zruseno = true;
    cancelAnimationFrame(raf);
    document.removeEventListener('keydown', klavesa);
    r.okno.removeEventListener('click', pustFokus);
    document.removeEventListener('visibilitychange', nechRozsviceno);
    void zamek?.release().catch(() => undefined);
    strelecVrstva.remove();
    ohrozeni.uklid();
    r.mapaHost.querySelector('.poplach')?.remove();
    akceMapy.remove();
    if (mapa) {
      mapa.naEfekt = null;
      mapa.zem.naEfekt = null;
      mapa.zem.vycisti();
    }
  };
}
