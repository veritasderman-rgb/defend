import { describe, expect, it } from 'vitest';
import {
  command,
  createGame,
  doporuceneRozmisteni,
  doplneniZalohy,
  doporucenyNakup,
  sanceZasahu,
  step,
  visibleThreats,
  vychoziBalance as b,
} from '..';
import type { DruhHrozby, GameState, Threat } from '..';

function noc(): GameState {
  const s = createGame(3, b);
  command(s, { typ: 'dokoncitBrifink' });
  command(s, { typ: 'zacitNoc' });
  s.spawnQueue = [];
  return s;
}

function pridej(s: GameState, druh: DruhHrozby, koridor: number, poloha: number): Threat {
  const dobaPruletu = b.hrozby[druh].casPruletu / b.casovani.dt;
  const t: Threat = {
    id: s.nextThreatId++,
    druh,
    koridor,
    poloha,
    vek: (poloha / 4) * dobaPruletu,
    dobaPruletu,
    kusu: 5,
    cil: 'obytna',
    odhaleno: false,
    zakaz: false,
    rebHodil: [],
    bezMunice: false,
  };
  s.threats.push(t);
  return t;
}

describe('světlomet', () => {
  it('zvedne šanci kulometů a záchytných dronů o přídavek z balance.json, ostatním ne', () => {
    const s = noc();
    const t = pridej(s, 'vrtulovy', 5, 2.1);
    const mobilni = s.units.find((u) => u.druh === 'mobilni' && u.koridor === 5)!;
    const zachytne = s.units.find((u) => u.druh === 'zachytne')!;
    const pred = sanceZasahu(s, mobilni, t);
    const predZ = sanceZasahu(s, zachytne, t);
    const stredni = s.units.find((u) => u.druh === 'stredni')!;
    const predS = sanceZasahu(s, stredni, t);
    expect(command(s, { typ: 'nasvitit', threatId: t.id }).ok).toBe(true);
    expect(sanceZasahu(s, mobilni, t)).toBeCloseTo(pred + b.svetlomet.pridavekMobilni);
    expect(sanceZasahu(s, zachytne, t)).toBeCloseTo(predZ + b.svetlomet.pridavekZachytne);
    expect(sanceZasahu(s, stredni, t)).toBe(predS);
    expect(visibleThreats(s)[0]?.nasviceno).toBe(true);
  });

  it('nasvícený cíl má přednost před tím, který je blíž městu', () => {
    const s = noc();
    const vzadu = pridej(s, 'vrtulovy', 5, 2.1);
    pridej(s, 'vrtulovy', 5, 2.8);
    command(s, { typ: 'nasvitit', threatId: vzadu.id });
    const udalosti: Parameters<typeof step>[1] = [];
    step(s, udalosti);
    expect(udalosti.find((u) => u.typ === 'vystrel')).toMatchObject({ threatId: vzadu.id });
  });

  it('svítí jen na jeden cíl a po uplynutí času zhasne', () => {
    const s = noc();
    s.units = s.units.filter((u) => u.druh === 'stihacka');
    const a = pridej(s, 'vrtulovy', 0, 0);
    const c = pridej(s, 'vrtulovy', 1, 0);
    command(s, { typ: 'nasvitit', threatId: a.id });
    command(s, { typ: 'nasvitit', threatId: c.id });
    expect(visibleThreats(s).map((x) => x.nasviceno)).toEqual([false, true]);
    for (let i = 0; i <= b.svetlomet.trvani / b.casovani.dt; i++) step(s);
    expect(s.nasviceni).toBeNull();
  });

  it('odmítne střely, na které kulomet nestačí, neznámý cíl a jinou fázi', () => {
    const s = noc();
    const bal = pridej(s, 'balisticka', 0, 0);
    const plocha = pridej(s, 'plocha', 0, 0);
    for (const t of [bal, plocha])
      expect(command(s, { typ: 'nasvitit', threatId: t.id })).toEqual({
        ok: false,
        duvod: 'svetlomet-nedosahne',
      });
    expect(command(s, { typ: 'nasvitit', threatId: 999 }).ok).toBe(false);
    expect(command(createGame(1, b), { typ: 'nasvitit', threatId: 1 }).ok).toBe(false);
  });
});

describe('Připravit za mě', () => {
  it('rozmístí všechny jednotky platně a nepřekročí rozpočet', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const s = createGame(seed, b);
      command(s, { typ: 'dokoncitBrifink' });
      const mista = doporuceneRozmisteni(s);
      expect(mista.length).toBe(s.units.filter((u) => u.druh !== 'stihacka').length);
      for (const m of mista) expect(command(s, { typ: 'rozmistit', ...m }).ok).toBe(true);
      const n = doporucenyNakup(s);
      const cena =
        n.zachytne * b.jednotky.zachytne.cenaZasahu +
        n.protidronove * b.jednotky.protidronove.cenaZasahu;
      expect(n.zachytne).toBeGreaterThan(0);
      expect(cena).toBeLessThanOrEqual(s.budget / b.casovani.pocetNoci);
    }
  });

  it('stažená jednotka je v záloze a doplnění ji pošle zpět k ohroženému městu', () => {
    const s = createGame(4, b);
    expect(command(s, { typ: 'stahnout', unitId: 'mobilni-1' }).ok).toBe(false);
    command(s, { typ: 'dokoncitBrifink' });
    expect(command(s, { typ: 'stahnout', unitId: 'mobilni-1' }).ok).toBe(true);
    expect(command(s, { typ: 'stahnout', unitId: 'mobilni-1' })).toEqual({
      ok: false,
      duvod: 'nerozmistena',
    });
    expect(command(s, { typ: 'stahnout', unitId: 'stihacka-1' }).ok).toBe(false);
    const m = doplneniZalohy(s);
    expect(m).toHaveLength(1);
    expect(command(s, { typ: 'rozmistit', ...m[0]! }).ok).toBe(true);
    expect(doplneniZalohy(s)).toHaveLength(0);
  });
});
