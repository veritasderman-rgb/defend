// Co má hráč právě teď udělat. Čistá funkce nad stavem hry, rozhraní podle ní ukazuje
// jeden pokyn, šipku ve 3D a případně zvýrazní tlačítko.

import {
  obvyklyUsek,
  type DruhHrozby,
  type GameState,
  type Unit,
  type VisibleThreat,
} from '../sim';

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
  prvek?: 'patriot' | 'stihacka' | 'presun' | 'nakup' | 'start' | 'jina';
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

/** Drony, které má smysl nasvítit: dosáhnou na ně kulomety nebo záchytné drony s municí. */
export function naDostrel(s: GameState, hrozby: VisibleThreat[]): VisibleThreat[] {
  return hrozby.filter(
    (h) =>
      POMALE.includes(h.druh) &&
      !h.odhalenaNavnada &&
      !h.zakazPalby &&
      s.units.some(
        (u) =>
          u.koridor === h.koridor &&
          !u.presun &&
          (u.druh === 'mobilni' || (u.druh === 'zachytne' && s.stock.zachytne >= 1)) &&
          h.usek >= u.usek &&
          h.usek < u.usek + s.balance.jednotky[u.druh].dosah,
      ),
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
  return volna ? { unitId: volna.id, koridor: cil.koridor, usek: obvyklyUsek(s, 'mobilni') } : null;
}

export interface Pohled {
  vybranaJednotka: string | null;
}

/** Na koho pošle stíhačky jedno zmáčknutí: nejdřív řízené střely, pak drony nejblíž k městu. */
export function cileStihacek(s: GameState, hrozby: VisibleThreat[]): VisibleThreat[] {
  const strela = (h: VisibleThreat): number => (h.druh === 'plocha' ? 1 : 0);
  const f = s.stihacka;
  const naVzlet = s.balance.jednotky.stihacka.ciluNaVzlet ?? 0;
  const otevreny = f.vzletOtevrenOdTicku !== null && f.ciluVeVzletu < naVzlet;
  return hrozby
    .filter((h) => h.druh !== 'balisticka' && !h.odhalenaNavnada && !h.zakazPalby)
    .sort((a, b) => strela(b) - strela(a) || b.poloha - a.poloha || a.id - b.id)
    .slice(0, otevreny && !novyVzlet(s) ? naVzlet - f.ciluVeVzletu : naVzlet);
}

/** Uplynul od posledního vzletu dost dlouhý čas na další? */
function novyVzlet(s: GameState): boolean {
  const odstup = Math.round(
    (s.balance.jednotky.stihacka.odstupVzletu ?? 0) / s.balance.casovani.dt,
  );
  const od = s.stihacka.vzletOtevrenOdTicku;
  return od === null || s.tick - od >= odstup;
}

/** Je dronů u měst tolik, že je pozemní obrana nejspíš nestihne? */
function jeJichMoc(s: GameState, hrozby: VisibleThreat[]): boolean {
  const b = s.balance;
  const blizko = hrozby.filter(
    (h) => POMALE.includes(h.druh) && !h.odhalenaNavnada && h.usek >= b.mapa.pocetUseku / 2,
  );
  // jeden vzlet zůstává na řízené střely, když je rozvědka čeká
  const zbyva = s.stihacka.vzletyZbyva > (s.brief.typy.includes('plocha') ? 1 : 0);
  return zbyva && novyVzlet(s) && blizko.length >= (b.jednotky.stihacka.ciluNaVzlet ?? 0);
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
  if (plocha && muzeVzletnout(s))
    return ukol('stihacka', plocha.koridor, 'akce', { typ: 'hrozba', id: plocha.id }, 'stihacka');
  if (jeJichMoc(s, hrozby)) return ukol('stihackyPomoc', null, 'akce', null, 'stihacka');
  const dostrel = naDostrel(s, hrozby);
  const presun = navrhPresunu(s, hrozby);
  const svitim = dostrel.some((h) => h.nasviceno);
  // když světlomet drží cíl, je chvíle poslat auto do města bez kulometů
  if (svitim && !presun) return ukol('strili', null, 'klid');
  const nej = [...dostrel].sort((a, b) => b.poloha - a.poloha || a.id - b.id)[0];
  if (nej && !svitim) return ukol('nasvit', nej.koridor, 'akce', { typ: 'hrozba', id: nej.id });
  if (presun)
    return ukol(
      'presun',
      presun.koridor,
      'akce',
      { typ: 'mesto', koridor: presun.koridor },
      'presun',
    );
  return ukol(hrozby.length > 0 ? 'cekej' : 'klid', null, 'klid');
}

/** Pokyn u kulometu. */
export function ukolStrelce(neciLeti: boolean, zamereno: boolean, bal: Ukol | null): Ukol {
  if (bal && bal.uroven === 'poplach') return bal;
  if (!neciLeti) return ukol('strelecPrazdno', null, 'klid', null, 'jina');
  return ukol(zamereno ? 'strelecPal' : 'strelecMir', null, 'akce');
}

/** Pokyn před nocí. */
export function ukolRozmisteni(s: GameState): Ukol {
  if (s.units.some((u) => u.koridor === null && u.druh !== 'stihacka'))
    return ukol('zaloha', null, 'akce');
  if (s.stock.zachytne < 1 && s.budget >= s.balance.jednotky.zachytne.cenaZasahu)
    return ukol('nakup', null, 'akce', null, 'nakup');
  return ukol('zacni', null, 'klid', null, 'start');
}
