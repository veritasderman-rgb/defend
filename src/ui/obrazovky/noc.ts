// Obrazovka noci: pevný krok simulace 0,1 s podle skutečného času, mapa v Pixi, ovládání v DOM.

import { preklad, t } from '../../i18n';
import { step, visibleThreats } from '../../sim';
import type { BojovaUdalost, DruhHrozby, Unit, VisibleThreat } from '../../sim';
import { el, tlacitko, vyprazdni } from '../dom';
import { BARVY_HROZEB, css, ikonaHrozby } from '../ikony';
import type { MapaView } from '../mapa/mapa';
import type { Ridic, Uklid } from '../ridic';
import { povolPretahovani } from './pretahovani';
import { nazevHrozby, nazevMesta } from './spolecne';
import { Tabulka, cipJednotky } from './tabulka';

const DRONY: DruhHrozby[] = ['vrtulovy', 'proudovy', 'navnada'];
const KROKY_TUTORIALU = 4;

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
  let tutorial = s.night === 1 && !r.tutorialHotovo ? 1 : 0;
  let mapa: MapaView | null = null;
  let videne: VisibleThreat[] = [];
  let zpravaDo = 0;
  let rychlost: 1 | 2 = 1;
  let udalosti: BojovaUdalost[] = [];

  const pr = preklad();

  // ---------- horní lišta ----------
  const hodiny = el('strong', { cls: 'hud-hodiny', attrs: { 'aria-label': t('noc.hodiny') } });
  const postup = el('div', { cls: 'hud-postup' }, el('span', { cls: 'hud-postup-vypln' }));
  const rozpocet = el('strong', { cls: 'hud-rozpocet' });
  const pauzaTl = tlacitko(
    '',
    () => {
      const res = r.poslat({ typ: 'pauza' });
      if (!res.ok) hlas(t(`duvody.${res.duvod}`));
    },
    'tl-druhotne hud-pauza',
  );
  const pauzaPopis = el('span', { cls: 'hud-pauza-popis' });
  pauzaTl.appendChild(pauzaPopis);
  const rychlostTl = tlacitko(
    '1×',
    () => {
      rychlost = rychlost === 1 ? 2 : 1;
      rychlostTl.textContent = `${rychlost}×`;
      rychlostTl.classList.toggle('tl-zapnuto', rychlost === 2);
    },
    'tl-druhotne hud-rychlost',
    { 'aria-label': t('noc.rychlost') },
  );
  const bilance = el('span', { cls: 'zasoba zasoba-bilance' });
  const zneskodneno = el('strong', { cls: 'bilance-ok' });
  const proslo = el('strong', { cls: 'bilance-zle' });
  bilance.append(
    el('span', { text: t('noc.zneskodneno') }),
    zneskodneno,
    el('span', { text: t('noc.proslo') }),
    proslo,
  );
  const zasobyEl = el('div', { cls: 'hud-zasoby' });
  const zasobaNode: Record<string, HTMLElement> = {};
  for (const k of ['zachytne', 'protidronove', 'stredni', 'patriot'] as const) {
    const hodnota = el('strong');
    zasobaNode[k] = hodnota;
    zasobyEl.appendChild(
      el('span', { cls: 'zasoba' }, el('span', { text: t(`zasoby.${k}`) }), hodnota),
    );
  }
  const vzlety = el('span', { cls: 'zasoba zasoba-vzlety' });
  zasobyEl.append(vzlety, bilance);
  r.horni.append(
    el(
      'div',
      { cls: 'hud' },
      el('div', { cls: 'hud-radek' }, hodiny, postup, rozpocet, rychlostTl, pauzaTl),
      zasobyEl,
    ),
  );

  // ---------- obsah ----------
  const pauzaBanner = el('div', { cls: 'baner baner-pauza skryto', attrs: { role: 'status' } });
  const balistika = el('div', { cls: 'baner baner-balisticka skryto', attrs: { role: 'alert' } });
  const panel = el('section', { cls: 'panel-hrozby skryto' });
  const zprava = el('p', { cls: 'zprava', attrs: { role: 'status', 'aria-live': 'polite' } });
  const cipy = el('div', { cls: 'cipy' });
  const tabulka = new Tabulka(s, { naBunku: (k, u) => presunout(k, u) });
  r.nadMapou.append(pauzaBanner, zprava);
  r.dok.append(balistika, panel);
  r.obsah.append(
    el(
      'section',
      { cls: 'karta karta-ovladani' },
      el('p', { cls: 'poznamka', text: t('noc.napoveda') }),
      cipy,
      tabulka.koren,
    ),
  );

  function hlas(text: string): void {
    zprava.textContent = text;
    zpravaDo = performance.now() + 4000;
  }

  // ---------- ovládání ----------
  function vybranaMobilni(): Unit | null {
    return s.units.find((u) => u.id === vybranaJ) ?? null;
  }

  function presunout(koridor: number, usek: number): void {
    if (tutorial > 0) return;
    const u = vybranaMobilni();
    if (!u) {
      hlas(t('noc.vyberSkupinu'));
      return;
    }
    const res = r.poslat({ typ: 'presunout', unitId: u.id, koridor, usek });
    if (res.ok) {
      vybranaJ = null;
      hlas(t('noc.presunZahajen'));
    } else hlas(t(`duvody.${res.duvod}`));
    sestavCipy();
  }

  function vysledek(res: ReturnType<Ridic['poslat']>): void {
    if (!res.ok) hlas(t(`duvody.${res.duvod}`));
    else hlas(res.zneskodneno === true ? t('noc.zasah') : t('noc.minulo'));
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
    const h = videne.find((x) => x.id === vybranaH) ?? null;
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
  function obnovBalistiku(): void {
    const bal = videne.filter((h) => h.druh === 'balisticka');
    const podpis = bal.map((h) => `${h.id}:${patriotPro(h)?.id ?? '-'}`).join(',');
    if (podpis === podpisBalistiky) return;
    podpisBalistiky = podpis;
    vyprazdni(balistika);
    balistika.classList.toggle('skryto', bal.length === 0);
    for (const h of bal) {
      const radek = el(
        'div',
        { cls: 'baner-radek' },
        el('strong', { text: `${t('noc.balisticka')} ${nazevMesta(h.koridor)}` }),
      );
      if (patriotPro(h)) {
        radek.appendChild(
          tlacitko(t('noc.patriot2'), () => vystrelPatriot(h, 2), 'tl-nebezpeci tl-velke'),
        );
        radek.appendChild(
          tlacitko(t('noc.patriot1'), () => vystrelPatriot(h, 1), 'tl-druhotne tl-velke'),
        );
      } else radek.appendChild(el('span', { text: t('noc.bezPatriotu') }));
      balistika.appendChild(radek);
    }
  }

  function sestavCipy(): void {
    vyprazdni(cipy);
    for (const u of s.units) {
      if (u.druh !== 'mobilni') continue;
      const c = cipJednotky(u, u.id === vybranaJ, () => {
        if (tutorial > 0) return;
        vybranaJ = vybranaJ === u.id ? null : u.id;
        sestavCipy();
      });
      povolPretahovani(c, u.druh, (x, y) => {
        const bunka = document.elementFromPoint(x, y)?.closest('[data-k]') as HTMLElement | null;
        vybranaJ = u.id;
        if (bunka) presunout(Number(bunka.dataset['k']), Number(bunka.dataset['u']));
        else {
          const hit = mapa?.hitUsek(x, y);
          if (hit) presunout(hit.koridor, hit.usek);
        }
      });
      cipy.appendChild(c);
    }
  }
  sestavCipy();

  // ---------- tutoriál ----------
  const tutorialEl = el('div', {
    cls: 'tutorial skryto',
    attrs: { role: 'dialog', 'aria-modal': 'false' },
  });
  r.dok.appendChild(tutorialEl);
  function vykresliTutorial(): void {
    r.okno.classList.remove('zv-mapa', 'zv-tabulka', 'zv-hrozby', 'zv-hud');
    if (tutorial === 0) {
      tutorialEl.classList.add('skryto');
      return;
    }
    tutorialEl.classList.remove('skryto');
    vyprazdni(tutorialEl);
    r.okno.classList.add(['', 'zv-mapa', 'zv-tabulka', 'zv-hrozby', 'zv-hud'][tutorial] as string);
    const dalsi = (): void => {
      if (tutorial >= KROKY_TUTORIALU) {
        tutorial = 0;
        r.tutorialHotovo = true;
      } else tutorial += 1;
      vykresliTutorial();
    };
    tutorialEl.append(
      el('p', {
        cls: 'tutorial-krok',
        text: t('tutorial.krok', { n: tutorial, z: KROKY_TUTORIALU }),
      }),
      el('h2', { text: t(`tutorial.k${tutorial}Nadpis`) }),
      el('p', { text: t(`tutorial.k${tutorial}Text`) }),
      el(
        'div',
        { cls: 'tutorial-tl' },
        tlacitko(
          t('tutorial.preskocit'),
          () => {
            tutorial = 0;
            r.tutorialHotovo = true;
            vykresliTutorial();
          },
          'tl-druhotne',
        ),
        tlacitko(
          tutorial >= KROKY_TUTORIALU ? t('tutorial.hotovo') : t('tutorial.dalsi'),
          dalsi,
          'tl-hlavni',
        ),
      ),
    );
  }
  vykresliTutorial();

  // ---------- hlavní smyčka ----------
  let posledniHodiny = '';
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
    zasobaNode['zachytne']!.textContent = pr.cislo(s.stock.zachytne);
    zasobaNode['protidronove']!.textContent = pr.cislo(s.stock.protidronove);
    zasobaNode['stredni']!.textContent = pr.cislo(s.stock.stredni);
    zasobaNode['patriot']!.textContent = pr.cislo(s.stock.patriot);
    vzlety.textContent = t('noc.stihackyZbyva', { n: s.stihacka.vzletyZbyva });
    pauzaPopis.textContent = `${t('noc.pauza')} · ${pr.cislo(s.pausesLeft)}`;
    pauzaTl.setAttribute('aria-label', t('noc.pauzZbyva', { n: s.pausesLeft }));
    zneskodneno.textContent = pr.cislo(s.nightStats.kusuZneskodneno);
    proslo.textContent = pr.cislo(s.nightStats.kusuProslo);
    for (const k of ['zachytne', 'protidronove', 'stredni', 'patriot'] as const)
      zasobaNode[k]!.classList.toggle('dosla', s.stock[k] < 1);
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

  function snimek(cas: number): void {
    if (zruseno) return;
    const delta = predchozi ? Math.min(0.25, (cas - predchozi) / 1000) : 0;
    predchozi = cas;
    if (tutorial === 0) {
      akumulator += delta * rychlost;
      while (akumulator >= dt - 1e-9 && s.phase === 'noc') {
        step(s, udalosti);
        akumulator -= dt;
      }
    }
    if (s.phase !== 'noc') {
      zruseno = true;
      r.poFazi();
      return;
    }
    videne = visibleThreats(s);
    if (vybranaH !== null && !videne.some((h) => h.id === vybranaH)) vybranaH = null;
    aktualizujHud();
    obnovPanel();
    obnovBalistiku();
    tabulka.aktualizuj(vybranaMobilni(), videne);
    if (udalosti.length > 0) {
      mapa?.pridejUdalosti(udalosti, cas);
      udalosti = [];
    }
    mapa?.vykresli({
      state: s,
      svitani: Math.max(0, (s.time / b.casovani.delkaNoci - 0.82) * 3),
      vybranaJednotka: vybranaJ,
      vybranaHrozba: vybranaH,
      zvyraznit: [],
      zobrazHrozby: true,
      cas,
    });
    raf = requestAnimationFrame(snimek);
  }

  const klavesa = (e: KeyboardEvent): void => {
    if (e.code === 'Space' && tutorial === 0) {
      e.preventDefault();
      const res = r.poslat({ typ: 'pauza' });
      if (!res.ok) hlas(t(`duvody.${res.duvod}`));
    }
  };
  document.addEventListener('keydown', klavesa);

  let odhlasit: (() => void) | null = null;
  void r.zajistiMapu().then((m) => {
    if (zruseno) return;
    mapa = m;
    if (s.tick === 0) m.vycistiEfekty();
    r.zobrazMapu(true);
    const klik = (e: PointerEvent): void => {
      if (tutorial > 0) return;
      const h = m.hitHrozba(e.clientX, e.clientY);
      if (h !== null) {
        vybranaH = h;
        cekaPatriot = null;
        podpisPanelu = '';
        return;
      }
      const j = s.units.find((u) => u.id === m.hitJednotka(e.clientX, e.clientY));
      if (j?.druh === 'mobilni' && j.id !== vybranaJ) {
        vybranaJ = j.id;
        vybranaH = null;
        sestavCipy();
        return;
      }
      const hit = m.hitUsek(e.clientX, e.clientY);
      if (hit && vybranaMobilni()) presunout(hit.koridor, hit.usek);
      else vybranaH = null;
    };
    m.platno().addEventListener('pointerdown', klik);
    odhlasit = () => m.platno().removeEventListener('pointerdown', klik);
    raf = requestAnimationFrame(snimek);
  });

  return () => {
    zruseno = true;
    cancelAnimationFrame(raf);
    odhlasit?.();
    document.removeEventListener('keydown', klavesa);
    tutorialEl.remove();
    r.okno.classList.remove('zv-mapa', 'zv-tabulka', 'zv-hrozby', 'zv-hud');
  };
}
