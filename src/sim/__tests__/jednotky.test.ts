import { describe, expect, it } from 'vitest';
import { command, step, visibleThreats, vzletyNoci } from '../index';
import type { Balance, DruhHrozby, GameState } from '../types';
import {
  B,
  bezJednotek,
  jednotka,
  kopieBalance,
  novaHra,
  ok,
  vloz,
  zacniPrazdnouNoc,
} from './pomocne';

function laborator(seed = 7, balance: Balance = B): GameState {
  const s = novaHra(seed, balance);
  zacniPrazdnouNoc(s);
  bezJednotek(s);
  s.stock = { zachytne: 1e9, protidronove: 1e9, stredni: 1e9, patriot: 1e9 };
  // zrod v nedohlednu drží noc otevřenou, ať se laboratoř neuzavře
  s.spawnQueue = [{ tick: 1e12, vlna: 3, druh: 'vrtulovy', koridor: 0, kusu: 5, cil: 'obytna' }];
  return s;
}

const N = 4000;
const TOL = 0.03;

describe('účinnost jednotek podle tabulky GDD', () => {
  const auto: ['mobilni' | 'zachytne' | 'protidronove' | 'stredni', string][] = [
    ['mobilni', 'mobilni-1'],
    ['zachytne', 'zachytne-1'],
    ['protidronove', 'protidronove-1'],
    ['stredni', 'stredni-1'],
  ];
  const cile: DruhHrozby[] = ['vrtulovy', 'proudovy', 'navnada', 'plocha', 'balisticka'];
  for (const [druh, id] of auto) {
    for (const cil of cile) {
      const sloupec = cil === 'navnada' ? 'vrtulovy' : cil;
      const ocekavano = B.ucinnost[druh][sloupec];
      it(`${druh} proti ${cil}: ${Math.round(ocekavano * 100)} %`, () => {
        const s = laborator(11);
        const u = jednotka(s, id);
        u.koridor = 0;
        u.usek = 2;
        let zniceno = 0;
        for (let i = 0; i < N; i++) {
          s.threats = [];
          u.prebitiDoTicku = 0;
          vloz(s, { druh: cil, koridor: 0, poloha: 2.5 });
          step(s);
          if (s.threats.length === 0) zniceno++;
        }
        expect(Math.abs(zniceno / N - ocekavano)).toBeLessThan(TOL);
      });
    }
  }

  it('REB zničí vrtulový Šáhed při vstupu do úseku s 25 %', () => {
    const s = laborator(12);
    const u = jednotka(s, 'reb-1');
    u.koridor = 3;
    u.usek = 1;
    let zniceno = 0;
    for (let i = 0; i < N; i++) {
      s.threats = [];
      const t = vloz(s, { druh: 'vrtulovy', koridor: 3, poloha: 0.95 });
      t.vek = 74;
      step(s);
      if (s.threats.length === 0) zniceno++;
    }
    expect(Math.abs(zniceno / N - 0.25)).toBeLessThan(TOL);
  });
});

describe('pravidla auto jednotek', () => {
  it('kryje úseky usek až usek + dosah − 1, mimo ně nestřílí', () => {
    const s = laborator();
    const u = jednotka(s, 'zachytne-1'); // dosah 2
    u.koridor = 1;
    u.usek = 1;
    for (const [poloha, strili] of [
      [0.5, false],
      [1.2, true],
      [2.9, true],
      [3.1, false],
    ] as const) {
      s.threats = [];
      u.prebitiDoTicku = 0;
      s.stock.zachytne = 100;
      vloz(s, { druh: 'vrtulovy', koridor: 1, poloha });
      step(s);
      expect(s.stock.zachytne === 99, `poloha ${poloha}`).toBe(strili);
    }
  });

  it('nestřílí do jiného koridoru', () => {
    const s = laborator();
    const u = jednotka(s, 'zachytne-1');
    u.koridor = 1;
    u.usek = 2;
    vloz(s, { druh: 'vrtulovy', koridor: 2, poloha: 2.5 });
    step(s);
    expect(s.stock.zachytne).toBe(1e9);
  });

  it('vybere cíl nejblíž městu a po výstřelu se 10 s přebíjí', () => {
    const bal = kopieBalance();
    bal.ucinnost.mobilni.vrtulovy = 1;
    const s = laborator(7, bal);
    const u = jednotka(s, 'mobilni-1');
    u.koridor = 0;
    u.usek = 2;
    const daleko = vloz(s, { druh: 'vrtulovy', koridor: 0, poloha: 2.1 });
    const blizko = vloz(s, { druh: 'vrtulovy', koridor: 0, poloha: 2.8 });
    step(s);
    expect(s.threats.map((t) => t.id)).toEqual([daleko.id]);
    expect(blizko.id).not.toBe(daleko.id);
    expect(u.prebitiDoTicku).toBe(100);
    // dalších 99 kroků cíl přežije, v 100. kroku (tick 100) jednotka znovu střílí
    for (let i = 0; i < 99; i++) step(s);
    expect(s.threats).toHaveLength(1);
    step(s);
    expect(s.threats).toHaveLength(0);
  });

  it('zákaz palby: jednotka cíl ignoruje a zásoba se neutratí', () => {
    const s = laborator();
    const u = jednotka(s, 'zachytne-1');
    u.koridor = 0;
    u.usek = 2;
    const t = vloz(s, { druh: 'navnada', koridor: 0, poloha: 2.5 });
    expect(command(s, { typ: 'zakazPalby', threatId: t.id, ano: true })).toEqual({ ok: true });
    s.stock.zachytne = 50;
    step(s);
    expect(s.stock.zachytne).toBe(50);
    expect(s.threats).toHaveLength(1);
    ok(s, { typ: 'zakazPalby', threatId: t.id, ano: false });
    step(s);
    expect(s.stock.zachytne).toBe(49);
  });

  it('bez zásoby kupovaná jednotka nestřílí, mobilní skupina má zásobu neomezenou', () => {
    const s = laborator();
    const z = jednotka(s, 'zachytne-1');
    z.koridor = 0;
    z.usek = 2;
    const m = jednotka(s, 'mobilni-1');
    m.koridor = 0;
    m.usek = 2;
    s.stock.zachytne = 0;
    vloz(s, { druh: 'vrtulovy', koridor: 0, poloha: 2.5 });
    step(s);
    expect(z.prebitiDoTicku).toBe(0);
    expect(m.prebitiDoTicku).toBeGreaterThan(0);
  });

  it('nerozmístěná jednotka nestřílí', () => {
    const s = laborator();
    s.stock.stredni = 10;
    vloz(s, { druh: 'vrtulovy', koridor: 0, poloha: 2.5 });
    step(s);
    expect(s.stock.stredni).toBe(10);
  });

  it('jednotka spotřebuje zásobu z právě svého druhu a započte dolary', () => {
    const s = laborator();
    const u = jednotka(s, 'protidronove-1');
    u.koridor = 0;
    u.usek = 2;
    s.stock.protidronove = 5;
    vloz(s, { druh: 'proudovy', koridor: 0, poloha: 2.5 });
    step(s);
    expect(s.stock.protidronove).toBe(4);
    expect(s.nightStats.municeUSD).toBe(125_000);
  });

  it('REB odhalí návnadu hned po vstupu do svého úseku', () => {
    const s = laborator();
    const u = jednotka(s, 'reb-1');
    u.koridor = 0;
    u.usek = 1;
    const t = vloz(s, { druh: 'navnada', koridor: 0, poloha: 0.95 });
    t.vek = 74;
    expect(visibleThreats(s)[0]!.druh).toBe('vrtulovy');
    expect(visibleThreats(s)[0]!.odhalenaNavnada).toBe(false);
    // 3 % zničení nemůžeme vyloučit, zákaz palby REB nechá jen odhalení
    t.zakaz = true;
    step(s);
    expect(s.threats).toHaveLength(1);
    expect(visibleThreats(s)[0]!.druh).toBe('navnada');
    expect(visibleThreats(s)[0]!.odhalenaNavnada).toBe(true);
  });

  it('neodhalená návnada se sama odhalí ve 3. úseku (poloha 2)', () => {
    const s = laborator();
    const t = vloz(s, { druh: 'navnada', koridor: 5, poloha: 0 });
    for (let i = 0; i < 149; i++) step(s);
    expect(t.odhaleno).toBe(false);
    expect(visibleThreats(s)[0]!.druh).toBe('vrtulovy');
    step(s);
    expect(t.odhaleno).toBe(true);
    expect(visibleThreats(s)[0]!.druh).toBe('navnada');
  });

  it('REB hodí na cíl jen jednou v každém úseku', () => {
    const s = laborator();
    const u = jednotka(s, 'reb-1');
    u.koridor = 0;
    u.usek = 2;
    const t = vloz(s, { druh: 'proudovy', koridor: 0, poloha: 0 });
    t.zakaz = false;
    let hodu = 0;
    for (let i = 0; i < 149 && s.threats.length > 0; i++) {
      step(s);
      hodu = t.rebHodil.length;
    }
    expect(hodu).toBeLessThanOrEqual(1);
  });
});

describe('mobilní skupina: přesun', () => {
  it('trvá 5 s, během něj nestřílí, dorazí na nové místo', () => {
    const s = laborator();
    const u = jednotka(s, 'mobilni-1');
    u.koridor = 0;
    u.usek = 0;
    ok(s, { typ: 'presunout', unitId: 'mobilni-1', koridor: 2, usek: 1 });
    vloz(s, { druh: 'vrtulovy', koridor: 0, poloha: 0.5 });
    for (let i = 0; i < 49; i++) step(s);
    expect(u.presun).not.toBeNull();
    expect(u.koridor).toBe(0);
    expect(u.prebitiDoTicku).toBe(0);
    step(s);
    expect(u.presun).toBeNull();
    expect(u.koridor).toBe(2);
    expect(u.usek).toBe(1);
  });

  it('jen mobilní skupina, jen v noci, ne během pohybu', () => {
    const s = laborator();
    jednotka(s, 'mobilni-1').koridor = 0;
    jednotka(s, 'zachytne-1').koridor = 0;
    expect(command(s, { typ: 'presunout', unitId: 'zachytne-1', koridor: 1, usek: 1 })).toEqual({
      ok: false,
      duvod: 'jen-mobilni',
    });
    ok(s, { typ: 'presunout', unitId: 'mobilni-1', koridor: 1, usek: 1 });
    expect(command(s, { typ: 'presunout', unitId: 'mobilni-1', koridor: 2, usek: 1 })).toEqual({
      ok: false,
      duvod: 'uz-v-pohybu',
    });
    expect(command(s, { typ: 'presunout', unitId: 'mobilni-2', koridor: 9, usek: 1 })).toEqual({
      ok: false,
      duvod: 'neplatny-koridor',
    });
  });
});

describe('Patriot', () => {
  function patriotLab(): GameState {
    const s = laborator(21);
    const p = jednotka(s, 'patriot-1');
    p.koridor = 0;
    p.usek = 3;
    return s;
  }

  it('salva 2 střel zastaví balistickou střelu v 80 % ±1 % z 10 000 pokusů', () => {
    const s = patriotLab();
    const p = jednotka(s, 'patriot-1');
    let zniceno = 0;
    for (let i = 0; i < 10_000; i++) {
      s.threats = [];
      p.prebitiDoTicku = 0;
      const t = vloz(s, { druh: 'balisticka', koridor: 0, poloha: 1 });
      const r = command(s, { typ: 'patriot', unitId: 'patriot-1', threatId: t.id, pocet: 2 });
      if (r.ok && r.zneskodneno) zniceno++;
    }
    expect(zniceno / 10_000).toBeGreaterThan(0.79);
    expect(zniceno / 10_000).toBeLessThan(0.81);
  });

  it('jedna střela zastaví balistickou střelu v 45 %', () => {
    const s = patriotLab();
    const p = jednotka(s, 'patriot-1');
    let zniceno = 0;
    for (let i = 0; i < 10_000; i++) {
      s.threats = [];
      p.prebitiDoTicku = 0;
      const t = vloz(s, { druh: 'balisticka', koridor: 0, poloha: 1 });
      const r = command(s, { typ: 'patriot', unitId: 'patriot-1', threatId: t.id, pocet: 1 });
      if (r.ok && r.zneskodneno) zniceno++;
    }
    expect(Math.abs(zniceno / 10_000 - 0.45)).toBeLessThan(0.015);
  });

  it('spotřebuje střely, přebíjí se 5 s a dá varování na dron s poměrem 85 : 1', () => {
    const s = patriotLab();
    s.stock.patriot = 12;
    const d1 = vloz(s, { druh: 'vrtulovy', koridor: 0, poloha: 1 });
    const r = command(s, { typ: 'patriot', unitId: 'patriot-1', threatId: d1.id, pocet: 2 });
    expect(r).toMatchObject({ ok: true, varovani: 'patriot-na-dron', pomerNakladu: 85 });
    expect(s.stock.patriot).toBe(10);
    expect(s.nightStats.municeUSD).toBe(8_000_000);
    const d2 = vloz(s, { druh: 'balisticka', koridor: 0, poloha: 1 });
    expect(command(s, { typ: 'patriot', unitId: 'patriot-1', threatId: d2.id, pocet: 1 })).toEqual({
      ok: false,
      duvod: 'preb-jiji-se',
    });
    for (let i = 0; i < 50; i++) step(s);
    const d3 = vloz(s, { druh: 'balisticka', koridor: 0, poloha: 1 });
    const r3 = command(s, { typ: 'patriot', unitId: 'patriot-1', threatId: d3.id, pocet: 1 });
    expect(r3.ok).toBe(true);
    expect('varovani' in r3).toBe(false);
  });

  it('míří jen na cíle mířící na město baterie, vyžaduje zásobu a platný počet', () => {
    const s = patriotLab();
    const cizi = vloz(s, { druh: 'balisticka', koridor: 3, poloha: 1 });
    expect(
      command(s, { typ: 'patriot', unitId: 'patriot-1', threatId: cizi.id, pocet: 2 }),
    ).toEqual({
      ok: false,
      duvod: 'mimo-dosah-mesta',
    });
    const svuj = vloz(s, { druh: 'balisticka', koridor: 0, poloha: 1 });
    s.stock.patriot = 1;
    expect(
      command(s, { typ: 'patriot', unitId: 'patriot-1', threatId: svuj.id, pocet: 2 }),
    ).toEqual({
      ok: false,
      duvod: 'nedostatek-strel',
    });
    expect(
      command(s, { typ: 'patriot', unitId: 'patriot-1', threatId: svuj.id, pocet: 3 as 1 }),
    ).toEqual({ ok: false, duvod: 'neplatny-pocet' });
    expect(
      command(s, { typ: 'patriot', unitId: 'mobilni-1', threatId: svuj.id, pocet: 1 }),
    ).toEqual({
      ok: false,
      duvod: 'jen-patriot',
    });
  });

  it('balistický cíl se bez zásahu dostane na město za 4 s', () => {
    const s = patriotLab();
    const t = vloz(s, { druh: 'balisticka', koridor: 0, poloha: 0, cil: 'energeticky' });
    for (let i = 0; i < 39; i++) step(s);
    expect(s.threats).toContain(t);
    step(s);
    expect(s.threats).toHaveLength(0);
    expect(s.targets.find((x) => x.koridor === 0 && x.druh === 'energeticky')!.hp).toBe(
      B.cile.odolnost - B.hrozby.balisticka.skoda,
    );
  });
});

describe('letka stíhaček', () => {
  it('první noc nelétá, od druhé má 2 vzlety', () => {
    expect([1, 2, 3, 4, 5].map((n) => vzletyNoci(B, n))).toEqual([0, 2, 2, 2, 2]);
    const s = laborator(5);
    const id = vloz(s, { druh: 'vrtulovy', koridor: 0, poloha: 0 }).id;
    expect(command(s, { typ: 'stihacka', threatId: id })).toEqual({
      ok: false,
      duvod: 'zadne-vzlety',
    });
  });

  it('2 vzlety za noc po 3 cílech, mezi vzlety 30 s', () => {
    const s = laborator(5);
    s.stihacka.vzletyZbyva = vzletyNoci(B, 2);
    const cil = () => vloz(s, { druh: 'balisticka', koridor: 0, poloha: 0 }).id;
    // vzlet 1: tři cíle
    for (let i = 0; i < 3; i++)
      expect(command(s, { typ: 'stihacka', threatId: cil() }).ok).toBe(true);
    // čtvrtý cíl téhož vzletu: letka se připravuje
    expect(command(s, { typ: 'stihacka', threatId: cil() })).toEqual({
      ok: false,
      duvod: 'letka-se-pripravuje',
    });
    for (let i = 0; i < 299; i++) step(s);
    expect(command(s, { typ: 'stihacka', threatId: cil() })).toEqual({
      ok: false,
      duvod: 'letka-se-pripravuje',
    });
    step(s);
    // vzlet 2
    expect(command(s, { typ: 'stihacka', threatId: cil() }).ok).toBe(true);
    expect(s.stihacka.vzletyZbyva).toBe(0);
    for (let i = 0; i < 2; i++)
      expect(command(s, { typ: 'stihacka', threatId: cil() }).ok).toBe(true);
    for (let i = 0; i < 300; i++) step(s);
    // vzlety došly
    expect(command(s, { typ: 'stihacka', threatId: cil() })).toEqual({
      ok: false,
      duvod: 'zadne-vzlety',
    });
  });

  it('účinnost 95 % proti vrtulovému a 90 % proti střele s plochou dráhou letu', () => {
    for (const [druh, p] of [
      ['vrtulovy', 0.95],
      ['plocha', 0.9],
    ] as const) {
      const s = laborator(9);
      let zniceno = 0;
      for (let i = 0; i < 4000; i++) {
        s.threats = [];
        s.stihacka = { vzletyZbyva: 2, vzletOtevrenOdTicku: null, ciluVeVzletu: 0 };
        const t = vloz(s, { druh, koridor: 4, poloha: 0 });
        const r = command(s, { typ: 'stihacka', threatId: t.id });
        if (r.ok && r.zneskodneno) zniceno++;
      }
      expect(Math.abs(zniceno / 4000 - p)).toBeLessThan(0.02);
    }
  });

  it('vzlety se obnoví další noc', () => {
    const s = novaHra(1);
    zacniPrazdnouNoc(s);
    s.stihacka.vzletyZbyva = 0;
    s.phase = 'rano';
    ok(s, { typ: 'dalsiNoc' });
    ok(s, { typ: 'dokoncitBrifink' });
    ok(s, { typ: 'zacitNoc' });
    expect(s.stihacka.vzletyZbyva).toBe(2);
  });
});
