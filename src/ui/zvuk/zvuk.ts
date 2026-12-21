// Zvuky hry. Krátké zvuky se počítají v prohlížeči přes Web Audio, sirény, start stíhaček,
// hudba a hlášky jsou nahrávky z vlastní domény. Než se nahrávka stáhne, zastoupí ji výpočet.
// Zvuk vždy něco říká: siréna = začíná noc, rychlý poplach = balistická střela, bzučení = drony jsou blízko.
// Oběti žádný zvuk nemají.

import { jazykAktualni } from '../../i18n';
import { hotova, nactiNahravku, nactiVse } from './nahravky';

export type Hudba = 'priprava' | 'poplach';

/** Smyčka v souboru začíná o kousek později, aby navázala bez cvaknutí. Délky jsou celé takty. */
const SMYCKA: Record<Hudba, { od: number; delka: number; sila: number }> = {
  priprava: { od: 0.5, delka: 33.589070294784584, sila: 0.5 },
  poplach: { od: 0.5, delka: 48.009727891156466, sila: 0.55 },
};

/** Zvuky, které umí nahradit nahrávka, a její hlasitost. */
const NAHRAVKY: Partial<Record<Zvuk, { nazev: string; sila: number; ozvena: number }>> = {
  sirena: { nazev: 'z-sirena', sila: 0.55, ozvena: 0 },
  poplach: { nazev: 'z-klakson', sila: 0.5, ozvena: 0 },
  stihacka: { nazev: 'z-stihacka', sila: 0.8, ozvena: 0 },
  patriot: { nazev: 'z-patriot', sila: 1, ozvena: 0.2 },
  dopad: { nazev: 'z-dopad', sila: 1, ozvena: 0.2 },
};

export type Zvuk =
  | 'klik'
  | 'vyber'
  | 'potvrzeni'
  | 'chyba'
  | 'nakup'
  | 'umisteni'
  | 'svetlomet'
  | 'sirena'
  | 'poplach'
  | 'konecPoplachu'
  | 'kulomet'
  | 'zachytny'
  | 'raketa'
  | 'patriot'
  | 'stihacka'
  | 'ruseni'
  | 'zasah'
  | 'minuti'
  | 'dopad'
  | 'vypadek'
  | 'prazdno';

const KLIC = 'defend-ukraine-zvuk';

interface Volby {
  pan?: number;
  sila?: number;
}

function nactiVolbu(): boolean {
  try {
    return localStorage.getItem(KLIC) !== '0';
  } catch {
    return true;
  }
}

class Zvukar {
  private ctx: AudioContext | null = null;
  private vystup!: GainNode;
  private dozvuk!: ConvolverNode;
  private sum!: AudioBuffer;
  private bzuk: { g: GainNode; p: StereoPannerNode; osc: OscillatorNode[] } | null = null;
  private vitr: GainNode | null = null;
  private posledni = new Map<Zvuk, number>();
  private poplachDo = 0;
  private hudebni: GainNode | null = null;
  private filtr: BiquadFilterNode | null = null;
  private tlumeni: GainNode | null = null;
  private hraje: { co: Hudba; zdroj: AudioBufferSourceNode; g: GainNode } | null = null;
  private chci: Hudba | null = null;
  zapnuto = nactiVolbu();

  /** Prohlížeč pustí zvuk až po prvním dotyku, volá se proto z každého klepnutí. */
  odemkni(): void {
    if (!this.zapnuto) return;
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    try {
      this.ctx = new AudioContext();
    } catch {
      this.zapnuto = false;
      return;
    }
    const c = this.ctx;
    const omezovac = c.createDynamicsCompressor();
    omezovac.threshold.value = -14;
    omezovac.ratio.value = 6;
    this.vystup = c.createGain();
    this.vystup.gain.value = 0.75;
    this.vystup.connect(omezovac).connect(c.destination);
    // bílý šum, základ výbuchů, motorů a větru
    this.sum = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const d = this.sum.getChannelData(0);
    let n = 1;
    for (let i = 0; i < d.length; i++) {
      n = (n * 16807) % 2147483647;
      d[i] = (n / 2147483647) * 2 - 1;
    }
    // ozvěna otevřené krajiny
    const delka = Math.floor(c.sampleRate * 1.9);
    const ir = c.createBuffer(2, delka, c.sampleRate);
    for (let k = 0; k < 2; k++) {
      const x = ir.getChannelData(k);
      for (let i = 0; i < delka; i++) {
        n = (n * 16807) % 2147483647;
        x[i] = ((n / 2147483647) * 2 - 1) * (1 - i / delka) ** 3.2;
      }
    }
    this.dozvuk = c.createConvolver();
    this.dozvuk.buffer = ir;
    const mokro = c.createGain();
    mokro.gain.value = 0.32;
    this.dozvuk.connect(mokro).connect(this.vystup);
    // hudba má vlastní cestu: filtr podle napětí a ztlumení, když mluví velitel
    this.filtr = c.createBiquadFilter();
    this.filtr.type = 'lowpass';
    this.filtr.frequency.value = 18000;
    this.tlumeni = c.createGain();
    this.hudebni = c.createGain();
    this.filtr.connect(this.tlumeni).connect(this.hudebni).connect(this.vystup);
    this.spustHudbu();
    void nactiVse(c, `${jazykAktualni()}/`).then(() => nactiVse(c, 'z-'));
  }

  // ---------- hudba a hlášky ----------

  /** Hudba podle toho, co se děje: příprava, poplach, nebo ticho. */
  hudba(co: Hudba | null): void {
    this.chci = co;
    this.spustHudbu();
  }

  private spustHudbu(): void {
    const c = this.ctx;
    if (!c || !this.filtr) return;
    if (this.hraje && this.hraje.co !== this.chci) {
      const { zdroj, g } = this.hraje;
      g.gain.setTargetAtTime(0, c.currentTime, 0.35);
      zdroj.stop(c.currentTime + 2);
      this.hraje = null;
    }
    const co = this.chci;
    if (!co || this.hraje) return;
    this.hudbaNapeti(1);
    void nactiNahravku(c, `hudba-${co}`).then((b) => {
      if (!b || this.chci !== co || this.hraje || !this.filtr) return;
      const { od, delka, sila } = SMYCKA[co];
      const zdroj = c.createBufferSource();
      const g = c.createGain();
      zdroj.buffer = b;
      zdroj.loop = true;
      zdroj.loopStart = od;
      zdroj.loopEnd = Math.min(b.duration, od + delka);
      g.gain.setValueAtTime(0.0001, c.currentTime);
      g.gain.exponentialRampToValueAtTime(sila, c.currentTime + 0.9);
      zdroj.connect(g).connect(this.filtr);
      zdroj.start(0, od);
      this.hraje = { co, zdroj, g };
    });
  }

  /** 0 = v dálce a tlumeně, 1 = naplno. V noci roste s počtem a blízkostí cílů. */
  hudbaNapeti(n: number): void {
    const c = this.ctx;
    if (!c || !this.filtr || !this.hudebni) return;
    this.filtr.frequency.setTargetAtTime(500 * 36 ** Math.min(1, n), c.currentTime, 0.8);
    this.hudebni.gain.setTargetAtTime(0.45 + 0.55 * Math.min(1, n), c.currentTime, 0.8);
  }

  /** Po změně jazyka stáhne hlášky v nové řeči. */
  zmenaJazyka(): void {
    if (this.ctx) void nactiVse(this.ctx, `${jazykAktualni()}/`);
  }

  /** Počká, až jsou hlášky stažené a zvuk povolený. */
  async pripravHlasky(nazvy: string[]): Promise<boolean> {
    const c = this.ctx;
    if (!this.zapnuto || !c) return false;
    await Promise.all([c.resume(), ...nazvy.map((n) => nactiNahravku(c, n))]);
    return nazvy.some((n) => hotova(n) !== null);
  }

  /** Přehraje hlášky za sebou a ztlumí pod nimi hudbu. Vrátí délku v sekundách a zastavení. */
  mluv(nazvy: string[]): { delka: number; stop: () => void } | null {
    const c = this.ctx;
    if (!this.zapnuto || !c || c.state !== 'running') return null;
    if (nazvy.some((n) => !hotova(n))) return null;
    const g = c.createGain();
    g.gain.value = 1.25;
    g.connect(this.vystup);
    let kdy = c.currentTime + 0.02;
    const zdroje: AudioBufferSourceNode[] = [];
    for (const n of nazvy) {
      const b = hotova(n);
      if (!b) continue;
      const s = c.createBufferSource();
      s.buffer = b;
      s.connect(g);
      s.start(kdy);
      kdy += b.duration + 0.02;
      zdroje.push(s);
    }
    if (zdroje.length === 0) return null;
    this.tlumeni?.gain.cancelScheduledValues(c.currentTime);
    this.tlumeni?.gain.setTargetAtTime(0.32, c.currentTime, 0.05);
    this.tlumeni?.gain.setTargetAtTime(1, kdy, 0.35);
    return {
      delka: kdy - c.currentTime,
      stop: () => {
        g.gain.setTargetAtTime(0, c.currentTime, 0.02);
        for (const s of zdroje) s.stop(c.currentTime + 0.1);
      },
    };
  }

  private nahravka(z: Zvuk, pan: number, sila: number): boolean {
    const n = NAHRAVKY[z];
    const c = this.ctx;
    const b = n && hotova(n.nazev);
    if (!n || !c || !b) return false;
    if (z === 'poplach') {
      if (c.currentTime < this.poplachDo) return true;
      this.poplachDo = c.currentTime + b.duration + 0.4;
    }
    const s = c.createBufferSource();
    s.buffer = b;
    s.connect(this.kam(pan, n.sila * sila, n.ozvena));
    s.start();
    return true;
  }

  nastav(ano: boolean): void {
    this.zapnuto = ano;
    try {
      localStorage.setItem(KLIC, ano ? '1' : '0');
    } catch {
      /* soukromý režim */
    }
    if (ano) this.odemkni();
    else {
      this.ticho();
      void this.ctx?.suspend();
    }
  }

  /** Skrytá stránka nesmí hrát dál. */
  naPozadi(ano: boolean): void {
    if (ano) {
      this.ticho();
      void this.ctx?.suspend();
    } else if (this.zapnuto) void this.ctx?.resume();
  }

  /** Zastaví trvalé zvuky (konec noci, skrytá stránka). */
  ticho(): void {
    const c = this.ctx;
    if (!c) return;
    for (const o of this.bzuk?.osc ?? []) o.stop();
    this.bzuk?.g.disconnect();
    this.vitr?.disconnect();
    this.bzuk = null;
    this.vitr = null;
    this.poplachDo = 0;
  }

  // ---------- stavebnice ----------

  private kam(pan: number, hlasitost: number, ozvena: number): GainNode {
    const c = this.ctx as AudioContext;
    const g = c.createGain();
    g.gain.value = hlasitost;
    const p = c.createStereoPanner();
    p.pan.value = Math.max(-1, Math.min(1, pan)) * 0.8;
    g.connect(p);
    p.connect(this.vystup);
    if (ozvena > 0) {
      const o = c.createGain();
      o.gain.value = ozvena;
      p.connect(o).connect(this.dozvuk);
    }
    return g;
  }

  /** Tón s náběhem a dozníváním, volitelně klouzavý. */
  private ton(
    cil: AudioNode,
    typ: OscillatorType,
    od: number,
    doF: number,
    start: number,
    delka: number,
    sila: number,
    nabeh = 0.005,
  ): void {
    const c = this.ctx as AudioContext;
    const t = c.currentTime + start;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = typ;
    o.frequency.setValueAtTime(od, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(1, doF), t + delka);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(sila, t + nabeh);
    g.gain.exponentialRampToValueAtTime(0.0001, t + delka);
    o.connect(g).connect(cil);
    o.start(t);
    o.stop(t + delka + 0.05);
  }

  /** Šum přes filtr: výbuch, tah motoru, svist. */
  private sumec(
    cil: AudioNode,
    typ: BiquadFilterType,
    od: number,
    doF: number,
    start: number,
    delka: number,
    sila: number,
    nabeh = 0.004,
    q = 0.8,
  ): void {
    const c = this.ctx as AudioContext;
    const t = c.currentTime + start;
    const s = c.createBufferSource();
    s.buffer = this.sum;
    s.loop = true;
    const f = c.createBiquadFilter();
    f.type = typ;
    f.Q.value = q;
    f.frequency.setValueAtTime(od, t);
    f.frequency.exponentialRampToValueAtTime(Math.max(20, doF), t + delka);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(sila, t + nabeh);
    g.gain.exponentialRampToValueAtTime(0.0001, t + delka);
    s.connect(f).connect(g).connect(cil);
    s.start(t, (t * 0.37) % 1.5);
    s.stop(t + delka + 0.05);
  }

  // ---------- jednotlivé zvuky ----------

  hraj(z: Zvuk, { pan = 0, sila = 1 }: Volby = {}): void {
    const c = this.ctx;
    if (!this.zapnuto || !c || c.state !== 'running') return;
    // stejný zvuk nejvýš jednou za krátkou chvíli, ať se z palby nestane šum
    const mezera = z === 'kulomet' || z === 'zasah' ? 0.09 : 0.04;
    if (c.currentTime - (this.posledni.get(z) ?? -1) < mezera) return;
    this.posledni.set(z, c.currentTime);
    if (this.nahravka(z, pan, sila)) return;
    switch (z) {
      case 'klik': {
        const g = this.kam(0, 0.22, 0);
        this.ton(g, 'triangle', 900, 620, 0, 0.05, 0.6);
        break;
      }
      case 'vyber': {
        const g = this.kam(pan, 0.25, 0.1);
        this.ton(g, 'triangle', 520, 540, 0, 0.09, 0.7);
        this.ton(g, 'triangle', 780, 800, 0.07, 0.12, 0.7);
        break;
      }
      case 'potvrzeni': {
        // zapípání vysílačky
        const g = this.kam(pan, 0.24, 0.15);
        this.sumec(g, 'bandpass', 2200, 1800, 0, 0.07, 0.35, 0.004, 3);
        this.ton(g, 'square', 1180, 1180, 0.06, 0.07, 0.3);
        this.ton(g, 'square', 1580, 1580, 0.15, 0.1, 0.3);
        break;
      }
      case 'chyba': {
        const g = this.kam(pan, 0.28, 0);
        this.ton(g, 'square', 210, 190, 0, 0.13, 0.4);
        this.ton(g, 'square', 160, 140, 0.15, 0.2, 0.4);
        break;
      }
      case 'nakup': {
        const g = this.kam(0, 0.25, 0.1);
        this.sumec(g, 'lowpass', 700, 180, 0, 0.12, 0.9);
        this.ton(g, 'triangle', 660, 660, 0.09, 0.09, 0.5);
        this.ton(g, 'triangle', 990, 990, 0.17, 0.16, 0.5);
        break;
      }
      case 'umisteni': {
        const g = this.kam(pan, 0.5, 0.2);
        this.ton(g, 'sine', 130, 46, 0, 0.2, 0.9);
        this.sumec(g, 'lowpass', 900, 160, 0, 0.16, 0.5);
        this.sumec(g, 'bandpass', 420, 900, 0.1, 0.28, 0.16, 0.05, 5);
        break;
      }
      case 'svetlomet': {
        const g = this.kam(pan, 0.3, 0.2);
        this.sumec(g, 'highpass', 2600, 3800, 0, 0.03, 0.8);
        this.ton(g, 'sawtooth', 58, 116, 0.02, 0.4, 0.16, 0.12);
        this.ton(g, 'triangle', 880, 1320, 0.03, 0.14, 0.4);
        break;
      }
      case 'sirena': {
        // letecký poplach: pomalé stoupání a klesání
        const g = this.kam(0, 0.17 * sila, 0.9);
        const f = c.createBiquadFilter();
        f.type = 'lowpass';
        f.frequency.value = 1500;
        f.connect(g);
        const t = c.currentTime;
        for (const [rozladeni, h] of [
          [1, 0.5],
          [1.006, 0.35],
          [1.5, 0.12],
        ] as const) {
          const o = c.createOscillator();
          const h2 = c.createGain();
          o.type = 'sawtooth';
          h2.gain.setValueAtTime(0.0001, t);
          h2.gain.exponentialRampToValueAtTime(h, t + 0.8);
          for (let i = 0; i < 2; i++) {
            o.frequency.setValueAtTime(210 * rozladeni, t + i * 4);
            o.frequency.exponentialRampToValueAtTime(455 * rozladeni, t + i * 4 + 1.9);
            o.frequency.setValueAtTime(455 * rozladeni, t + i * 4 + 2.4);
            o.frequency.exponentialRampToValueAtTime(210 * rozladeni, t + i * 4 + 4);
          }
          h2.gain.setValueAtTime(h, t + 7);
          h2.gain.exponentialRampToValueAtTime(0.0001, t + 8.2);
          o.connect(h2).connect(f);
          o.start(t);
          o.stop(t + 8.3);
        }
        break;
      }
      case 'poplach': {
        // balistika: naléhavé dvojice tónů, nejde splést s ničím jiným
        if (c.currentTime < this.poplachDo) return;
        this.poplachDo = c.currentTime + 1.05;
        const g = this.kam(pan, 0.36, 0.15);
        for (let i = 0; i < 3; i++) {
          this.ton(g, 'square', 980, 960, i * 0.34, 0.13, 0.4);
          this.ton(g, 'square', 700, 690, i * 0.34 + 0.15, 0.13, 0.4);
        }
        break;
      }
      case 'konecPoplachu': {
        const g = this.kam(0, 0.14, 0.9);
        this.ton(g, 'sawtooth', 392, 392, 0, 3.4, 0.35, 0.7);
        this.ton(g, 'sawtooth', 394, 394, 0, 3.4, 0.25, 0.7);
        break;
      }
      case 'kulomet': {
        const g = this.kam(pan, 0.4 * sila, 0.35);
        for (let i = 0; i < 6; i++) {
          const t = i * 0.075;
          this.sumec(g, 'bandpass', 1500, 380, t, 0.07, 0.8, 0.002, 0.7);
          this.ton(g, 'triangle', 190, 60, t, 0.06, 0.7, 0.002);
        }
        break;
      }
      case 'zachytny': {
        const g = this.kam(pan, 0.24, 0.2);
        for (const f of [330, 337, 500]) this.ton(g, 'sawtooth', f, f * 3.1, 0, 0.85, 0.16, 0.09);
        this.sumec(g, 'bandpass', 900, 2600, 0, 0.8, 0.25, 0.1, 1.4);
        break;
      }
      case 'raketa': {
        const g = this.kam(pan, 0.55 * sila, 0.5);
        this.sumec(g, 'lowpass', 2600, 240, 0, 0.95, 0.75, 0.02);
        this.sumec(g, 'bandpass', 600, 2300, 0, 0.5, 0.3, 0.03, 1.2);
        this.ton(g, 'sine', 95, 40, 0, 0.35, 0.7);
        break;
      }
      case 'patriot': {
        const g = this.kam(pan, 0.9, 0.7);
        this.ton(g, 'sine', 80, 26, 0, 0.6, 1);
        this.sumec(g, 'lowpass', 4200, 180, 0, 1.7, 0.9, 0.012);
        this.sumec(g, 'highpass', 1800, 4200, 0.02, 0.5, 0.25);
        break;
      }
      case 'stihacka': {
        const g = this.kam(pan, 0.55, 0.6);
        this.sumec(g, 'bandpass', 260, 1400, 0, 0.9, 0.6, 0.6, 0.9);
        this.sumec(g, 'lowpass', 1800, 150, 0.8, 1.5, 0.8, 0.05);
        this.ton(g, 'sawtooth', 410, 150, 0.35, 1.5, 0.08, 0.4);
        break;
      }
      case 'ruseni': {
        const g = this.kam(pan, 0.2, 0.2);
        for (let i = 0; i < 9; i++)
          this.ton(
            g,
            'square',
            300 + ((i * 733) % 1900),
            200 + ((i * 397) % 1500),
            i * 0.045,
            0.045,
            0.35,
          );
        break;
      }
      case 'zasah': {
        const g = this.kam(pan, 0.7 * sila, 0.6);
        this.sumec(g, 'lowpass', 3000, 120, 0.02, 0.75, 0.9, 0.003);
        this.ton(g, 'sine', 150, 36, 0, 0.4, 0.9, 0.003);
        for (let i = 0; i < 5; i++)
          this.sumec(g, 'highpass', 2600, 1800, 0.12 + i * 0.07, 0.04, 0.22);
        break;
      }
      case 'minuti': {
        const g = this.kam(pan, 0.16, 0.2);
        this.sumec(g, 'bandpass', 2600, 500, 0, 0.35, 0.6, 0.04, 2);
        break;
      }
      case 'dopad': {
        const g = this.kam(pan, 1.05 * Math.min(1.3, sila), 0.9);
        this.ton(g, 'sine', 72, 22, 0, 1.1, 1, 0.004);
        this.sumec(g, 'lowpass', 1500, 60, 0, 1.9, 1, 0.006);
        this.sumec(g, 'lowpass', 320, 50, 0.25, 2.3, 0.5, 0.2);
        break;
      }
      case 'vypadek': {
        const g = this.kam(pan, 0.35, 0.4);
        this.ton(g, 'sawtooth', 118, 22, 0, 1.4, 0.35, 0.02);
        this.ton(g, 'square', 236, 38, 0, 1.2, 0.12, 0.02);
        this.sumec(g, 'highpass', 3000, 5000, 0, 0.12, 0.4);
        break;
      }
      case 'prazdno': {
        const g = this.kam(0, 0.2, 0);
        for (let i = 0; i < 3; i++) this.ton(g, 'square', 440, 420, i * 0.16, 0.08, 0.35);
        break;
      }
    }
  }

  // ---------- trvalé zvuky noci ----------

  /**
   * Zvuková kulisa noci. `blizkost` 0 až 1 = jak blízko městu je nejbližší skupina,
   * `pan` odkud letí, `napeti` 0 až 1 podle počtu cílů.
   */
  noc(blizkost: number, pan: number, napeti: number, proudove: boolean): void {
    const c = this.ctx;
    if (!this.zapnuto || !c || c.state !== 'running') return;
    const t = c.currentTime;
    if (!this.vitr) {
      const s = c.createBufferSource();
      s.buffer = this.sum;
      s.loop = true;
      const f = c.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = 260;
      this.vitr = c.createGain();
      this.vitr.gain.value = 0.05;
      s.connect(f).connect(this.vitr).connect(this.vystup);
      s.start();
    }
    if (!this.bzuk) {
      // motor Šáhedu: dvě rozladěné pily jako moped v dálce
      const g = c.createGain();
      g.gain.value = 0;
      const p = c.createStereoPanner();
      const f = c.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.value = 420;
      f.Q.value = 0.7;
      const osc: OscillatorNode[] = [];
      for (const fr of [98, 101.5, 196]) {
        const o = c.createOscillator();
        o.type = 'sawtooth';
        o.frequency.value = fr;
        o.connect(f);
        o.start();
        osc.push(o);
      }
      f.connect(g).connect(p);
      p.connect(this.vystup);
      this.bzuk = { g, p, osc };
    }
    this.bzuk.g.gain.setTargetAtTime(0.02 + 0.24 * blizkost ** 1.6, t, 0.25);
    if (blizkost <= 0) this.bzuk.g.gain.setTargetAtTime(0, t, 0.4);
    this.bzuk.p.pan.setTargetAtTime(Math.max(-0.85, Math.min(0.85, pan)), t, 0.2);
    const zaklad = (proudove ? 190 : 98) * (0.92 + 0.16 * blizkost);
    this.bzuk.osc.forEach((o, i) =>
      o.frequency.setTargetAtTime(zaklad * ([1, 1.035, 2][i] as number), t, 0.3),
    );
    this.hudbaNapeti(0.25 + 0.45 * napeti + 0.4 * blizkost);
  }
}

export const zvuk = new Zvukar();

document.addEventListener('visibilitychange', () => {
  zvuk.naPozadi(document.hidden);
});
