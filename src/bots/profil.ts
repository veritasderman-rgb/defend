// Jeden společný „mozek“ robota řízený profilem. Pasivní, průměrný a optimální
// robot se liší jen profilem: kolik toho dělají, jak rychle a s kolika chybami.

import { briefing, command, visibleThreats } from '../sim';
import type { Balance, DruhBalicku, DruhUderu, GameState, VisibleThreat } from '../sim';
import { nahodne } from '../sim/rng';
import type { Bot } from './bot';

export interface Profil {
  nazev: string;
  /** Jak rozmisťuje: výchozí rozmístění z balance, nebo podle odhadu rozvědky. */
  rozmisteni: 'vychozi' | 'brifink';
  /** Pořadí balíčků pomoci v nocích 1 až 4, null = nežádá. */
  pomoc: (DruhBalicku | null)[];
  /** Ranní údery po nocích 1 až 4, null = žádný. */
  udery: (DruhUderu | null)[];
  /** Nákup: pasivní jen levná munice, rovnoměrný podle zbylých nocí, plánovaný podle scénáře. */
  nakup: 'pasivni' | 'rovnomerny' | 'planovany';
  /** Plánovaný nákup: násobek rovnoměrného podílu rozpočtu na noc a rezerva na ranní úder. */
  nasobekPodilu: number;
  rezervaNaUder: number;
  /** Zpoždění reakce v krocích (0,1 s) a náhodná přidaná část. */
  reakce: number;
  jitter: number;
  /** Šance, že robot na událost vůbec nezareaguje. */
  vynechani: number;
  zakazujeNavnady: boolean;
  pouzivaPatriot: boolean;
  pouzivaStihacky: boolean;
  pohybujeMobilni: boolean;
  /** Úsek, kam se klade většina jednotek. */
  usek: number;
}

const VAHA_HROZBY: Record<string, number> = {
  plocha: 3,
  proudovy: 2,
  vrtulovy: 1,
  navnada: 0,
  balisticka: 0,
};

function nejmensiPodil<T>(pole: T[], klic: (x: T) => number): T | undefined {
  let nej: T | undefined;
  for (const x of pole) if (nej === undefined || klic(x) < klic(nej)) nej = x;
  return nej;
}

/** Vahy koridorů: hlavní směry z odhadu rozvědky dostávají podle balance větší podíl. */
function vahyKoridoru(b: Balance, hlavni: number[]): number[] {
  const n = b.mapa.koridory.length;
  const wH = b.koridory.hlavniPodil / Math.max(1, hlavni.length);
  const wO = (1 - b.koridory.hlavniPodil) / (n - hlavni.length);
  return Array.from({ length: n }, (_, k) => (hlavni.includes(k) ? wH : wO));
}

export function vytvorBota(profil: Profil, seed: number): Bot {
  const rng = { rng: (seed ^ 0x9e3779b9) >>> 0 };
  /** Kdy robot hrozbu poprvé uviděl a kdy na ni smí reagovat. */
  const vidim = new Map<number, number>();
  const hotovo = new Set<number>();

  const smiReagovat = (s: GameState, v: VisibleThreat): boolean => {
    let od = vidim.get(v.id);
    if (od === undefined) {
      od = s.tick + profil.reakce + Math.floor(nahodne(rng) * (profil.jitter + 1));
      vidim.set(v.id, od);
      if (nahodne(rng) < profil.vynechani) hotovo.add(v.id);
    }
    return !hotovo.has(v.id) && s.tick >= od;
  };

  // ---------- rozmístění ----------
  function rozmisti(s: GameState): void {
    const b = s.balance;
    if (profil.rozmisteni === 'vychozi') return;
    const w = vahyKoridoru(b, briefing(s).hlavniSmery);
    const pocet = w.map(() => 0);
    const vyberKoridor = (): number => {
      let nej = 0;
      let nejHodnota = -1;
      w.forEach((vaha, k) => {
        const h = vaha / (1 + (pocet[k] as number));
        if (h > nejHodnota) {
          nejHodnota = h;
          nej = k;
        }
      });
      return nej;
    };
    const dej = (druh: string, kolikata: number, koridor: number, usek: number): void => {
      command(s, { typ: 'rozmistit', unitId: `${druh}-${kolikata}`, koridor, usek });
    };
    // Patriot na hlavní směry, ostatní podle vah (D'Hondtovo rozdělení).
    const poradi = ['patriot', 'reb', 'stredni', 'protidronove', 'zachytne', 'mobilni'] as const;
    for (const druh of poradi) {
      const kusu = b.jednotky[druh].pocet;
      for (let i = 1; i <= kusu; i++) {
        const k = vyberKoridor();
        pocet[k] = (pocet[k] as number) + 1;
        const usek = druh === 'reb' ? 0 : druh === 'patriot' ? 3 : profil.usek;
        dej(druh, i, k, usek);
      }
    }
  }

  // ---------- nákup ----------
  function nakup(s: GameState): void {
    const b = s.balance;
    const zbyvaNoci = b.casovani.pocetNoci - s.night + 1;
    const cenaL = b.jednotky.zachytne.cenaZasahu;
    const cenaP = b.jednotky.protidronove.cenaZasahu;
    let castka: number;
    let podilProud: number;
    if (profil.nakup === 'pasivni') {
      castka = s.budget / zbyvaNoci;
      podilProud = s.night >= 3 ? 0.5 : 0;
    } else if (profil.nakup === 'rovnomerny') {
      castka = (s.budget / zbyvaNoci) * (0.85 + 0.3 * nahodne(rng));
      const typy = briefing(s).typy;
      podilProud = typy.includes('proudovy') ? 0.7 : 0;
    } else {
      // plánovaný: váhy nocí podle ceny plné obrany, jen dobrá rezerva na odvetu v 5. noci
      const cena = (n: number): number => {
        const sc = b.scenare[n - 1]!;
        return (sc.ikony.vrtulovy + sc.ikony.navnada) * cenaL + sc.ikony.proudovy * cenaP;
      };
      let zbytek = 0;
      for (let n = s.night; n <= b.casovani.pocetNoci; n++) zbytek += cena(n);
      castka =
        Math.max(0, s.budget - (s.night <= 4 ? profil.rezervaNaUder : 0)) *
        Math.min(1, Math.max(cena(s.night) / zbytek, profil.nasobekPodilu / zbyvaNoci));
      const sc = b.scenare[s.night - 1]!;
      const levne = sc.ikony.vrtulovy * cenaL;
      const proud = (sc.ikony.proudovy + sc.ikony.plocha * 0.3) * cenaP;
      podilProud = proud / Math.max(1, levne + proud);
      if (s.night === b.casovani.pocetNoci) {
        const nadHranici = s.targets.filter((t) => t.hp >= b.konce.odolnostMin).length;
        if (nadHranici >= b.konce.cileMin + 2)
          castka = Math.max(0, Math.min(castka, s.budget - b.konce.odvetaMinRozpocet));
      }
    }
    // kapacita jednotek za noc, ať se nehromadí munice, kterou nejde vystřelit
    const kapZ = Math.max(
      0,
      b.jednotky.zachytne.pocet * (b.casovani.delkaNoci / b.jednotky.zachytne.prebiti) * 1.2 -
        s.stock.zachytne,
    );
    const kapP = Math.max(
      0,
      b.jednotky.protidronove.pocet *
        (b.casovani.delkaNoci / b.jednotky.protidronove.prebiti) *
        1.2 -
        s.stock.protidronove,
    );
    const proud = Math.min(Math.floor((castka * podilProud) / cenaP), Math.floor(kapP));
    const levne = Math.min(Math.floor((castka * (1 - podilProud)) / cenaL), Math.floor(kapZ));
    if (proud > 0) command(s, { typ: 'koupit', druh: 'protidronove', pocetZasahu: proud });
    if (levne > 0) command(s, { typ: 'koupit', druh: 'zachytne', pocetZasahu: levne });
  }

  // ---------- noc ----------
  function ctiNoc(s: GameState): void {
    const b = s.balance;
    const viditelne = visibleThreats(s);
    const zive = new Set(viditelne.map((v) => v.id));
    for (const id of vidim.keys()) if (!zive.has(id)) vidim.delete(id);

    // zákaz palby na odhalené návnady
    if (profil.zakazujeNavnady) {
      for (const v of viditelne) {
        if (v.odhalenaNavnada && !v.zakazPalby && smiReagovat(s, v))
          command(s, { typ: 'zakazPalby', threatId: v.id, ano: true });
      }
    }

    // Patriot jen na balistické střely, salva 2 střel
    if (profil.pouzivaPatriot) {
      for (const v of viditelne) {
        if (v.druh !== 'balisticka' || hotovo.has(v.id) || !smiReagovat(s, v)) continue;
        const baterie = s.units.find(
          (u) => u.druh === 'patriot' && u.koridor === v.koridor && s.tick >= u.prebitiDoTicku,
        );
        if (!baterie || s.stock.patriot < 1) continue;
        const pocet = s.stock.patriot >= 2 ? 2 : 1;
        command(s, { typ: 'patriot', unitId: baterie.id, threatId: v.id, pocet });
        hotovo.add(v.id);
      }
    }

    // stíhačky na nejnebezpečnější cíle, které zrovna letí
    if (profil.pouzivaStihacky && s.tick % 5 === 0) {
      const kandidati = viditelne
        .filter((v) => !v.odhalenaNavnada && (VAHA_HROZBY[v.druh] ?? 0) > 0 && v.poloha >= 1)
        .sort(
          (a, c) => (VAHA_HROZBY[c.druh] ?? 0) - (VAHA_HROZBY[a.druh] ?? 0) || c.poloha - a.poloha,
        );
      const f = s.stihacka;
      const oteviram =
        f.vzletOtevrenOdTicku === null ||
        s.tick - f.vzletOtevrenOdTicku >= (b.jednotky.stihacka.odstupVzletu ?? 0) * 10;
      const mistoVeVzletu = !oteviram && f.ciluVeVzletu < (b.jednotky.stihacka.ciluNaVzlet ?? 0);
      const kdyzStoji =
        kandidati.length >= 3 || (kandidati[0] && (VAHA_HROZBY[kandidati[0].druh] ?? 0) >= 2);
      for (const v of kandidati) {
        if (!smiReagovat(s, v)) continue;
        if (!mistoVeVzletu && !(oteviram && f.vzletyZbyva > 0 && kdyzStoji)) break;
        const r = command(s, { typ: 'stihacka', threatId: v.id });
        if (!r.ok) break;
        hotovo.add(v.id);
        break;
      }
    }

    // mobilní skupiny za hrozbou
    if (profil.pohybujeMobilni && s.tick % 10 === 0) {
      const nebezpeci = new Array<number>(b.mapa.koridory.length).fill(0);
      for (const v of viditelne) {
        if (v.druh === 'balisticka' || v.usek > 1 || v.odhalenaNavnada) continue;
        nebezpeci[v.koridor] = (nebezpeci[v.koridor] as number) + v.kusu;
      }
      const mobilni = s.units.filter(
        (u) => u.druh === 'mobilni' && u.koridor !== null && !u.presun,
      );
      const zastoupeni = new Array<number>(b.mapa.koridory.length).fill(0);
      for (const u of s.units) {
        if (u.druh === 'mobilni' && u.koridor !== null)
          zastoupeni[u.koridor] = (zastoupeni[u.koridor] as number) + 1;
        if (u.presun) zastoupeni[u.presun.koridor] = (zastoupeni[u.presun.koridor] as number) + 1;
      }
      let cil = -1;
      let nej = 4;
      nebezpeci.forEach((n, k) => {
        const potreba = n - 5 * (zastoupeni[k] as number);
        if (potreba > nej) {
          nej = potreba;
          cil = k;
        }
      });
      if (cil >= 0 && nahodne(rng) >= profil.vynechani) {
        const volny = nejmensiPodil(
          mobilni.filter((u) => u.koridor !== cil),
          (u) =>
            (nebezpeci[u.koridor as number] as number) -
            5 * ((zastoupeni[u.koridor as number] as number) - 1),
        );
        if (
          volny &&
          (nebezpeci[volny.koridor as number] as number) <
            5 * (zastoupeni[volny.koridor as number] as number)
        ) {
          command(s, { typ: 'presunout', unitId: volny.id, koridor: cil, usek: profil.usek });
        }
      }
    }
  }

  // ---------- ráno a odveta ----------
  function raniUdery(s: GameState): void {
    const cil = profil.udery[s.night - 1];
    if (!cil) return;
    const b = s.balance;
    // nechat peníze na munici pro další noc
    const rezerva = s.night <= 3 ? 1_000_000 : 0;
    if (s.budget - b.udery[cil].cena + b.ekonomika.ranniPrijem < rezerva) return;
    command(s, { typ: 'uder', cil });
  }

  return {
    nazev: profil.nazev,
    brifink(s) {
      const balicek = profil.pomoc[s.night - 1];
      if (balicek) command(s, { typ: 'zadostOPomoc', balicek });
    },
    rozmisteni(s) {
      rozmisti(s);
      nakup(s);
    },
    tick(s) {
      ctiNoc(s);
    },
    rano(s) {
      raniUdery(s);
    },
    odveta(s) {
      for (const cil of ['rafinerie', 'letiste', 'sklad'] as const) {
        if (s.budget >= s.balance.udery[cil].cena) {
          command(s, { typ: 'zaverecnaOdveta', cil });
          return;
        }
      }
    },
  };
}
