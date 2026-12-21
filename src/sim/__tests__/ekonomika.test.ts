import { describe, expect, it } from 'vitest';
import { command, ranniBonus, vyhodnotKonec } from '../index';
import { B, jakoRano, jednotka, kopieBalance, novaHra, ok, zacniPrazdnouNoc } from './pomocne';

describe('ekonomika', () => {
  it('začíná na 2 300 000 $', () => {
    expect(novaHra(1).budget).toBe(2_300_000);
  });

  it('nákup: cena zásahu, zásoby rostou, nejde utratit víc než rozpočet', () => {
    const s = novaHra(1);
    ok(s, { typ: 'dokoncitBrifink' });
    ok(s, { typ: 'koupit', druh: 'zachytne', pocetZasahu: 10 });
    expect(s.budget).toBe(2_300_000 - 300_000);
    expect(s.stock.zachytne).toBe(10);
    ok(s, { typ: 'koupit', druh: 'protidronove', pocetZasahu: 4 });
    expect(s.budget).toBe(2_000_000 - 500_000);
    expect(s.stock.protidronove).toBe(4);
    expect(command(s, { typ: 'koupit', druh: 'protidronove', pocetZasahu: 20 })).toEqual({
      ok: false,
      duvod: 'malo-penez',
    });
    expect(s.budget).toBe(1_500_000);
    expect(command(s, { typ: 'koupit', druh: 'zachytne', pocetZasahu: 0 })).toEqual({
      ok: false,
      duvod: 'neplatny-pocet',
    });
    expect(command(s, { typ: 'koupit', druh: 'zachytne', pocetZasahu: 1.5 })).toEqual({
      ok: false,
      duvod: 'neplatny-pocet',
    });
    // koupit lze přesně do nuly
    ok(s, { typ: 'koupit', druh: 'zachytne', pocetZasahu: 50 });
    expect(s.budget).toBe(0);
  });

  it('nákup mimo fázi rozmístění je odmítnut', () => {
    const s = novaHra(1);
    expect(command(s, { typ: 'koupit', druh: 'zachytne', pocetZasahu: 1 })).toEqual({
      ok: false,
      duvod: 'spatna-faze',
    });
  });

  it('střely Patriot a středního dosahu se koupit nedají', () => {
    const s = novaHra(1);
    ok(s, { typ: 'dokoncitBrifink' });
    for (const druh of ['patriot', 'stredni'] as const) {
      const r = command(s, { typ: 'koupit', druh: druh as never, pocetZasahu: 1 });
      expect(r.ok).toBe(false);
    }
  });

  it('počáteční zásoby: 10 střel středního dosahu a 12 střel Patriot', () => {
    const s = novaHra(1);
    expect(s.stock).toEqual({ zachytne: 0, protidronove: 0, stredni: 10, patriot: 12 });
  });

  it('ranní příjem 1,1 mil. $ a bonus 50 000 $ za energetický uzel s odolností aspoň 50 %', () => {
    const s = novaHra(1);
    jakoRano(s, 1);
    // 3 uzly pod hranicí
    for (const k of [0, 1, 2])
      s.targets.find((t) => t.koridor === k && t.druh === 'energeticky')!.hp = 4;
    expect(ranniBonus(s)).toBe(3 * 50_000);
    // přesně 5 z 10 bonus ještě nese
    s.targets.find((t) => t.koridor === 0 && t.druh === 'energeticky')!.hp = 5;
    expect(ranniBonus(s)).toBe(4 * 50_000);
    // obytné čtvrti bonus nenesou
    for (const t of s.targets) if (t.druh === 'obytna') t.hp = 10;
    const pred = s.budget;
    ok(s, { typ: 'dalsiNoc' });
    expect(s.budget).toBe(pred + 1_100_000 + 4 * 50_000);
    expect(s.night).toBe(2);
    expect(s.phase).toBe('brifink');
  });

  it('strop: ráno nejvýš 300 000 $ bonusu a za celou hru 7 900 000 $', () => {
    const s = novaHra(1);
    for (let noc = 1 as 1 | 2 | 3 | 4; noc <= 4; noc++) {
      jakoRano(s, noc);
      expect(ranniBonus(s)).toBe(300_000);
      ok(s, { typ: 'dalsiNoc' });
    }
    expect(s.budget).toBe(7_900_000);
    expect(s.bonusVyplaceno).toBe(1_200_000);
    // strop za hru platí i při uměle vyšším bonusu za ráno
    const b = kopieBalance();
    b.ekonomika.bonusMaxZaRano = 1_000_000;
    b.ekonomika.bonusEnergetika = 500_000;
    const t = novaHra(2, b);
    for (let noc = 1 as 1 | 2 | 3 | 4; noc <= 4; noc++) {
      jakoRano(t, noc);
      ok(t, { typ: 'dalsiNoc' });
    }
    expect(t.bonusVyplaceno).toBe(1_200_000);
  });

  it('po 5. noci se příjem nepřipíše, přijde vyhodnocení konce', () => {
    const s = novaHra(1);
    jakoRano(s, 5);
    const pred = s.budget;
    ok(s, { typ: 'dalsiNoc' });
    expect(s.budget).toBe(pred);
    expect(s.ending).not.toBeNull();
  });
});

describe('tři konce a jejich hranice', () => {
  function konec(cilu: number, rozpocet: number) {
    const s = novaHra(1);
    jakoRano(s, 5);
    s.budget = rozpocet;
    s.targets.forEach((t, i) => (t.hp = i < cilu ? 10 : 4));
    return s;
  }

  const MIN = B.konce.cileMin;
  const ODVETA = B.konce.odvetaMinRozpocet;

  it('hraniční počet cílů a hraniční rozpočet je Odveta', () => {
    const s = konec(MIN, ODVETA);
    expect(vyhodnotKonec(s)).toBe('odveta');
    ok(s, { typ: 'dalsiNoc' });
    expect(s.ending).toBe('odveta');
    expect(s.phase).toBe('odveta');
  });

  it('hraniční počet cílů a rozpočet o dolar pod hranicí je Ubráněno', () => {
    const s = konec(MIN, ODVETA - 1);
    ok(s, { typ: 'dalsiNoc' });
    expect(s.ending).toBe('ubraneno');
    expect(s.phase).toBe('konec');
  });

  it('o jeden cíl pod hranicí je Těžké ztráty bez ohledu na rozpočet', () => {
    for (const rozpocet of [0, ODVETA, 7_000_000]) {
      const s = konec(MIN - 1, rozpocet);
      ok(s, { typ: 'dalsiNoc' });
      expect(s.ending).toBe('tezke-ztraty');
      expect(s.phase).toBe('konec');
    }
  });

  it('cíl s odolností 5 se počítá, s odolností 4 ne', () => {
    const s = konec(0, ODVETA + 50_000);
    s.targets.forEach((t, i) => (t.hp = i < MIN ? B.konce.odolnostMin : B.konce.odolnostMin - 1));
    expect(vyhodnotKonec(s)).toBe('odveta');
    s.targets[0]!.hp = 4;
    expect(vyhodnotKonec(s)).toBe('tezke-ztraty');
  });

  it('závěrečná odveta jen u konce Odveta a stojí cenu úderu', () => {
    const s = konec(12, 2_000_000);
    expect(command(s, { typ: 'zaverecnaOdveta', cil: 'rafinerie' })).toEqual({
      ok: false,
      duvod: 'spatna-faze',
    });
    ok(s, { typ: 'dalsiNoc' });
    expect(s.phase).toBe('odveta');
    ok(s, { typ: 'zaverecnaOdveta', cil: 'rafinerie' });
    expect(s.budget).toBe(900_000);
    expect(s.zaverecnyUder).toBe('rafinerie');
    expect(s.phase).toBe('konec');
    // jiný konec odvetu nedovolí
    const u = konec(12, 400_000);
    ok(u, { typ: 'dalsiNoc' });
    expect(command(u, { typ: 'zaverecnaOdveta', cil: 'sklad' }).ok).toBe(false);
  });

  it('hra nejde vyhrát na 100 %: i bez škod je strop rozpočtu pod plnou obranou', () => {
    expect(B.kontrola.stropRozpoctuUSD).toBeLessThan(B.kontrola.planaObranaUSD);
  });
});

describe('ranní oprava cílů', () => {
  const oprava = B.cile.opravaZaRano;
  const strop = B.cile.odolnost;

  it('každé ráno přidá každému cíli opravaZaRano bodů, nejvýš do stropu odolnosti', () => {
    const s = novaHra(1);
    jakoRano(s, 2);
    s.targets[0]!.hp = 0;
    s.targets[1]!.hp = 3;
    s.targets[2]!.hp = strop - 1;
    ok(s, { typ: 'dalsiNoc' });
    expect(s.targets[0]!.hp).toBe(Math.min(strop, oprava));
    expect(s.targets[1]!.hp).toBe(Math.min(strop, 3 + oprava));
    expect(s.targets[2]!.hp).toBe(strop);
    expect(s.targets[3]!.hp).toBe(strop);
  });

  it('bonus za energetiku se počítá ze stavu před opravou', () => {
    const s = novaHra(1);
    jakoRano(s, 2);
    // všechny uzly přesně pod hranicí: bez bonusu, i když je oprava přes hranici vrátí
    for (const t of s.targets) if (t.druh === 'energeticky') t.hp = B.konce.odolnostMin - 1;
    const pred = s.budget;
    ok(s, { typ: 'dalsiNoc' });
    expect(s.budget).toBe(pred + B.ekonomika.ranniPrijem);
    expect(s.bonusVyplaceno).toBe(0);
    for (const t of s.targets) {
      if (t.druh === 'energeticky')
        expect(t.hp).toBe(Math.min(strop, B.konce.odolnostMin - 1 + oprava));
    }
  });

  it('po 5. noci se neopravuje, konec se vyhodnotí ze stavu po noci', () => {
    const s = novaHra(1);
    jakoRano(s, 5);
    s.targets.forEach((t) => (t.hp = 1));
    ok(s, { typ: 'dalsiNoc' });
    expect(s.targets.every((t) => t.hp === 1)).toBe(true);
    expect(s.ending).toBe('tezke-ztraty');
  });
});

describe('noc nemění rozpočet, jednotky držíme pod kontrolou', () => {
  it('rozpočet po noci je stejný jako před ní, když nic neutratíme', () => {
    const s = novaHra(3);
    zacniPrazdnouNoc(s);
    jednotka(s, 'mobilni-1');
    expect(s.budget).toBe(2_300_000);
  });
});
