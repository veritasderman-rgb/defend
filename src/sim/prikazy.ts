// Příkazy hráče, ranní ekonomika, údery, pomoc a vyhodnocení konce.

import { vzletyNoci } from './balance';
import { dobaVKrocich, ucinnost } from './boj';
import { vytvorFronuZrodu, novaStatistika, pripravBrifink, round6 } from './scenar';
import { nahodne } from './rng';
import { vydejMunici, zneskodni } from './boj';
import type {
  Command,
  CommandResult,
  DruhUderu,
  Duvod,
  Faze,
  GameState,
  Konec,
  KlicUcinnosti,
  Threat,
  Unit,
} from './types';

const OK: CommandResult = { ok: true };

function odmitni(duvod: Duvod): CommandResult {
  return { ok: false, duvod };
}

function vFazi(state: GameState, faze: Faze): boolean {
  return state.phase === faze;
}

function najdiJednotku(state: GameState, id: string): Unit | undefined {
  return state.units.find((u) => u.id === id);
}

function najdiHrozbu(state: GameState, id: number): Threat | undefined {
  return state.threats.find((t) => t.id === id);
}

function platnaPoloha(state: GameState, koridor: number, usek: number): Duvod | null {
  const b = state.balance;
  if (!Number.isInteger(koridor) || koridor < 0 || koridor >= b.mapa.koridory.length)
    return 'neplatny-koridor';
  if (!Number.isInteger(usek) || usek < 0 || usek >= b.mapa.pocetUseku) return 'neplatny-usek';
  return null;
}

// ---------- ekonomika a konec ----------

/** Bonus za energetické uzly s odolností aspoň na hranici (po omezení stropy). */
export function ranniBonus(state: GameState): number {
  const e = state.balance.ekonomika;
  const hranice = state.balance.konce.odolnostMin;
  const uzlu = state.targets.filter((t) => t.druh === 'energeticky' && t.hp >= hranice).length;
  const naRano = Math.min(uzlu * e.bonusEnergetika, e.bonusMaxZaRano);
  return Math.max(0, Math.min(naRano, e.bonusMaxZaHru - state.bonusVyplaceno));
}

export function pocetCiluNadHranici(state: GameState): number {
  const hranice = state.balance.konce.odolnostMin;
  return state.targets.filter((t) => t.hp >= hranice).length;
}

/** Vyhodnotí konec podle počtu cílů nad hranicí a zbylého rozpočtu. */
export function vyhodnotKonec(state: GameState): Konec {
  const k = state.balance.konce;
  if (pocetCiluNadHranici(state) < k.cileMin) return 'tezke-ztraty';
  return state.budget >= k.odvetaMinRozpocet ? 'odveta' : 'ubraneno';
}

function doruc(state: GameState): void {
  const p = state.balance.pomoc.balicky;
  const co = state.aid.arriving;
  if (co) {
    const kusu =
      co === 'zachytne'
        ? p.zachytne.zasahy
        : co === 'stredni'
          ? p.stredni.strely
          : p.patriot.strely;
    state.stock[co] += kusu;
    state.aid.zbyva[co] += kusu;
    state.aid.delivered += 1;
  }
  state.aid.requestedThisNight = null;
  state.aid.arriving = null;
  state.aid.late = false;
}

function dalsiNoc(state: GameState): CommandResult {
  if (!vFazi(state, 'rano')) return odmitni('spatna-faze');
  const b = state.balance;
  if (state.night >= b.casovani.pocetNoci) {
    state.ending = vyhodnotKonec(state);
    state.phase = state.ending === 'odveta' ? 'odveta' : 'konec';
    return OK;
  }
  const bonus = ranniBonus(state);
  state.bonusVyplaceno += bonus;
  state.budget += b.ekonomika.ranniPrijem + bonus;
  // noční opravy: každý cíl získá zpět část odolnosti (bonus se počítá ze stavu před opravou)
  for (const t of state.targets) t.hp = Math.min(b.cile.odolnost, t.hp + b.cile.opravaZaRano);
  doruc(state);
  state.night = (state.night + 1) as GameState['night'];
  state.strikesRano = { sklad: 0, letiste: 0 };
  state.phase = 'brifink';
  state.threats = [];
  state.spawnQueue = [];
  state.tick = 0;
  state.time = 0;
  pripravBrifink(state);
  return OK;
}

// ---------- údery ----------

function uder(state: GameState, cil: DruhUderu, zaverecny: boolean): CommandResult {
  const b = state.balance;
  const u = b.udery;
  if (cil !== 'sklad' && cil !== 'letiste' && cil !== 'rafinerie') return odmitni('neplatny-uder');
  const cfg = u[cil];
  if (state.budget < cfg.cena) return odmitni('malo-penez');
  if (!zaverecny) {
    if (u.posledniRanoZakaz && state.night >= b.casovani.pocetNoci) return odmitni('posledni-rano');
    if (cil === 'sklad') {
      if (state.strikesRano.sklad >= (cfg.limitZaRano ?? Infinity)) return odmitni('limit-uderu');
      if (state.strikes.sklad >= (cfg.limitCelkem ?? Infinity)) return odmitni('limit-uderu');
    } else if (cil === 'letiste') {
      if (state.strikes.letiste || state.strikesRano.letiste >= (cfg.limitZaRano ?? Infinity))
        return odmitni('limit-uderu');
    }
  }
  state.budget -= cfg.cena;
  state.utracenoUdery += cfg.cena;
  if (cil === 'sklad') {
    state.strikes.sklad += 1;
    state.strikesRano.sklad += 1;
    if (!zaverecny) state.mods.drony = round6(state.strikes.sklad * (u.sklad.oslabeniDronu ?? 0));
  } else if (cil === 'letiste') {
    state.strikes.letiste = true;
    state.strikesRano.letiste += 1;
    if (!zaverecny) state.mods.plocheDrahyNoc5 = u.letiste.oslabeniPlocheNoc5 ?? 0;
  } else {
    state.strikes.rafinerie += 1;
  }
  return OK;
}

// ---------- noc ----------

function zacitNoc(state: GameState): CommandResult {
  if (!vFazi(state, 'rozmisteni')) return odmitni('spatna-faze');
  const b = state.balance;
  state.tick = 0;
  state.time = 0;
  state.threats = [];
  state.spawnQueue = vytvorFronuZrodu(state);
  state.pausesLeft = b.casovani.pauzyZaNoc;
  state.pauzaKroku = 0;
  state.nasviceni = null;
  state.stihacka = {
    vzletyZbyva: vzletyNoci(b, state.night),
    vzletOtevrenOdTicku: null,
    ciluVeVzletu: 0,
  };
  for (const u of state.units) {
    u.prebitiDoTicku = 0;
    u.presun = null;
  }
  const s = novaStatistika(state.night, b.mapa.koridory.length, state.budget);
  for (const sp of state.spawnQueue) {
    if (sp.druh === 'navnada') {
      s.navnadKusu += sp.kusu;
    } else {
      s.kusuCelkem += sp.kusu;
      s.skupinCelkem += 1;
    }
  }
  state.nightStats = s;
  state.phase = 'noc';
  return OK;
}

function stihacka(state: GameState, threatId: number): CommandResult {
  if (!vFazi(state, 'noc')) return odmitni('spatna-faze');
  const t = najdiHrozbu(state, threatId);
  if (!t) return odmitni('neznamy-cil');
  const b = state.balance;
  const cfg = b.jednotky.stihacka;
  const f = state.stihacka;
  const odstup = dobaVKrocich(b, cfg.odstupVzletu ?? 0);
  const maOtevreny =
    f.vzletOtevrenOdTicku !== null &&
    state.tick - f.vzletOtevrenOdTicku < odstup &&
    f.ciluVeVzletu < (cfg.ciluNaVzlet ?? 0);
  if (maOtevreny) {
    f.ciluVeVzletu += 1;
  } else {
    const jeVOdstupu =
      f.vzletOtevrenOdTicku !== null && state.tick - f.vzletOtevrenOdTicku < odstup;
    if (jeVOdstupu) return odmitni(f.vzletyZbyva > 0 ? 'letka-se-pripravuje' : 'zadne-vzlety');
    if (f.vzletyZbyva <= 0) return odmitni('zadne-vzlety');
    f.vzletyZbyva -= 1;
    f.vzletOtevrenOdTicku = state.tick;
    f.ciluVeVzletu = 1;
  }
  state.nightStats.municeUSD += cfg.realnaCenaZasahu;
  const uspech = nahodne(state) < ucinnost(b, 'stihacka', t.druh);
  if (uspech) zneskodni(state, t);
  return { ok: true, zneskodneno: uspech };
}

function patriot(state: GameState, unitId: string, threatId: number, pocet: 1 | 2): CommandResult {
  if (!vFazi(state, 'noc')) return odmitni('spatna-faze');
  const b = state.balance;
  const u = najdiJednotku(state, unitId);
  if (!u) return odmitni('neznama-jednotka');
  if (u.druh !== 'patriot') return odmitni('jen-patriot');
  if (u.koridor === null) return odmitni('nerozmistena');
  if (pocet !== 1 && pocet !== 2) return odmitni('neplatny-pocet');
  const t = najdiHrozbu(state, threatId);
  if (!t) return odmitni('neznamy-cil');
  if (t.koridor !== u.koridor) return odmitni('mimo-dosah-mesta');
  if (state.tick < u.prebitiDoTicku) return odmitni('preb-jiji-se');
  if (state.stock.patriot < pocet) return odmitni('nedostatek-strel');
  const cfg = b.jednotky.patriot;
  const zPomoci = vydejMunici(state, 'patriot', pocet);
  state.nightStats.municeUSD += pocet * cfg.realnaCenaZasahu;
  u.prebitiDoTicku = state.tick + dobaVKrocich(b, cfg.prebiti);
  const klic: KlicUcinnosti = pocet === 2 ? 'patriot2' : 'patriot1';
  const uspech = nahodne(state) < ucinnost(b, klic, t.druh);
  if (uspech) zneskodni(state, t, zPomoci);
  const naDron = t.druh === 'vrtulovy' || t.druh === 'proudovy' || t.druh === 'navnada';
  if (naDron)
    return {
      ok: true,
      zneskodneno: uspech,
      varovani: 'patriot-na-dron',
      pomerNakladu: b.patriot.varovaniPomer,
    };
  return { ok: true, zneskodneno: uspech };
}

// ---------- hlavní vstup ----------

export function command(state: GameState, cmd: Command): CommandResult {
  const b = state.balance;
  switch (cmd.typ) {
    case 'zadostOPomoc': {
      if (!vFazi(state, 'brifink')) return odmitni('spatna-faze');
      if (!(cmd.balicek in b.pomoc.balicky)) return odmitni('neplatny-balicek');
      if (state.aid.requestedThisNight !== null) return odmitni('uz-zadano');
      state.aid.requestedThisNight = cmd.balicek;
      if (state.night >= b.casovani.pocetNoci) {
        state.aid.arriving = null;
        state.aid.late = true;
        return { ok: true, pozde: true };
      }
      state.aid.arriving = cmd.balicek;
      return OK;
    }
    case 'dokoncitBrifink': {
      if (!vFazi(state, 'brifink')) return odmitni('spatna-faze');
      state.phase = 'rozmisteni';
      return OK;
    }
    case 'koupit': {
      if (!vFazi(state, 'rozmisteni')) return odmitni('spatna-faze');
      const cfg = b.jednotky[cmd.druh];
      if (!cfg || !cfg.kupuje || !cfg.zasoba) return odmitni('neplatny-balicek');
      if (!Number.isInteger(cmd.pocetZasahu) || cmd.pocetZasahu < 1)
        return odmitni('neplatny-pocet');
      const cena = cmd.pocetZasahu * cfg.cenaZasahu;
      if (cena > state.budget) return odmitni('malo-penez');
      state.budget -= cena;
      state.utracenoNakup += cena;
      state.stock[cfg.zasoba] += cmd.pocetZasahu;
      return OK;
    }
    case 'rozmistit': {
      if (!vFazi(state, 'rozmisteni')) return odmitni('spatna-faze');
      const u = najdiJednotku(state, cmd.unitId);
      if (!u) return odmitni('neznama-jednotka');
      if (u.druh === 'stihacka') return odmitni('nelze-rozmistit');
      const chyba = platnaPoloha(state, cmd.koridor, u.druh === 'patriot' ? 0 : cmd.usek);
      if (chyba) return odmitni(chyba);
      u.koridor = cmd.koridor;
      u.usek = u.druh === 'patriot' ? b.mapa.pocetUseku - 1 : cmd.usek;
      return OK;
    }
    case 'stahnout': {
      if (!vFazi(state, 'rozmisteni')) return odmitni('spatna-faze');
      const u = najdiJednotku(state, cmd.unitId);
      if (!u) return odmitni('neznama-jednotka');
      if (u.druh === 'stihacka') return odmitni('nelze-rozmistit');
      if (u.koridor === null) return odmitni('nerozmistena');
      u.koridor = null;
      return OK;
    }
    case 'zacitNoc':
      return zacitNoc(state);
    case 'presunout': {
      if (!vFazi(state, 'noc')) return odmitni('spatna-faze');
      const u = najdiJednotku(state, cmd.unitId);
      if (!u) return odmitni('neznama-jednotka');
      if (u.druh !== 'mobilni') return odmitni('jen-mobilni');
      const chyba = platnaPoloha(state, cmd.koridor, cmd.usek);
      if (chyba) return odmitni(chyba);
      if (u.koridor === null) return odmitni('nerozmistena');
      if (u.presun) return odmitni('uz-v-pohybu');
      if (u.koridor === cmd.koridor && u.usek === cmd.usek) return odmitni('uz-tam');
      u.presun = {
        koridor: cmd.koridor,
        usek: cmd.usek,
        doTicku: state.tick + dobaVKrocich(b, b.casovani.presunMobilni),
      };
      return OK;
    }
    case 'stihacka':
      return stihacka(state, cmd.threatId);
    case 'patriot':
      return patriot(state, cmd.unitId, cmd.threatId, cmd.pocet);
    case 'nasvitit': {
      if (!vFazi(state, 'noc')) return odmitni('spatna-faze');
      const t = najdiHrozbu(state, cmd.threatId);
      if (!t) return odmitni('neznamy-cil');
      if (ucinnost(b, 'mobilni', t.druh) <= 0) return odmitni('svetlomet-nedosahne');
      state.nasviceni = {
        threatId: t.id,
        doTicku: state.tick + dobaVKrocich(b, b.svetlomet.trvani),
      };
      return OK;
    }
    case 'zakazPalby': {
      if (!vFazi(state, 'noc')) return odmitni('spatna-faze');
      const t = najdiHrozbu(state, cmd.threatId);
      if (!t) return odmitni('neznamy-cil');
      t.zakaz = cmd.ano;
      return OK;
    }
    case 'pauza': {
      if (!vFazi(state, 'noc')) return odmitni('spatna-faze');
      if (state.pauzaKroku > 0) return odmitni('pauza-bezi');
      if (state.pausesLeft <= 0) return odmitni('zadne-pauzy');
      state.pausesLeft -= 1;
      state.pauzaKroku = dobaVKrocich(b, b.casovani.delkaPauzy);
      return OK;
    }
    case 'uder': {
      if (!vFazi(state, 'rano')) return odmitni('spatna-faze');
      return uder(state, cmd.cil, false);
    }
    case 'dalsiNoc':
      return dalsiNoc(state);
    case 'zaverecnaOdveta': {
      if (!vFazi(state, 'odveta')) return odmitni('spatna-faze');
      const r = uder(state, cmd.cil, true);
      if (!r.ok) return r;
      state.zaverecnyUder = cmd.cil;
      state.phase = 'konec';
      return OK;
    }
    default: {
      const _vycerpano: never = cmd;
      return _vycerpano;
    }
  }
}
