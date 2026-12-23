// Typy simulace. Žádná logika, žádný DOM.

export type DruhHrozby = 'vrtulovy' | 'proudovy' | 'navnada' | 'plocha' | 'balisticka';
export type DruhJednotky =
  'mobilni' | 'zachytne' | 'protidronove' | 'reb' | 'stredni' | 'stihacka' | 'patriot';
export type DruhZasoby = 'zachytne' | 'protidronove' | 'stredni' | 'patriot';
export type DruhNakupu = 'zachytne' | 'protidronove';
export type DruhBalicku = 'zachytne' | 'stredni' | 'patriot';
export type DruhCile = 'obytna' | 'energeticky';
export type DruhUderu = 'sklad' | 'letiste' | 'rafinerie';
export type Faze = 'brifink' | 'rozmisteni' | 'noc' | 'rano' | 'odveta' | 'konec';
export type Konec = 'odveta' | 'ubraneno' | 'tezke-ztraty';
export type Rezim = 'auto' | 'reb' | 'stihacka' | 'patriot';

/** Sloupce tabulky účinnosti (návnada se hodnotí jako sloupec `vypadaJako`). */
export type DruhUcinnosti = 'vrtulovy' | 'proudovy' | 'plocha' | 'balisticka';
export type KlicUcinnosti =
  | 'mobilni'
  | 'zachytne'
  | 'protidronove'
  | 'reb'
  | 'stredni'
  | 'stihacka'
  | 'patriot1'
  | 'patriot2';

// ---------- Balance (data/balance.json) ----------

export interface BalanceKoridor {
  id: string;
  nazev: string;
  odkud: string;
  mesto: string;
  /** herní váha koridoru při výběru hlavních směrů a rozdělení cílů */
  vaha: number;
}

export interface BalanceHrozba {
  nazev: string;
  kusuNaIkonu: number;
  casPruletu: number;
  skoda: number;
  cenaKusuMin: number;
  cenaKusuMax: number;
  cenaKusu: number;
  vypadaJako?: DruhUcinnosti;
  odhaleniPoloha?: number;
}

export interface BalanceJednotka {
  nazev: string;
  pocet: number;
  rezim: Rezim;
  dosahTyp: 'useky' | 'mesto' | 'mapa';
  dosah: number;
  prebiti: number;
  cenaZasahu: number;
  realnaCenaZasahu: number;
  kupuje: boolean;
  zasoba: DruhZasoby | null;
  pocatecniZasoba: number | null;
  vychoziRozmisteni: [number, number][];
  dronuNaZasah?: number;
  cenaDronu?: number;
  raketNaZasah?: number;
  cenaRakety?: number;
  /** vzlety letky v jednotlivých nocích */
  vzletyPodleNoci?: number[];
  ciluNaVzlet?: number;
  odstupVzletu?: number;
}

export type Pocty<K extends string> = Record<K, number>;

export interface BalanceScenar {
  noc: number;
  predloha: string;
  ucime: string;
  kusy: Pocty<DruhHrozby>;
  ikony: Pocty<DruhHrozby>;
}

export interface BalanceUder {
  nazev: string;
  kusuFP1: number;
  cena: number;
  oslabeniDronu?: number;
  oslabeniPlocheNoc5?: number;
  limitCelkem: number | null;
  limitZaRano: number | null;
}

export interface Balance {
  verze: number;
  poznamka: string;
  herniHodnoty: string[];
  casovani: {
    dt: number;
    pocetNoci: number;
    delkaNoci: number;
    delkaBrifinku: number;
    delkaRozmisteni: number;
    delkaRanniho: number;
    delkaOdvety: number;
    pauzyZaNoc: number;
    delkaPauzy: number;
    /** kolikrát rychleji běží noc, když hráč nemá co dělat */
    zrychleniKlidu: number;
    presunMobilni: number;
  };
  mapa: { pocetUseku: number; koridory: BalanceKoridor[] };
  cile: { odolnost: number; opravaZaRano: number; pomerObytnaPodleNoci: number[] };
  koridory: { hlavniPodil: number; pocetHlavnichSmeru: number };
  hrozby: Record<DruhHrozby, BalanceHrozba>;
  jednotky: Record<DruhJednotky, BalanceJednotka>;
  ucinnost: Record<KlicUcinnosti, Record<DruhUcinnosti, number>>;
  patriot: { varovaniPomer: number };
  /** hráč nasvítí skupinu dronů: mobilní skupiny na ni střílejí přednostně a přesněji */
  svetlomet: { trvani: number; pridavekMobilni: number; pridavekZachytne: number };
  ekonomika: {
    start: number;
    ranniPrijem: number;
    bonusEnergetika: number;
    bonusMaxZaRano: number;
    bonusMaxZaHru: number;
  };
  udery: {
    cenaFP1: number;
    sklad: BalanceUder;
    letiste: BalanceUder;
    rafinerie: BalanceUder;
    posledniRanoZakaz: boolean;
  };
  pomoc: {
    maxBalicku: number;
    /** příklad daru, kterým závěr hry přepočítá cenu záchytného dronu na lidi */
    prikladDaruUSD: number;
    balicky: {
      zachytne: { nazev: string; drony: number; zasahy: number; hodnotaUSD: number };
      stredni: { nazev: string; strely: number; hodnotaUSD: number };
      patriot: { nazev: string; strely: number; hodnotaUSD: number };
    };
  };
  rozvedka: { presnost: number; chybaPoctu: number };
  vlny: { delka: number; podily: number[]; balistickaVlna: number };
  scenare: BalanceScenar[];
  obeti: {
    skupinaDronu: { mrtvi: number; zranenych: number };
    plocha: { mrtvi: number; zranenych: number };
    balisticka: { mrtvi: number; zranenych: number };
    zvyseniPodObytne: number;
    podilObytnychKalibrace: number;
    kalibrace: Record<
      string,
      {
        popis: string;
        kusuDronu: number;
        balistickych: number;
        plochych: number;
        ocekavanoMin: number;
        ocekavanoMax: number;
      }
    >;
  };
  konce: { odolnostMin: number; cileMin: number; odvetaMinRozpocet: number };
  kontrola: {
    planaObranaUSD: number;
    skupinVrtulovychANavnad: number;
    skupinProudovych: number;
    stropRozpoctuUSD: number;
    skutecneZneskodneni19_12: { zneskodneno: number; celkem: number };
  };
}

// ---------- Stav ----------

/** Index koridoru 0 až 5 podle pořadí v balance.mapa.koridory. */
export type Koridor = number;

export interface Target {
  koridor: Koridor;
  druh: DruhCile;
  /** 0 až balance.cile.odolnost */
  hp: number;
}

export interface Unit {
  id: string;
  druh: DruhJednotky;
  /** null = ještě nerozmístěna */
  koridor: Koridor | null;
  /** první kryté pásmo 0 až 3 (u Patriotu se nepoužívá) */
  usek: number;
  /** tick, od kterého smí znovu vystřelit */
  prebitiDoTicku: number;
  /** probíhající přesun mobilní skupiny */
  presun: { koridor: Koridor; usek: number; doTicku: number } | null;
}

export interface Threat {
  id: number;
  druh: DruhHrozby;
  koridor: Koridor;
  /** 0 až 4, na 4 cíl dopadá */
  poloha: number;
  /** počet kroků od zrodu */
  vek: number;
  /** celková doba průletu v krocích */
  dobaPruletu: number;
  /** skutečných kusů ve skupině */
  kusu: number;
  cil: DruhCile;
  odhaleno: boolean;
  zakaz: boolean;
  /** REB jednotky, které na cíl už hodily */
  rebHodil: string[];
  /** měla ho na dostřel připravená jednotka, které došla munice */
  bezMunice: boolean;
}

export interface Spawn {
  tick: number;
  vlna: number;
  druh: DruhHrozby;
  koridor: Koridor;
  kusu: number;
  cil: DruhCile;
}

export interface NightStats {
  noc: number;
  /** skutečné kusy bez návnad */
  kusuCelkem: number;
  kusuZneskodneno: number;
  kusuProslo: number;
  navnadKusu: number;
  navnadZneskodneno: number;
  /** skupiny a střely (ikony), bez návnad */
  skupinCelkem: number;
  skupinZneskodneno: number;
  skupinProslo: number;
  /** počet zásahů s nenulovou škodou podle koridoru (města) */
  zasahyMesta: number[];
  zasahyObytne: number;
  zasahyEnergie: number;
  bodyEnergie: number;
  mrtviPresne: number;
  zranenychPresne: number;
  /** zaokrouhleno při uzavření noci */
  mrtvi: number;
  zranenych: number;
  /** spotřebovaná munice v dolarech (reálná hodnota, viz balance.jednotky.*.realnaCenaZasahu) */
  municeUSD: number;
  /** plněno při uzavření noci */
  mestaBezProudu: number;
  cileNad50: number;
  rozpoctNaKonci: number;
  /** skutečné kusy, které zastavila munice ze zahraniční pomoci */
  kusuPomoci: number;
  /** kusy, které prošly kolem jednotky, jíž došla munice */
  kusuBezMunice: number;
}

export interface BriefingData {
  noc: number;
  odhadKusu: number;
  odhadSkupin: number;
  hlavniSmery: Koridor[];
  typy: DruhHrozby[];
  /** skryté: zda rozvědka trefila počet / směry (UI to nesmí ukazovat) */
  spravnyPocet: boolean;
  spravneSmery: boolean;
}

export interface GameState {
  /** kopie balance, aby step a command nepotřebovaly další argument */
  balance: Balance;
  /** vnitřní stav mulberry32 */
  rng: number;
  night: 1 | 2 | 3 | 4 | 5;
  phase: Faze;
  /** sekundy od začátku noci (tick × dt) */
  time: number;
  tick: number;
  budget: number;
  stock: Record<DruhZasoby, number>;
  targets: Target[];
  units: Unit[];
  threats: Threat[];
  spawnQueue: Spawn[];
  nextThreatId: number;
  mods: { drony: number; plocheDrahyNoc5: number };
  aid: {
    requestedThisNight: DruhBalicku | null;
    arriving: DruhBalicku | null;
    delivered: number;
    /** žádost z poslední noci: pomoc přišla pozdě */
    late: boolean;
    /** munice z pomoci, která ještě leží ve skladu; střílí se z ní nejdřív */
    zbyva: Record<DruhBalicku, number>;
  };
  strikes: { sklad: number; letiste: boolean; rafinerie: number };
  /** kolik úderů na sklad už padlo toto ráno */
  strikesRano: { sklad: number; letiste: number };
  pausesLeft: number;
  /** zbývající kroky aktivní pauzy */
  pauzaKroku: number;
  /** cíl nasvícený hráčem, vždy nejvýš jeden */
  nasviceni: { threatId: number; doTicku: number } | null;
  stihacka: { vzletyZbyva: number; vzletOtevrenOdTicku: number | null; ciluVeVzletu: number };
  /** hlavní směry noci, rozhoduje se při brífinku */
  plan: { hlavni: Koridor[] };
  brief: BriefingData;
  nightStats: NightStats;
  history: NightStats[];
  bonusVyplaceno: number;
  utracenoNakup: number;
  utracenoUdery: number;
  ending: Konec | null;
  /** cíl závěrečné odvety, pokud proběhla */
  zaverecnyUder: DruhUderu | null;
}

// ---------- Příkazy ----------

export type Command =
  | { typ: 'zadostOPomoc'; balicek: DruhBalicku }
  | { typ: 'dokoncitBrifink' }
  | { typ: 'koupit'; druh: DruhNakupu; pocetZasahu: number }
  | { typ: 'rozmistit'; unitId: string; koridor: Koridor; usek: number }
  | { typ: 'stahnout'; unitId: string }
  | { typ: 'zacitNoc' }
  | { typ: 'presunout'; unitId: string; koridor: Koridor; usek: number }
  | { typ: 'stihacka'; threatId: number }
  | { typ: 'patriot'; unitId: string; threatId: number; pocet: 1 | 2 }
  | { typ: 'nasvitit'; threatId: number }
  | { typ: 'zakazPalby'; threatId: number; ano: boolean }
  | { typ: 'pauza' }
  | { typ: 'uder'; cil: DruhUderu }
  | { typ: 'dalsiNoc' }
  | { typ: 'zaverecnaOdveta'; cil: DruhUderu };

export type Duvod =
  | 'spatna-faze'
  | 'uz-zadano'
  | 'neplatny-balicek'
  | 'neplatny-pocet'
  | 'malo-penez'
  | 'neznama-jednotka'
  | 'nelze-rozmistit'
  | 'neplatny-koridor'
  | 'neplatny-usek'
  | 'neznamy-cil'
  | 'jen-mobilni'
  | 'nerozmistena'
  | 'uz-v-pohybu'
  | 'uz-tam'
  | 'jen-patriot'
  | 'mimo-dosah-mesta'
  | 'preb-jiji-se'
  | 'nedostatek-strel'
  | 'zadne-vzlety'
  | 'letka-se-pripravuje'
  | 'zadne-pauzy'
  | 'pauza-bezi'
  | 'limit-uderu'
  | 'posledni-rano'
  | 'neplatny-uder'
  | 'svetlomet-nedosahne';

export type CommandResult =
  | {
      ok: true;
      /** zpráva pro varování, např. Patriot na dron */
      varovani?: 'patriot-na-dron';
      pomerNakladu?: number;
      /** výsledek okamžitého výstřelu (stíhačky, Patriot) */
      zneskodneno?: boolean;
      /** žádost o pomoc z poslední noci */
      pozde?: boolean;
    }
  | { ok: false; duvod: Duvod };

// ---------- Co vidí hráč ----------

export interface VisibleThreat {
  id: number;
  koridor: Koridor;
  poloha: number;
  /** pásmo 0 až 3, ve kterém cíl právě je */
  usek: number;
  /** neodhalená návnada se hlásí jako vrtulový Šáhed */
  druh: DruhHrozby;
  kusu: number;
  odhalenaNavnada: boolean;
  zakazPalby: boolean;
  nasviceno: boolean;
}

export interface Briefing {
  noc: number;
  odhadKusu: number;
  odhadSkupin: number;
  hlavniSmery: Koridor[];
  typy: DruhHrozby[];
  /** zda se dá ještě požádat o pomoc */
  lzeZadatOPomoc: boolean;
}

/** Co se v kroku stalo. Jen pro vykreslování, do stavu ani do uložené hry se nezapisuje. */
export type BojovaUdalost =
  | {
      typ: 'vystrel';
      druhJednotky: DruhJednotky;
      unitId: string;
      threatId: number;
      druh: DruhHrozby;
      odhaleno: boolean;
      kusu: number;
      koridor: number;
      poloha: number;
      zasah: boolean;
    }
  | {
      typ: 'dopad';
      druh: DruhHrozby;
      koridor: number;
      cil: 'obytna' | 'energeticky';
      kusu: number;
    };
