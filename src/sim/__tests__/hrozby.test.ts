import { describe, expect, it } from 'vitest';
import { step, pocetKusuNoci, podilyKoridoru } from '../index';
import type { DruhHrozby } from '../types';
import {
  B,
  bezJednotek,
  nastavFronu,
  novaHra,
  odehrajNoc,
  ok,
  zacniNoc,
  zacniPrazdnouNoc,
} from './pomocne';

describe('hrozby: průlet koridorem', () => {
  const casy: [DruhHrozby, number][] = [
    ['vrtulovy', 30],
    ['proudovy', 15],
    ['navnada', 30],
    ['plocha', 10],
    ['balisticka', 4],
  ];
  for (const [druh, sekund] of casy) {
    it(`${druh} doletí za ${sekund} s a dá škodu podle tabulky`, () => {
      const s = novaHra(3);
      bezJednotek(s);
      zacniPrazdnouNoc(s);
      s.spawnQueue = [{ tick: 0, vlna: 1, druh, koridor: 2, kusu: 1, cil: 'energeticky' }];
      let kroku = 0;
      while (s.spawnQueue.length > 0 || s.threats.length > 0) {
        step(s);
        kroku++;
      }
      expect(kroku).toBe(sekund * 10);
      const cil = s.targets.find((t) => t.koridor === 2 && t.druh === 'energeticky')!;
      expect(cil.hp).toBe(10 - B.hrozby[druh].skoda);
    });
  }

  it('poloha roste rovnoměrně z 0 na 4', () => {
    const s = novaHra(3);
    bezJednotek(s);
    zacniPrazdnouNoc(s);
    s.spawnQueue = [{ tick: 0, vlna: 1, druh: 'vrtulovy', koridor: 1, kusu: 5, cil: 'obytna' }];
    for (let i = 0; i < 150; i++) step(s);
    expect(s.threats[0]!.poloha).toBeCloseTo(2, 9);
  });

  it('návnada nedá žádnou škodu ani oběti a nepočítá se do kusů', () => {
    const s = novaHra(3);
    bezJednotek(s);
    zacniPrazdnouNoc(s);
    nastavFronu(s, [{ tick: 0, vlna: 1, druh: 'navnada', koridor: 0, kusu: 5, cil: 'obytna' }]);
    odehrajNoc(s);
    expect(s.targets.every((t) => t.hp === 10)).toBe(true);
    const n = s.history[0]!;
    expect(n.mrtvi).toBe(0);
    expect(n.kusuCelkem).toBe(0);
    expect(n.kusuProslo).toBe(0);
  });
});

describe('vlny a rozdělení cílů', () => {
  it('fronta odpovídá scénáři každé noci ve skupinách i kusech', () => {
    for (let noc = 1; noc <= 5; noc++) {
      const s = novaHra(noc);
      s.night = noc as 1 | 2 | 3 | 4 | 5;
      s.phase = 'rozmisteni';
      ok(s, { typ: 'zacitNoc' });
      const sc = B.scenare[noc - 1]!;
      const podle = (d: DruhHrozby) => s.spawnQueue.filter((x) => x.druh === d);
      for (const d of ['vrtulovy', 'proudovy', 'navnada', 'plocha', 'balisticka'] as DruhHrozby[]) {
        expect(podle(d).length, `noc ${noc} ${d} ikony`).toBe(sc.ikony[d]);
        expect(
          podle(d).reduce((a, x) => a + x.kusu, 0),
          `noc ${noc} ${d} kusy`,
        ).toBe(sc.kusy[d]);
      }
    }
  });

  it('vlny mají podíl 30 / 30 / 40 % a balistika přilétá jen ve třetí vlně', () => {
    for (let noc = 3; noc <= 5; noc++) {
      const s = novaHra(10 + noc);
      s.night = noc as 3 | 4 | 5;
      s.phase = 'rozmisteni';
      ok(s, { typ: 'zacitNoc' });
      const T = s.spawnQueue.length;
      const v = [1, 2, 3].map((w) => s.spawnQueue.filter((x) => x.vlna === w).length);
      expect(v[0]).toBe(Math.round(0.3 * T));
      expect(v[1]).toBe(Math.round(0.3 * T));
      expect(v[2]).toBe(T - v[0]! - v[1]!);
      for (const sp of s.spawnQueue) {
        expect(sp.tick).toBeGreaterThanOrEqual((sp.vlna - 1) * 400);
        expect(sp.tick).toBeLessThan(sp.vlna * 400);
        if (sp.druh === 'balisticka') expect(sp.vlna).toBe(3);
      }
    }
  });

  it('dva hlavní směry dostanou zhruba 60 % cílů', () => {
    let hlavni = 0;
    let celkem = 0;
    for (let seed = 1; seed <= 150; seed++) {
      const s = novaHra(seed);
      s.night = 2;
      s.phase = 'rozmisteni';
      ok(s, { typ: 'zacitNoc' });
      for (const sp of s.spawnQueue) {
        celkem++;
        if (s.plan.hlavni.includes(sp.koridor)) hlavni++;
      }
    }
    expect(hlavni / celkem).toBeGreaterThan(0.57);
    expect(hlavni / celkem).toBeLessThan(0.63);
  });

  it('váhy koridorů dávají 15 / 25 / 25 / 10 / 20 / 5 % a podíly vždy dávají 1', () => {
    expect(B.mapa.koridory.map((k) => k.vaha)).toEqual([0.15, 0.25, 0.25, 0.1, 0.2, 0.05]);
    for (const hlavni of [
      [0, 1],
      [2, 5],
      [3, 4],
    ]) {
      const p = podilyKoridoru(B, hlavni);
      expect(p.reduce((a, c) => a + c, 0)).toBeCloseTo(1, 12);
      expect(hlavni.reduce((a, k) => a + (p[k] as number), 0)).toBeCloseTo(
        B.koridory.hlavniPodil,
        12,
      );
    }
    // uvnitř skupiny se dělí podle vah
    const p = podilyKoridoru(B, [1, 2]);
    expect(p[1]).toBeCloseTo(p[2] as number, 12);
    expect((p[0] as number) / (p[4] as number)).toBeCloseTo(0.15 / 0.2, 12);
  });

  it('hlavní směry se losují podle vah: Severovýchod a Východ častěji než Západ', () => {
    const cetnost = new Array<number>(6).fill(0);
    for (let seed = 1; seed <= 600; seed++) {
      for (const k of novaHra(seed).plan.hlavni) cetnost[k] = (cetnost[k] as number) + 1;
    }
    expect(cetnost.reduce((a, c) => a + c, 0)).toBe(1200);
    expect(cetnost[1]).toBeGreaterThan(cetnost[0] as number);
    expect(cetnost[2]).toBeGreaterThan(cetnost[3] as number);
    expect(cetnost[5]).toBeLessThan(cetnost[4] as number);
    expect(cetnost[5]).toBeLessThan(cetnost[3] as number);
  });

  it('poměr obytná / energetika je 50 % a v 5. noci 30 %', () => {
    const podil = (noc: 2 | 5) => {
      let obytnych = 0;
      let celkem = 0;
      for (let seed = 1; seed <= 60; seed++) {
        const s = novaHra(seed);
        s.night = noc;
        s.phase = 'rozmisteni';
        ok(s, { typ: 'zacitNoc' });
        for (const sp of s.spawnQueue) {
          celkem++;
          if (sp.cil === 'obytna') obytnych++;
        }
      }
      return obytnych / celkem;
    };
    expect(podil(2)).toBeGreaterThan(0.46);
    expect(podil(2)).toBeLessThan(0.54);
    expect(podil(5)).toBeGreaterThan(0.26);
    expect(podil(5)).toBeLessThan(0.34);
  });

  it('prázdná noc trvá přesně 120 s (1 200 kroků)', () => {
    const s = novaHra(1);
    zacniPrazdnouNoc(s);
    expect(odehrajNoc(s)).toBe(1200);
    expect(s.phase).toBe('rano');
  });

  it('pomocná funkce počtu kusů odpovídá scénáři bez oslabení', () => {
    const s = novaHra(1);
    expect(pocetKusuNoci(s, 5).plocha).toBe(36);
    expect(pocetKusuNoci(s, 4).balisticka).toBe(3);
  });
});

describe('pauza', () => {
  it('3 pauzy po 10 s zastaví čas, čtvrtá je odmítnuta', () => {
    const s = novaHra(1);
    zacniPrazdnouNoc(s);
    for (let i = 0; i < 3; i++) {
      ok(s, { typ: 'pauza' });
      const t = s.tick;
      for (let k = 0; k < 100; k++) step(s);
      expect(s.tick).toBe(t);
      step(s);
      expect(s.tick).toBe(t + 1);
    }
    expect(s.pausesLeft).toBe(0);
  });

  it('během pauzy nejde zahájit další a po třech je odmítnutá', async () => {
    const { command } = await import('../index');
    const s = novaHra(1);
    zacniPrazdnouNoc(s);
    expect(command(s, { typ: 'pauza' })).toEqual({ ok: true });
    expect(command(s, { typ: 'pauza' })).toEqual({ ok: false, duvod: 'pauza-bezi' });
    for (let k = 0; k < 100; k++) step(s);
    expect(command(s, { typ: 'pauza' }).ok).toBe(true);
    for (let k = 0; k < 100; k++) step(s);
    expect(command(s, { typ: 'pauza' }).ok).toBe(true);
    for (let k = 0; k < 100; k++) step(s);
    expect(command(s, { typ: 'pauza' })).toEqual({ ok: false, duvod: 'zadne-pauzy' });
  });
});

describe('neodpovídá-li fáze, příkazy se odmítnou', () => {
  it('step mimo noc nic nedělá', () => {
    const s = novaHra(1);
    const pred = JSON.stringify(s);
    step(s);
    expect(JSON.stringify(s)).toBe(pred);
    zacniNoc(s);
    expect(s.phase).toBe('noc');
  });
});
