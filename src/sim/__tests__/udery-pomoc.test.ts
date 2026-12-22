import { describe, expect, it } from 'vitest';
import { briefing, command, pocetKusuNoci } from '../index';
import { B, jakoRano, kopieBalance, novaHra, ok } from './pomocne';

function bohate() {
  const s = novaHra(1);
  s.budget = 20_000_000;
  return s;
}

describe('údery do týlu', () => {
  it('čtyři údery na sklad dají oslabení 32 % a pátý je odmítnut', () => {
    const b = kopieBalance();
    b.udery.posledniRanoZakaz = false; // aby šlo zkoušet i páté ráno
    const s = novaHra(1, b);
    s.budget = 20_000_000;
    for (let noc = 1 as 1 | 2 | 3 | 4; noc <= 4; noc++) {
      jakoRano(s, noc);
      ok(s, { typ: 'uder', cil: 'sklad' });
      expect(s.mods.drony).toBeCloseTo(0.08 * noc, 9);
      ok(s, { typ: 'dalsiNoc' });
    }
    expect(s.mods.drony).toBe(0.32);
    expect(s.strikes.sklad).toBe(4);
    jakoRano(s, 5);
    expect(command(s, { typ: 'uder', cil: 'sklad' })).toEqual({ ok: false, duvod: 'limit-uderu' });
    expect(s.mods.drony).toBe(0.32);
    expect(s.budget).toBe(20_000_000 - 4 * 550_000 + 4 * (1_100_000 + 300_000));
  });

  it('nejvýš jeden úder na sklad za ráno, další ráno zase jeden', () => {
    const s = bohate();
    jakoRano(s, 1);
    ok(s, { typ: 'uder', cil: 'sklad' });
    expect(command(s, { typ: 'uder', cil: 'sklad' })).toEqual({ ok: false, duvod: 'limit-uderu' });
    ok(s, { typ: 'dalsiNoc' });
    jakoRano(s, 2);
    ok(s, { typ: 'uder', cil: 'sklad' });
    expect(s.mods.drony).toBe(0.16);
  });

  it('úder stojí 550 000 / 825 000 / 1 100 000 $ a nejde bez peněz', () => {
    const s = novaHra(1);
    jakoRano(s, 1);
    s.budget = 549_999;
    expect(command(s, { typ: 'uder', cil: 'sklad' })).toEqual({ ok: false, duvod: 'malo-penez' });
    s.budget = 10_000_000;
    ok(s, { typ: 'uder', cil: 'sklad' });
    ok(s, { typ: 'uder', cil: 'letiste' });
    ok(s, { typ: 'uder', cil: 'rafinerie' });
    expect(s.budget).toBe(10_000_000 - 550_000 - 825_000 - 1_100_000);
    expect(s.utracenoUdery).toBe(2_475_000);
    expect(s.strikes).toEqual({ sklad: 1, letiste: true, rafinerie: 1 });
  });

  it('sklad oslabí drony ve všech zbývajících nocích', () => {
    const s = bohate();
    jakoRano(s, 1);
    ok(s, { typ: 'uder', cil: 'sklad' });
    ok(s, { typ: 'dalsiNoc' });
    expect(pocetKusuNoci(s, 2)).toMatchObject({ vrtulovy: 110, navnada: 46, proudovy: 0 });
    expect(pocetKusuNoci(s, 4)).toMatchObject({
      vrtulovy: 14,
      proudovy: 115,
      navnada: 14,
      balisticka: 3,
    });
    expect(pocetKusuNoci(s, 5)).toMatchObject({ plocha: 36, balisticka: 8 });
  });

  it('úder na letiště sníží střely s plochou dráhou letu v 5. noci z 36 na 27, jen jednou', () => {
    const s = bohate();
    s.night = 5;
    s.phase = 'rozmisteni';
    ok(s, { typ: 'zacitNoc' });
    expect(s.spawnQueue.filter((x) => x.druh === 'plocha')).toHaveLength(36);

    const t = bohate();
    jakoRano(t, 1);
    ok(t, { typ: 'uder', cil: 'letiste' });
    expect(command(t, { typ: 'uder', cil: 'letiste' }).ok).toBe(false);
    ok(t, { typ: 'dalsiNoc' });
    jakoRano(t, 4);
    expect(command(t, { typ: 'uder', cil: 'letiste' })).toEqual({
      ok: false,
      duvod: 'limit-uderu',
    });
    ok(t, { typ: 'dalsiNoc' });
    expect(t.night).toBe(5);
    ok(t, { typ: 'dokoncitBrifink' });
    ok(t, { typ: 'zacitNoc' });
    expect(t.spawnQueue.filter((x) => x.druh === 'plocha')).toHaveLength(27);
    // drony zůstávají beze změny
    expect(pocetKusuNoci(t, 5).proudovy).toBe(105);
  });

  it('rafinerie neoslabuje a nemá limit', () => {
    const s = bohate();
    jakoRano(s, 1);
    for (let i = 0; i < 5; i++) ok(s, { typ: 'uder', cil: 'rafinerie' });
    expect(s.mods).toEqual({ drony: 0, plocheDrahyNoc5: 0 });
    expect(s.strikes.rafinerie).toBe(5);
  });

  it('údery fungují jen ráno a po 5. noci už ne (rozpočet jde do odvety)', () => {
    const s = bohate();
    expect(command(s, { typ: 'uder', cil: 'sklad' })).toEqual({ ok: false, duvod: 'spatna-faze' });
    jakoRano(s, 5);
    expect(command(s, { typ: 'uder', cil: 'sklad' })).toEqual({
      ok: false,
      duvod: 'posledni-rano',
    });
  });

  it('úspěch se vyplatí: oslabené noci mají méně skupin k obraně', () => {
    const s = bohate();
    const pred = pocetKusuNoci(s, 3);
    jakoRano(s, 1);
    ok(s, { typ: 'uder', cil: 'sklad' });
    const po = pocetKusuNoci(s, 3);
    expect(po.proudovy).toBeLessThan(pred.proudovy);
  });
});

describe('zahraniční pomoc', () => {
  it('žádost z brífinku dorazí až další ráno a jen jednou za noc', () => {
    const s = novaHra(1);
    ok(s, { typ: 'zadostOPomoc', balicek: 'patriot' });
    expect(command(s, { typ: 'zadostOPomoc', balicek: 'stredni' })).toEqual({
      ok: false,
      duvod: 'uz-zadano',
    });
    expect(s.stock.patriot).toBe(12); // zatím nic
    expect(s.aid.arriving).toBe('patriot');
    jakoRano(s, 1);
    expect(s.stock.patriot).toBe(12);
    ok(s, { typ: 'dalsiNoc' });
    expect(s.stock.patriot).toBe(14);
    expect(s.aid.delivered).toBe(1);
    expect(s.aid.requestedThisNight).toBeNull();
  });

  it('obsah balíčků: 10 zásahů záchytných dronů, 8 střel středního dosahu, 2 střely Patriot', () => {
    for (const [balicek, klic, kolik, zacatek] of [
      ['zachytne', 'zachytne', 10, 0],
      ['stredni', 'stredni', 8, 10],
      ['patriot', 'patriot', 2, 12],
    ] as const) {
      const s = novaHra(1);
      ok(s, { typ: 'zadostOPomoc', balicek });
      jakoRano(s, 1);
      ok(s, { typ: 'dalsiNoc' });
      expect(s.stock[klic]).toBe(zacatek + kolik);
    }
  });

  it('žádost z 5. brífinku nedorazí a hra to označí jako pozdě', () => {
    const s = novaHra(1);
    s.night = 5;
    s.phase = 'brifink';
    const r = command(s, { typ: 'zadostOPomoc', balicek: 'patriot' });
    expect(r).toEqual({ ok: true, pozde: true });
    expect(s.aid.late).toBe(true);
    expect(s.aid.arriving).toBeNull();
    jakoRano(s, 5);
    ok(s, { typ: 'dalsiNoc' });
    expect(s.stock.patriot).toBe(12);
    expect(s.aid.delivered).toBe(0);
    expect(s.aid.late).toBe(true);
  });

  it('za hru dorazí nejvýš 4 balíčky', () => {
    const s = novaHra(1);
    for (let noc = 1 as 1 | 2 | 3 | 4 | 5; noc <= 5; noc++) {
      s.night = noc;
      s.phase = 'brifink';
      s.aid.requestedThisNight = null;
      ok(s, { typ: 'zadostOPomoc', balicek: 'zachytne' });
      jakoRano(s, noc);
      ok(s, { typ: 'dalsiNoc' });
    }
    expect(s.aid.delivered).toBe(B.pomoc.maxBalicku);
    expect(s.stock.zachytne).toBe(40);
  });

  it('herní odměna nezávisí na daru: žádost nic neověřuje, jen vybere balíček', () => {
    const s = novaHra(1);
    expect(command(s, { typ: 'zadostOPomoc', balicek: 'neexistuje' as never })).toEqual({
      ok: false,
      duvod: 'neplatny-balicek',
    });
    expect(command(s, { typ: 'zadostOPomoc', balicek: 'stredni' }).ok).toBe(true);
  });

  it('žádat lze jen v brífinku', () => {
    const s = novaHra(1);
    ok(s, { typ: 'dokoncitBrifink' });
    expect(command(s, { typ: 'zadostOPomoc', balicek: 'stredni' })).toEqual({
      ok: false,
      duvod: 'spatna-faze',
    });
  });
});

describe('brífink a rozvědka', () => {
  it('odhad je správný zhruba v 70 % případů a briefing() nemění stav', () => {
    let pocet = 0;
    let smery = 0;
    const N = 3000;
    for (let seed = 1; seed <= N; seed++) {
      const s = novaHra(seed);
      const pred = JSON.stringify(s);
      briefing(s);
      expect(JSON.stringify(s)).toBe(pred);
      if (s.brief.spravnyPocet) pocet++;
      if (s.brief.spravneSmery) smery++;
    }
    expect(Math.abs(pocet / N - 0.7)).toBeLessThan(0.03);
    expect(Math.abs(smery / N - 0.7)).toBeLessThan(0.03);
  });

  it('správný odhad má pravý počet i hlavní směry, špatný se liší o 30 %', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const s = novaHra(seed);
      const pravda = pocetKusuNoci(s, 1);
      const kusy = Object.values(pravda).reduce((a, c) => a + c, 0);
      const br = briefing(s);
      if (s.brief.spravnyPocet) expect(br.odhadKusu).toBe(kusy);
      else expect(Math.abs(br.odhadKusu - kusy) / kusy).toBeCloseTo(0.3, 1);
      if (s.brief.spravneSmery) expect(br.hlavniSmery).toEqual(s.plan.hlavni);
      else {
        expect(br.hlavniSmery).toHaveLength(2);
        const spolecne = br.hlavniSmery.filter((k) => s.plan.hlavni.includes(k));
        expect(spolecne).toHaveLength(1);
      }
    }
  });

  it('každá noc má vlastní odhad a nová hlavní směry', () => {
    const s = novaHra(5);
    expect(briefing(s).noc).toBe(1);
    jakoRano(s, 1);
    ok(s, { typ: 'dalsiNoc' });
    expect(briefing(s).noc).toBe(2);
    expect(briefing(s).typy).toEqual(['vrtulovy', 'navnada']);
  });
});
