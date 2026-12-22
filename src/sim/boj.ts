// Pravidla boje: pohyb hrozeb, palba jednotek, dopad, škody a oběti.

import { nahodne } from './rng';
import { round6 } from './scenar';
import type {
  Balance,
  BojovaUdalost,
  DruhHrozby,
  DruhUcinnosti,
  DruhZasoby,
  GameState,
  KlicUcinnosti,
  Target,
  Threat,
  Unit,
} from './types';

export function dobaVKrocich(b: Balance, sekundy: number): number {
  return Math.round(sekundy / b.casovani.dt);
}

export function casZeTicku(b: Balance, tick: number): number {
  return Math.round(tick * b.casovani.dt * 1000) / 1000;
}

/** Sloupec účinnosti pro daný druh hrozby (návnada se hodnotí jako vrtulový Šáhed). */
export function sloupecUcinnosti(b: Balance, druh: DruhHrozby): DruhUcinnosti {
  if (druh === 'navnada') return b.hrozby.navnada.vypadaJako ?? 'vrtulovy';
  return druh;
}

export function ucinnost(b: Balance, klic: KlicUcinnosti, druh: DruhHrozby): number {
  return b.ucinnost[klic][sloupecUcinnosti(b, druh)];
}

/** Pásmo 0 až (pocetUseku − 1), ve kterém je cíl. */
export function usekHrozby(b: Balance, poloha: number): number {
  return Math.min(b.mapa.pocetUseku - 1, Math.floor(poloha));
}

export function najdiCil(state: GameState, koridor: number, druh: Target['druh']): Target {
  const t = state.targets.find((x) => x.koridor === koridor && x.druh === druh);
  if (!t) throw new Error('Cíl neexistuje');
  return t;
}

function odeberHrozbu(state: GameState, t: Threat): void {
  const i = state.threats.indexOf(t);
  if (i >= 0) state.threats.splice(i, 1);
}

/** Odebere munici ze skladu. Vrací true, když v ní byl kus ze zahraniční pomoci. */
export function vydejMunici(state: GameState, zasoba: DruhZasoby, pocet: number): boolean {
  state.stock[zasoba] -= pocet;
  if (zasoba === 'protidronove') return false;
  const zPomoci = Math.min(pocet, state.aid.zbyva[zasoba]);
  state.aid.zbyva[zasoba] -= zPomoci;
  return zPomoci > 0;
}

export function zneskodni(state: GameState, t: Threat, zPomoci = false): void {
  const s = state.nightStats;
  if (t.druh === 'navnada') {
    s.navnadZneskodneno += t.kusu;
  } else {
    s.kusuZneskodneno += t.kusu;
    s.skupinZneskodneno += 1;
    if (zPomoci) s.kusuPomoci += t.kusu;
  }
  odeberHrozbu(state, t);
}

function obetiZaDruh(b: Balance, druh: DruhHrozby): { mrtvi: number; zranenych: number } {
  if (druh === 'plocha') return b.obeti.plocha;
  if (druh === 'balisticka') return b.obeti.balisticka;
  return b.obeti.skupinaDronu;
}

/** Očekávané oběti jednoho zásahu na obytnou čtvrť (bez zvýšení pod hranicí odolnosti). */
export function obetiZasahu(b: Balance, druh: DruhHrozby): { mrtvi: number; zranenych: number } {
  if (druh === 'navnada') return { mrtvi: 0, zranenych: 0 };
  return obetiZaDruh(b, druh);
}

function dopad(state: GameState, t: Threat, udalosti?: BojovaUdalost[]): void {
  const b = state.balance;
  const s = state.nightStats;
  odeberHrozbu(state, t);
  if (t.druh === 'navnada') return;
  udalosti?.push({ typ: 'dopad', druh: t.druh, koridor: t.koridor, cil: t.cil, kusu: t.kusu });
  s.kusuProslo += t.kusu;
  s.skupinProslo += 1;
  if (t.bezMunice) s.kusuBezMunice += t.kusu;
  const skoda = b.hrozby[t.druh].skoda;
  if (skoda <= 0) return;
  const cil = najdiCil(state, t.koridor, t.cil);
  const podHranici = cil.hp < b.konce.odolnostMin;
  s.zasahyMesta[t.koridor] = (s.zasahyMesta[t.koridor] as number) + 1;
  if (t.cil === 'obytna') {
    s.zasahyObytne += 1;
    const o = obetiZasahu(b, t.druh);
    const nasobek = podHranici && cil.druh === 'obytna' ? 1 + b.obeti.zvyseniPodObytne : 1;
    s.mrtviPresne = round6(s.mrtviPresne + o.mrtvi * nasobek);
    s.zranenychPresne = round6(s.zranenychPresne + o.zranenych * nasobek);
  } else {
    s.zasahyEnergie += 1;
    s.bodyEnergie += Math.min(skoda, cil.hp);
  }
  cil.hp = Math.max(0, cil.hp - skoda);
}

/** Popis výstřelu pro vykreslování. Neodhalená návnada se hlásí jako vrtulový Šáhed. */
export function udalostVystrelu(
  u: Pick<Unit, 'id' | 'druh'>,
  t: Threat,
  zasah: boolean,
): BojovaUdalost {
  return {
    typ: 'vystrel',
    druhJednotky: u.druh,
    unitId: u.id,
    threatId: t.id,
    druh: t.druh === 'navnada' && !t.odhaleno ? 'vrtulovy' : t.druh,
    odhaleno: t.odhaleno,
    kusu: t.kusu,
    koridor: t.koridor,
    poloha: t.poloha,
    zasah,
  };
}

/** REB hodí jednou za cíl při vstupu do úseku a odhalí návnadu. Vrací true, když cíl zničil. */
function vstupDoUseku(
  state: GameState,
  t: Threat,
  usek: number,
  udalosti?: BojovaUdalost[],
): boolean {
  const b = state.balance;
  for (const u of state.units) {
    if (u.druh !== 'reb' || u.koridor !== t.koridor || u.presun) continue;
    const dosah = b.jednotky.reb.dosah;
    if (usek < u.usek || usek > u.usek + dosah - 1) continue;
    if (t.druh === 'navnada') t.odhaleno = true;
    if (t.rebHodil.includes(u.id)) continue;
    t.rebHodil.push(u.id);
    if (t.zakaz) continue;
    const p = ucinnost(b, 'reb', t.druh);
    if (p > 0 && nahodne(state) < p) {
      udalosti?.push(udalostVystrelu(u, t, true));
      zneskodni(state, t);
      return true;
    }
  }
  return false;
}

function zrod(state: GameState, index: number, udalosti?: BojovaUdalost[]): void {
  const b = state.balance;
  const sp = state.spawnQueue.splice(index, 1)[0];
  if (!sp) return;
  const t: Threat = {
    id: state.nextThreatId++,
    druh: sp.druh,
    koridor: sp.koridor,
    poloha: 0,
    vek: 0,
    dobaPruletu: dobaVKrocich(b, b.hrozby[sp.druh].casPruletu),
    kusu: sp.kusu,
    cil: sp.cil,
    odhaleno: false,
    zakaz: false,
    rebHodil: [],
    bezMunice: false,
  };
  state.threats.push(t);
  vstupDoUseku(state, t, 0, udalosti);
}

/** Svítí hráč právě na tenhle cíl? */
export function jeNasviceno(state: GameState, t: Threat): boolean {
  const n = state.nasviceni;
  return n !== null && n.threatId === t.id && state.tick < n.doTicku;
}

/** Kulomety i piloti záchytných dronů míří očima, světlomet jim pomáhá. */
function naSvetlo(u: Unit): boolean {
  return u.druh === 'mobilni' || u.druh === 'zachytne';
}

/** Šance automatické palby včetně přídavku za světlomet. */
export function sanceZasahu(state: GameState, u: Unit, t: Threat): number {
  const p = ucinnost(state.balance, u.druh as KlicUcinnosti, t.druh);
  if (p <= 0 || !naSvetlo(u) || !jeNasviceno(state, t)) return p;
  const s = state.balance.svetlomet;
  return Math.min(1, p + (u.druh === 'mobilni' ? s.pridavekMobilni : s.pridavekZachytne));
}

function vystrelJednotky(state: GameState, u: Unit, udalosti?: BojovaUdalost[]): void {
  const b = state.balance;
  const cfg = b.jednotky[u.druh];
  if (u.koridor === null || u.presun || state.tick < u.prebitiDoTicku) return;
  // prázdná jednotka nestřílí, jen se poznamená, že cíl měla na dostřel
  const prazdna = cfg.zasoba !== null && cfg.zasoba !== undefined && state.stock[cfg.zasoba] < 1;
  const od = u.usek;
  const doU = Math.min(b.mapa.pocetUseku - 1, u.usek + cfg.dosah - 1);
  let nejlepsi: Threat | null = null;
  for (const t of state.threats) {
    if (t.koridor !== u.koridor || t.zakaz) continue;
    const sek = usekHrozby(b, t.poloha);
    if (sek < od || sek > doU) continue;
    if (ucinnost(b, u.druh as KlicUcinnosti, t.druh) <= 0) continue;
    if (prazdna) {
      t.bezMunice = true;
      continue;
    }
    // nasvícený cíl má přednost
    if (naSvetlo(u) && jeNasviceno(state, t)) {
      nejlepsi = t;
      break;
    }
    if (
      !nejlepsi ||
      t.poloha > nejlepsi.poloha ||
      (t.poloha === nejlepsi.poloha && t.id < nejlepsi.id)
    )
      nejlepsi = t;
  }
  if (!nejlepsi) return;
  const zPomoci = cfg.zasoba ? vydejMunici(state, cfg.zasoba, 1) : false;
  state.nightStats.municeUSD += cfg.realnaCenaZasahu;
  u.prebitiDoTicku = state.tick + dobaVKrocich(b, cfg.prebiti);
  const zasah = nahodne(state) < sanceZasahu(state, u, nejlepsi);
  udalosti?.push(udalostVystrelu(u, nejlepsi, zasah));
  if (zasah) zneskodni(state, nejlepsi, zPomoci);
}

/** Nabitá baterie bez střel vidí balistickou střelu na své město a nemá čím odpovědět. */
function oznacPrazdnyPatriot(state: GameState, u: Unit): void {
  if (u.koridor === null || state.stock.patriot >= 1 || state.tick < u.prebitiDoTicku) return;
  for (const t of state.threats)
    if (t.druh === 'balisticka' && t.koridor === u.koridor) t.bezMunice = true;
}

function posun(state: GameState, t: Threat, udalosti?: BojovaUdalost[]): void {
  const b = state.balance;
  const predtim = usekHrozby(b, t.poloha);
  t.vek += 1;
  t.poloha = Math.min(b.mapa.pocetUseku, (b.mapa.pocetUseku * t.vek) / t.dobaPruletu);
  const odhaleniPoloha = b.hrozby.navnada.odhaleniPoloha ?? 2;
  if (t.druh === 'navnada' && t.poloha >= odhaleniPoloha) t.odhaleno = true;
  const potom = usekHrozby(b, t.poloha);
  for (let s = predtim + 1; s <= potom; s++) {
    if (vstupDoUseku(state, t, s, udalosti)) return;
  }
  if (t.vek >= t.dobaPruletu) dopad(state, t, udalosti);
}

function uzavriNoc(state: GameState): void {
  const b = state.balance;
  const s = state.nightStats;
  // auto, které je při svítání na cestě, dojede
  for (const u of state.units) {
    if (!u.presun) continue;
    u.koridor = u.presun.koridor;
    u.usek = u.presun.usek;
    u.presun = null;
  }
  s.mrtvi = Math.round(s.mrtviPresne);
  s.zranenych = Math.round(s.zranenychPresne);
  s.mestaBezProudu = state.targets.filter(
    (t) => t.druh === 'energeticky' && t.hp < b.konce.odolnostMin,
  ).length;
  s.cileNad50 = state.targets.filter((t) => t.hp >= b.konce.odolnostMin).length;
  s.rozpoctNaKonci = state.budget;
  state.history.push({ ...s, zasahyMesta: [...s.zasahyMesta] });
  state.nasviceni = null;
  state.phase = 'rano';
  state.strikesRano = { sklad: 0, letiste: 0 };
}

/**
 * Jeden krok 0,1 s. Funguje jen ve fázi 'noc'. Do nepovinného pole `udalosti` zapíše výstřely a dopady
 * pro vykreslování. Na průběh hry ani na náhodu pole nemá vliv.
 */
export function step(state: GameState, udalosti?: BojovaUdalost[]): void {
  if (state.phase !== 'noc') return;
  if (state.pauzaKroku > 0) {
    state.pauzaKroku -= 1;
    return;
  }
  const b = state.balance;
  const n = state.nasviceni;
  if (n && (state.tick >= n.doTicku || !state.threats.some((t) => t.id === n.threatId)))
    state.nasviceni = null;
  while (
    state.spawnQueue.length > 0 &&
    (state.spawnQueue[0] as { tick: number }).tick <= state.tick
  )
    zrod(state, 0, udalosti);
  for (const u of state.units) {
    if (b.jednotky[u.druh].rezim === 'auto') vystrelJednotky(state, u, udalosti);
    else if (u.druh === 'patriot') oznacPrazdnyPatriot(state, u);
  }
  for (const t of [...state.threats]) posun(state, t, udalosti);
  state.tick += 1;
  state.time = casZeTicku(b, state.tick);
  for (const u of state.units) {
    if (u.presun && state.tick >= u.presun.doTicku) {
      u.koridor = u.presun.koridor;
      u.usek = u.presun.usek;
      u.presun = null;
    }
  }
  if (
    state.time >= b.casovani.delkaNoci &&
    state.threats.length === 0 &&
    state.spawnQueue.length === 0
  )
    uzavriNoc(state);
}
