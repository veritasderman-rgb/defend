// Scénář noci: počty po oslabení údery, fronta zrodů, brífink.

import { DRUHY_HROZEB } from './balance';
import { michej, nahodne, nahodneCele } from './rng';
import type {
  Balance,
  BriefingData,
  DruhCile,
  DruhHrozby,
  GameState,
  Koridor,
  NightStats,
  Spawn,
} from './types';

export function round6(x: number): number {
  return Math.round(x * 1e6) / 1e6;
}

/** Skutečné kusy podle scénáře noci po oslabení údery. */
export function pocetKusuNoci(state: GameState, noc: number): Record<DruhHrozby, number> {
  const sc = state.balance.scenare[noc - 1];
  if (!sc) throw new Error(`Scénář noci ${noc} neexistuje`);
  const { drony, plocheDrahyNoc5 } = state.mods;
  return {
    vrtulovy: Math.round(sc.kusy.vrtulovy * (1 - drony)),
    proudovy: Math.round(sc.kusy.proudovy * (1 - drony)),
    navnada: Math.round(sc.kusy.navnada * (1 - drony)),
    plocha: Math.round(sc.kusy.plocha * (1 - plocheDrahyNoc5)),
    balisticka: sc.kusy.balisticka,
  };
}

/** Rozdělí kusy daného druhu na skupiny (poslední může být menší). */
export function skupinyDruhu(state: GameState, druh: DruhHrozby, kusy: number): number[] {
  const velikost = state.balance.hrozby[druh].kusuNaIkonu;
  const out: number[] = [];
  let zbyva = kusy;
  while (zbyva > 0) {
    const k = Math.min(velikost, zbyva);
    out.push(k);
    zbyva -= k;
  }
  return out;
}

export function novaStatistika(noc: number, koridoru: number, rozpocet: number): NightStats {
  return {
    noc,
    kusuCelkem: 0,
    kusuZneskodneno: 0,
    kusuProslo: 0,
    navnadKusu: 0,
    navnadZneskodneno: 0,
    skupinCelkem: 0,
    skupinZneskodneno: 0,
    skupinProslo: 0,
    zasahyMesta: new Array<number>(koridoru).fill(0),
    zasahyObytne: 0,
    zasahyEnergie: 0,
    bodyEnergie: 0,
    mrtviPresne: 0,
    zranenychPresne: 0,
    mrtvi: 0,
    zranenych: 0,
    municeUSD: 0,
    mestaBezProudu: 0,
    cileNad50: 0,
    rozpoctNaKonci: rozpocet,
    kusuPomoci: 0,
    kusuBezMunice: 0,
  };
}

/**
 * Podíl cílů pro každý koridor: hlavní směry dostanou dohromady `hlavniPodil`
 * rozdělený podle vah, ostatní zbytek rozdělený podle vah.
 */
export function podilyKoridoru(b: Balance, hlavni: Koridor[]): number[] {
  const vahy = b.mapa.koridory.map((k) => k.vaha);
  let sumH = 0;
  let sumO = 0;
  vahy.forEach((w, k) => {
    if (hlavni.includes(k)) sumH += w;
    else sumO += w;
  });
  return vahy.map((w, k) =>
    hlavni.includes(k)
      ? (b.koridory.hlavniPodil * w) / sumH
      : ((1 - b.koridory.hlavniPodil) * w) / sumO,
  );
}

function vyberKoridor(state: GameState): Koridor {
  const podily = podilyKoridoru(state.balance, state.plan.hlavni);
  const r = nahodne(state);
  let kum = 0;
  for (let k = 0; k < podily.length; k++) {
    kum += podily[k] as number;
    if (r < kum) return k;
  }
  return podily.length - 1;
}

/** Vygeneruje frontu zrodů noci. Používá náhodu ze stavu. */
export function vytvorFronuZrodu(state: GameState): Spawn[] {
  const b = state.balance;
  const pocty = pocetKusuNoci(state, state.night);
  const pomerObytna = b.cile.pomerObytnaPodleNoci[state.night - 1] as number;

  interface Polozka {
    druh: DruhHrozby;
    kusu: number;
  }
  const bezBalistiky: Polozka[] = [];
  const balisticke: Polozka[] = [];
  for (const druh of DRUHY_HROZEB) {
    for (const kusu of skupinyDruhu(state, druh, pocty[druh])) {
      (druh === 'balisticka' ? balisticke : bezBalistiky).push({ druh, kusu });
    }
  }
  michej(state, bezBalistiky);

  const celkem = bezBalistiky.length + balisticke.length;
  const podily = b.vlny.podily;
  const vlnaBal = b.vlny.balistickaVlna;
  // Velikosti vln pro nebalistické cíle; balistické jdou vždy do určené vlny.
  const velikosti: number[] = [];
  let zbyva = bezBalistiky.length;
  for (let v = 0; v < podily.length; v++) {
    if (v === vlnaBal - 1) {
      velikosti.push(0);
      continue;
    }
    const chce = Math.round((podily[v] as number) * celkem);
    const dostane = Math.min(chce, zbyva);
    velikosti.push(dostane);
    zbyva -= dostane;
  }
  velikosti[vlnaBal - 1] = zbyva;

  const kroku = Math.round(b.vlny.delka / b.casovani.dt);
  const fronta: Spawn[] = [];
  let index = 0;
  const pridej = (p: Polozka, vlna: number): void => {
    const koridor = vyberKoridor(state);
    const cil: DruhCile = nahodne(state) < pomerObytna ? 'obytna' : 'energeticky';
    const tick = (vlna - 1) * kroku + nahodneCele(state, kroku);
    fronta.push({ tick, vlna, druh: p.druh, koridor, kusu: p.kusu, cil });
  };
  for (let v = 0; v < velikosti.length; v++) {
    for (let i = 0; i < (velikosti[v] as number); i++)
      pridej(bezBalistiky[index++] as Polozka, v + 1);
  }
  for (const p of balisticke) pridej(p, vlnaBal);
  // Stabilní řazení podle času; shodný čas drží pořadí vložení.
  return fronta
    .map((s, i) => ({ s, i }))
    .sort((a, c) => a.s.tick - c.s.tick || a.i - c.i)
    .map((x) => x.s);
}

/** Hlavní směry noci: vážený los bez vracení podle vah koridorů. */
function vyberHlavniSmery(state: GameState): Koridor[] {
  const vahy = state.balance.mapa.koridory.map((k) => k.vaha);
  const zbyva = vahy.map((_, i) => i);
  const vybrane: Koridor[] = [];
  for (let i = 0; i < state.balance.koridory.pocetHlavnichSmeru; i++) {
    const soucet = zbyva.reduce((a, k) => a + (vahy[k] as number), 0);
    const r = nahodne(state) * soucet;
    let kum = 0;
    let idx = zbyva.length - 1;
    for (let j = 0; j < zbyva.length; j++) {
      kum += vahy[zbyva[j] as number] as number;
      if (r < kum) {
        idx = j;
        break;
      }
    }
    vybrane.push(zbyva[idx] as number);
    zbyva.splice(idx, 1);
  }
  return vybrane.sort((a, c) => a - c);
}

/** Vybere hlavní směry noci a sestaví odhad rozvědky. Volá se při vstupu do brífinku. */
export function pripravBrifink(state: GameState): void {
  const b = state.balance;
  state.plan = { hlavni: vyberHlavniSmery(state) };
  const pocty = pocetKusuNoci(state, state.night);
  let kusy = 0;
  let skupin = 0;
  const typy: DruhHrozby[] = [];
  for (const d of DRUHY_HROZEB) {
    kusy += pocty[d];
    skupin += skupinyDruhu(state, d, pocty[d]).length;
    if (pocty[d] > 0) typy.push(d);
  }
  const spravnyPocet = nahodne(state) < b.rozvedka.presnost;
  const znamenko = nahodne(state) < 0.5 ? -1 : 1;
  const faktor = spravnyPocet ? 1 : 1 + znamenko * b.rozvedka.chybaPoctu;
  const spravneSmery = nahodne(state) < b.rozvedka.presnost;
  let smery = [...state.plan.hlavni];
  if (!spravneSmery) {
    const n = b.mapa.koridory.length;
    const ostatni = Array.from({ length: n }, (_, i) => i).filter((i) => !smery.includes(i));
    const kdo = nahodneCele(state, smery.length);
    smery[kdo] = ostatni[nahodneCele(state, ostatni.length)] as number;
    smery = smery.sort((a, c) => a - c);
  }
  const brief: BriefingData = {
    noc: state.night,
    odhadKusu: Math.round(kusy * faktor),
    odhadSkupin: Math.round(skupin * faktor),
    hlavniSmery: smery,
    typy,
    spravnyPocet,
    spravneSmery,
  };
  state.brief = brief;
}
