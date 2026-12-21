// Co má hráč právě teď udělat. Čistá funkce nad stavem hry, rozhraní podle ní ukazuje
// jeden pokyn, šipku ve 3D a případně zvýrazní tlačítko.

import type { DruhHrozby, GameState, Unit, VisibleThreat } from '../sim';

export type CilUkazatele =
  | { typ: 'hrozba'; id: number }
  | { typ: 'jednotka'; id: string }
  | { typ: 'usek'; koridor: number; usek: number }
  | { typ: 'mesto'; koridor: number };

export interface Ukol {
  /** klíč textu ukol.<klic> */
  klic: string;
  /** koridor města, o které jde */
  koridor: number | null;
  uroven: 'klid' | 'akce' | 'poplach';
  ukazatel: CilUkazatele | null;
  /** co zvýraznit v rozhraní */
  prvek?: 'patriot' | 'stihacka' | 'nakup' | 'start' | 'jina';
}

const POMALE: DruhHrozby[] = ['vrtulovy', 'proudovy'];

function ukol(
  klic: string,
  koridor: number | null,
  uroven: Ukol['uroven'],
  ukazatel: CilUkazatele | null = null,
  prvek?: Ukol['prvek'],
): Ukol {
  return { klic, koridor, uroven, ukazatel, ...(prvek ? { prvek } : {}) };
}

export function stoji(u: Unit): boolean {
  return u.druh === 'mobilni' && u.koridor !== null && !u.presun;
}

/** Drony, na které právě dosáhne některá mobilní skupina. */
export function naDostrel(s: GameState, hrozby: VisibleThreat[]): VisibleThreat[] {
  return hrozby.filter(
    (h) =>
      POMALE.includes(h.druh) &&
      !h.odhalenaNavnada &&
      !h.zakazPalby &&
      s.units.some((u) => stoji(u) && u.koridor === h.koridor && u.usek === h.usek),
  );
}

export function muzeVzletnout(s: GameState): boolean {
  const f = s.stihacka;
  const cfg = s.balance.jednotky.stihacka;
  const odstup = Math.round((cfg.odstupVzletu ?? 0) / s.balance.casovani.dt);
  const bezi = f.vzletOtevrenOdTicku !== null && s.tick - f.vzletOtevrenOdTicku < odstup;
  return bezi ? f.ciluVeVzletu < (cfg.ciluNaVzlet ?? 0) : f.vzletyZbyva > 0;
}

/** Koridor s drony, ale bez kulometů, a volná skupina, která ho může krýt. */
export function navrhPresunu(
  s: GameState,
  hrozby: VisibleThreat[],
): { unitId: string; koridor: number; usek: number } | null {
  const drony = hrozby.filter((h) => POMALE.includes(h.druh) && !h.odhalenaNavnada);
  const kryje = (k: number): boolean =>
    s.units.some((u) => u.druh === 'mobilni' && (u.presun ? u.presun.koridor : u.koridor) === k);
  // auto jede pět sekund, má smysl jen k dronům, které jsou ještě daleko
  const cil = drony.filter((h) => h.poloha < 1.6 && !kryje(h.koridor))[0];
  if (!cil) return null;
  const volna = s.units.find((u) => stoji(u) && !drony.some((h) => h.koridor === u.koridor));
  return volna ? { unitId: volna.id, koridor: cil.koridor, usek: 2 } : null;
}

export interface Pohled {
  vybranaJednotka: string | null;
  vybranaHrozba: number | null;
}

/** Pokyn pro noc na mapě. */
export function ukolNoci(s: GameState, hrozby: VisibleThreat[], p: Pohled): Ukol {
  const bal = hrozby.find((h) => h.druh === 'balisticka');
  if (bal) {
    const baterie = s.units.filter((u) => u.druh === 'patriot' && u.koridor === bal.koridor);
    const cil: CilUkazatele = { typ: 'mesto', koridor: bal.koridor };
    if (baterie.length === 0) return ukol('bezPatriotu', bal.koridor, 'poplach', cil);
    if (s.stock.patriot < 1 || !baterie.some((u) => s.tick >= u.prebitiDoTicku))
      return ukol('patriotNabiji', bal.koridor, 'poplach', cil);
    return ukol('patriot', bal.koridor, 'poplach', { typ: 'hrozba', id: bal.id }, 'patriot');
  }
  const vybrana = s.units.find((u) => u.id === p.vybranaJednotka);
  if (vybrana) {
    const n = navrhPresunu(s, hrozby);
    return ukol(
      'kamPresun',
      null,
      'akce',
      n ? { typ: 'usek', koridor: n.koridor, usek: n.usek } : null,
    );
  }
  const plocha = hrozby.find((h) => h.druh === 'plocha');
  if (plocha && muzeVzletnout(s)) {
    if (p.vybranaHrozba === plocha.id)
      return ukol('stihackaPosli', plocha.koridor, 'akce', null, 'stihacka');
    return ukol('stihacka', plocha.koridor, 'akce', { typ: 'hrozba', id: plocha.id });
  }
  const dostrel = naDostrel(s, hrozby);
  if (dostrel.some((h) => h.nasviceno)) return ukol('strili', null, 'klid');
  const nej = [...dostrel].sort((a, b) => b.poloha - a.poloha || a.id - b.id)[0];
  if (nej) return ukol('nasvit', nej.koridor, 'akce', { typ: 'hrozba', id: nej.id });
  const presun = navrhPresunu(s, hrozby);
  if (presun) return ukol('presun', presun.koridor, 'akce', { typ: 'jednotka', id: presun.unitId });
  return ukol(hrozby.length > 0 ? 'cekej' : 'klid', null, 'klid');
}

/** Pokyn u kulometu. */
export function ukolStrelce(neciLeti: boolean, zamereno: boolean, bal: Ukol | null): Ukol {
  if (bal && bal.uroven === 'poplach') return bal;
  if (!neciLeti) return ukol('strelecPrazdno', null, 'klid', null, 'jina');
  return ukol(zamereno ? 'strelecPal' : 'strelecMir', null, 'akce');
}

/** Pokyn před nocí. */
export function ukolRozmisteni(s: GameState, vybrana: string | null): Ukol {
  if (vybrana) return ukol('umisti', null, 'akce');
  if (s.stock.zachytne < 1 && s.budget >= s.balance.jednotky.zachytne.cenaZasahu)
    return ukol('nakup', null, 'akce', null, 'nakup');
  return ukol('zacni', null, 'klid', null, 'start');
}
