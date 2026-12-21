// Uložení hry do localStorage. Uložená hra je nedůvěryhodný vstup: tvar a rozsahy se ověří
// a stav se postaví znovu jen z ověřených hodnot. Při pochybnosti se uložení zahodí.

import { vychoziBalance } from '../sim';
import type { Balance, DruhBalicku, Faze, GameState, Konec, NightStats } from '../sim';

export const KLIC = 'defend-ukraine.hra.v1';
export const VERZE = 2;
const FAZE_K_ULOZENI: Faze[] = ['brifink', 'rozmisteni', 'rano', 'odveta', 'konec'];
const BALICKY: DruhBalicku[] = ['zachytne', 'stredni', 'patriot'];
const KONCE: Konec[] = ['odveta', 'ubraneno', 'tezke-ztraty'];
const DRUHY_HROZEB = ['vrtulovy', 'proudovy', 'navnada', 'plocha', 'balisticka'];
const MAX_PENEZ = 1e9;

type Surove = Record<string, unknown>;

function objekt(x: unknown): Surove | null {
  return x !== null && typeof x === 'object' && !Array.isArray(x) ? (x as Surove) : null;
}
function cislo(x: unknown, min: number, max: number): number | null {
  return typeof x === 'number' && Number.isFinite(x) && x >= min && x <= max ? x : null;
}
function cele(x: unknown, min: number, max: number): number | null {
  const c = cislo(x, min, max);
  return c !== null && Number.isInteger(c) ? c : null;
}
function jeVSeznamu<T extends string>(x: unknown, seznam: readonly T[]): T | null {
  return typeof x === 'string' && (seznam as readonly string[]).includes(x) ? (x as T) : null;
}

function statistika(x: unknown, koridoru: number): NightStats | null {
  const o = objekt(x);
  if (!o) return null;
  const klice = [
    'noc',
    'kusuCelkem',
    'kusuZneskodneno',
    'kusuProslo',
    'navnadKusu',
    'navnadZneskodneno',
    'skupinCelkem',
    'skupinZneskodneno',
    'skupinProslo',
    'zasahyObytne',
    'zasahyEnergie',
    'bodyEnergie',
    'mrtviPresne',
    'zranenychPresne',
    'mrtvi',
    'zranenych',
    'municeUSD',
    'mestaBezProudu',
    'cileNad50',
    'rozpoctNaKonci',
    'kusuPomoci',
    'kusuBezMunice',
  ] as const;
  const out: Record<string, unknown> = {};
  for (const k of klice) {
    const c = cislo(o[k], 0, MAX_PENEZ);
    if (c === null) return null;
    out[k] = c;
  }
  const zm = o['zasahyMesta'];
  if (!Array.isArray(zm) || zm.length !== koridoru) return null;
  const zasahy: number[] = [];
  for (const z of zm) {
    const c = cele(z, 0, 1000);
    if (c === null) return null;
    zasahy.push(c);
  }
  out['zasahyMesta'] = zasahy;
  return out as unknown as NightStats;
}

/**
 * Ověří uložený objekt a vrátí nový GameState, nebo null.
 * Balance se nikdy nebere z uložení, vždy je to výchozí balance z balance.json.
 */
export function overStav(raw: unknown, balance: Balance = vychoziBalance): GameState | null {
  const o = objekt(raw);
  if (!o) return null;
  const nK = balance.mapa.koridory.length;
  const nUseku = balance.mapa.pocetUseku;

  const faze = jeVSeznamu(o['phase'], FAZE_K_ULOZENI);
  const noc = cele(o['night'], 1, balance.casovani.pocetNoci);
  const rng = cele(o['rng'], 0, 4294967295);
  const rozpocet = cislo(o['budget'], 0, MAX_PENEZ);
  if (faze === null || noc === null || rng === null || rozpocet === null) return null;

  // zásoby
  const zas = objekt(o['stock']);
  if (!zas) return null;
  const stock = {
    zachytne: cele(zas['zachytne'], 0, 100000),
    protidronove: cele(zas['protidronove'], 0, 100000),
    stredni: cele(zas['stredni'], 0, 100000),
    patriot: cele(zas['patriot'], 0, 100000),
  };
  if (Object.values(stock).some((v) => v === null)) return null;

  // cíle: přesně 2 na koridor, hp 0..odolnost
  const cile = o['targets'];
  if (!Array.isArray(cile) || cile.length !== nK * 2) return null;
  const targets: GameState['targets'] = [];
  for (let i = 0; i < cile.length; i++) {
    const c = objekt(cile[i]);
    if (!c) return null;
    const hp = cele(c['hp'], 0, balance.cile.odolnost);
    const koridor = cele(c['koridor'], 0, nK - 1);
    const druh = jeVSeznamu(c['druh'], ['obytna', 'energeticky'] as const);
    if (hp === null || koridor === null || druh === null) return null;
    if (koridor !== Math.floor(i / 2) || druh !== (i % 2 === 0 ? 'obytna' : 'energeticky'))
      return null;
    targets.push({ koridor, druh, hp });
  }

  // jednotky: stejná sada jako v nové hře
  const jed = o['units'];
  const ocekavane = Object.entries(balance.jednotky).flatMap(([druh, cfg]) =>
    Array.from({ length: cfg.pocet }, (_, i) => ({ id: `${druh}-${i + 1}`, druh })),
  );
  if (!Array.isArray(jed) || jed.length !== ocekavane.length) return null;
  const units: GameState['units'] = [];
  for (let i = 0; i < jed.length; i++) {
    const u = objekt(jed[i]);
    const e = ocekavane[i];
    if (!u || !e || u['id'] !== e.id || u['druh'] !== e.druh) return null;
    const koridor = u['koridor'] === null ? null : cele(u['koridor'], 0, nK - 1);
    const usek = cele(u['usek'], 0, nUseku - 1);
    if (usek === null || (u['koridor'] !== null && koridor === null)) return null;
    // uložená hra není ve fázi noc: žádné probíhající přesuny
    if (u['presun'] !== null) return null;
    units.push({
      id: e.id,
      druh: e.druh as GameState['units'][number]['druh'],
      koridor,
      usek,
      prebitiDoTicku: 0,
      presun: null,
    });
  }

  // pomoc
  const p = objekt(o['aid']);
  if (!p) return null;
  const zadano =
    p['requestedThisNight'] === null ? null : jeVSeznamu(p['requestedThisNight'], BALICKY);
  const prichazi = p['arriving'] === null ? null : jeVSeznamu(p['arriving'], BALICKY);
  const zb = objekt(p['zbyva']);
  const zbyva = {
    zachytne: cele(zb?.['zachytne'], 0, 100000),
    stredni: cele(zb?.['stredni'], 0, 100000),
    patriot: cele(zb?.['patriot'], 0, 100000),
  };
  if (Object.values(zbyva).some((v) => v === null)) return null;
  const doruceno = cele(p['delivered'], 0, balance.pomoc.maxBalicku);
  if (
    (p['requestedThisNight'] !== null && zadano === null) ||
    (p['arriving'] !== null && prichazi === null) ||
    doruceno === null ||
    typeof p['late'] !== 'boolean'
  )
    return null;

  // údery a oslabení
  const ud = objekt(o['strikes']);
  const udR = objekt(o['strikesRano']);
  const mods = objekt(o['mods']);
  if (!ud || !udR || !mods || typeof ud['letiste'] !== 'boolean') return null;
  const strikes = {
    sklad: cele(ud['sklad'], 0, 100),
    letiste: ud['letiste'],
    rafinerie: cele(ud['rafinerie'], 0, 100),
  };
  const strikesRano = { sklad: cele(udR['sklad'], 0, 100), letiste: cele(udR['letiste'], 0, 100) };
  const modsOk = {
    drony: cislo(mods['drony'], 0, 1),
    plocheDrahyNoc5: cislo(mods['plocheDrahyNoc5'], 0, 1),
  };
  if (
    strikes.sklad === null ||
    strikes.rafinerie === null ||
    strikesRano.sklad === null ||
    strikesRano.letiste === null ||
    modsOk.drony === null ||
    modsOk.plocheDrahyNoc5 === null
  )
    return null;

  // brífink a plán
  const br = objekt(o['brief']);
  const plan = objekt(o['plan']);
  if (
    !br ||
    !plan ||
    !Array.isArray(plan['hlavni']) ||
    !Array.isArray(br['hlavniSmery']) ||
    !Array.isArray(br['typy'])
  )
    return null;
  const hlavni = plan['hlavni'].map((x) => cele(x, 0, nK - 1));
  const smery = br['hlavniSmery'].map((x) => cele(x, 0, nK - 1));
  const typy = br['typy'].map((x) => jeVSeznamu(x, DRUHY_HROZEB));
  const brNoc = cele(br['noc'], 1, balance.casovani.pocetNoci);
  const odhadKusu = cele(br['odhadKusu'], 0, 100000);
  const odhadSkupin = cele(br['odhadSkupin'], 0, 100000);
  if (
    hlavni.length > nK ||
    smery.length > nK ||
    typy.length > DRUHY_HROZEB.length ||
    [...hlavni, ...smery, ...typy].some((x) => x === null) ||
    brNoc === null ||
    odhadKusu === null ||
    odhadSkupin === null ||
    typeof br['spravnyPocet'] !== 'boolean' ||
    typeof br['spravneSmery'] !== 'boolean'
  )
    return null;

  // historie nocí
  const hist = o['history'];
  if (!Array.isArray(hist) || hist.length > balance.casovani.pocetNoci) return null;
  const history: NightStats[] = [];
  for (const h of hist) {
    const s = statistika(h, nK);
    if (!s) return null;
    history.push(s);
  }
  const nightStats = statistika(o['nightStats'], nK);
  if (!nightStats) return null;

  const konecRaw = o['ending'];
  const ending = konecRaw === null ? null : jeVSeznamu(konecRaw, KONCE);
  if (konecRaw !== null && ending === null) return null;
  const zu = o['zaverecnyUder'];
  const zaverecnyUder =
    zu === null ? null : jeVSeznamu(zu, ['sklad', 'letiste', 'rafinerie'] as const);
  if (zu !== null && zaverecnyUder === null) return null;

  const bonus = cislo(o['bonusVyplaceno'], 0, MAX_PENEZ);
  const utrNakup = cislo(o['utracenoNakup'], 0, MAX_PENEZ);
  const utrUdery = cislo(o['utracenoUdery'], 0, MAX_PENEZ);
  const pauzy = cele(o['pausesLeft'], 0, balance.casovani.pauzyZaNoc);
  if (bonus === null || utrNakup === null || utrUdery === null || pauzy === null) return null;

  // konzistence fáze: konec i odveta jen po poslední noci, hodnocení jen s ukončením
  if (
    (faze === 'konec' || faze === 'odveta') &&
    (noc !== balance.casovani.pocetNoci || ending === null)
  )
    return null;
  if (faze !== 'konec' && faze !== 'odveta' && ending !== null) return null;
  if (
    history.length !==
    noc - 1 + (faze === 'rano' || faze === 'odveta' || faze === 'konec' ? 1 : 0)
  )
    return null;

  return {
    balance,
    rng,
    night: noc as GameState['night'],
    phase: faze,
    time: 0,
    tick: 0,
    budget: rozpocet,
    stock: stock as GameState['stock'],
    targets,
    units,
    threats: [],
    spawnQueue: [],
    nextThreatId: 1,
    mods: { drony: modsOk.drony, plocheDrahyNoc5: modsOk.plocheDrahyNoc5 },
    aid: {
      requestedThisNight: zadano,
      arriving: prichazi,
      delivered: doruceno,
      late: p['late'] as boolean,
      zbyva: zbyva as GameState['aid']['zbyva'],
    },
    strikes: { sklad: strikes.sklad, letiste: strikes.letiste, rafinerie: strikes.rafinerie },
    strikesRano: { sklad: strikesRano.sklad, letiste: strikesRano.letiste },
    pausesLeft: pauzy,
    pauzaKroku: 0,
    nasviceni: null,
    stihacka: { vzletyZbyva: 0, vzletOtevrenOdTicku: null, ciluVeVzletu: 0 },
    plan: { hlavni: hlavni as number[] },
    brief: {
      noc: brNoc,
      odhadKusu,
      odhadSkupin,
      hlavniSmery: smery as number[],
      typy: typy as GameState['brief']['typy'],
      spravnyPocet: br['spravnyPocet'] as boolean,
      spravneSmery: br['spravneSmery'] as boolean,
    },
    nightStats,
    history,
    bonusVyplaceno: bonus,
    utracenoNakup: utrNakup,
    utracenoUdery: utrUdery,
    ending,
    zaverecnyUder,
  };
}

/** Uloží stav (jen ve fázích mimo noc). Chyby úložiště se tiše ignorují. */
export function uloz(state: GameState): void {
  if (!FAZE_K_ULOZENI.includes(state.phase)) return;
  try {
    const { balance: _b, ...bezBalance } = state;
    void _b;
    localStorage.setItem(KLIC, JSON.stringify({ v: VERZE, stav: bezBalance }));
  } catch {
    /* plné úložiště, soukromý režim */
  }
}

/** Načte a ověří uloženou hru. Při jakékoli pochybnosti uložení smaže a vrátí null. */
export function nacti(balance: Balance = vychoziBalance): GameState | null {
  let text: string | null;
  try {
    text = localStorage.getItem(KLIC);
  } catch {
    return null;
  }
  if (text === null) return null;
  try {
    if (text.length > 200_000) throw new Error('příliš velké');
    const raw: unknown = JSON.parse(text);
    const o = objekt(raw);
    if (!o || o['v'] !== VERZE) throw new Error('verze');
    const stav = overStav(o['stav'], balance);
    if (!stav) throw new Error('tvar');
    return stav;
  } catch {
    smaz();
    return null;
  }
}

export function smaz(): void {
  try {
    localStorage.removeItem(KLIC);
  } catch {
    /* nic */
  }
}
