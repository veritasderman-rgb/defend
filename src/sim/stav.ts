// Vytvoření hry a čtení stavu pro hráče.

import { DRUHY_JEDNOTEK } from './balance';
import { jeNasviceno, usekHrozby } from './boj';
import { novaStatistika, pripravBrifink } from './scenar';
import type {
  Balance,
  Briefing,
  DruhZasoby,
  GameState,
  Target,
  Unit,
  VisibleThreat,
} from './types';

export function createGame(seed: number, balance: Balance): GameState {
  const stock: Record<DruhZasoby, number> = {
    zachytne: 0,
    protidronove: 0,
    stredni: 0,
    patriot: 0,
  };
  const units: Unit[] = [];
  for (const druh of DRUHY_JEDNOTEK) {
    const cfg = balance.jednotky[druh];
    if (cfg.zasoba) stock[cfg.zasoba] = cfg.pocatecniZasoba ?? 0;
    for (let i = 0; i < cfg.pocet; i++) {
      const vychozi = cfg.vychoziRozmisteni[i];
      units.push({
        id: `${druh}-${i + 1}`,
        druh,
        koridor: vychozi ? vychozi[0] : null,
        usek: vychozi ? vychozi[1] : 0,
        prebitiDoTicku: 0,
        presun: null,
      });
    }
  }
  const targets: Target[] = [];
  for (let k = 0; k < balance.mapa.koridory.length; k++) {
    targets.push({ koridor: k, druh: 'obytna', hp: balance.cile.odolnost });
    targets.push({ koridor: k, druh: 'energeticky', hp: balance.cile.odolnost });
  }
  const state: GameState = {
    balance,
    rng: seed >>> 0,
    night: 1,
    phase: 'brifink',
    time: 0,
    tick: 0,
    budget: balance.ekonomika.start,
    stock,
    targets,
    units,
    threats: [],
    spawnQueue: [],
    nextThreatId: 1,
    mods: { drony: 0, plocheDrahyNoc5: 0 },
    aid: {
      requestedThisNight: null,
      arriving: null,
      delivered: 0,
      late: false,
      zbyva: { zachytne: 0, stredni: 0, patriot: 0 },
    },
    strikes: { sklad: 0, letiste: false, rafinerie: 0 },
    strikesRano: { sklad: 0, letiste: 0 },
    pausesLeft: balance.casovani.pauzyZaNoc,
    pauzaKroku: 0,
    nasviceni: null,
    stihacka: { vzletyZbyva: 0, vzletOtevrenOdTicku: null, ciluVeVzletu: 0 },
    plan: { hlavni: [] },
    brief: {
      noc: 1,
      odhadKusu: 0,
      odhadSkupin: 0,
      hlavniSmery: [],
      typy: [],
      spravnyPocet: true,
      spravneSmery: true,
    },
    nightStats: novaStatistika(1, balance.mapa.koridory.length, balance.ekonomika.start),
    history: [],
    bonusVyplaceno: 0,
    utracenoNakup: 0,
    utracenoUdery: 0,
    ending: null,
    zaverecnyUder: null,
  };
  pripravBrifink(state);
  return state;
}

/** Co hráč vidí: neodhalená návnada se hlásí jako vrtulový Šáhed. */
export function visibleThreats(state: GameState): VisibleThreat[] {
  const b = state.balance;
  return state.threats
    .map((t) => ({
      id: t.id,
      koridor: t.koridor,
      poloha: t.poloha,
      usek: usekHrozby(b, t.poloha),
      druh:
        t.druh === 'navnada' && !t.odhaleno ? (b.hrozby.navnada.vypadaJako ?? 'vrtulovy') : t.druh,
      kusu: t.kusu,
      odhalenaNavnada: t.druh === 'navnada' && t.odhaleno,
      zakazPalby: t.zakaz,
      nasviceno: jeNasviceno(state, t),
    }))
    .sort((a, c) => a.id - c.id);
}

/** Odhad rozvědky pro aktuální noc (70% přesnost se rozhoduje při vstupu do brífinku). */
export function briefing(state: GameState): Briefing {
  const br = state.brief;
  return {
    noc: br.noc,
    odhadKusu: br.odhadKusu,
    odhadSkupin: br.odhadSkupin,
    hlavniSmery: [...br.hlavniSmery],
    typy: [...br.typy],
    lzeZadatOPomoc: state.phase === 'brifink' && state.aid.requestedThisNight === null,
  };
}
