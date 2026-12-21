import { describe, expect, it } from 'vitest';
import { ROBOTI } from '../../bots/roboti';
import { command, createGame, step, visibleThreats, vychoziBalance as b } from '../../sim';
import type { DruhHrozby, VisibleThreat } from '../../sim';
import cs from '../../../texty/cs.json';
import { ukolNoci, ukolRozmisteni, ukolStrelce } from '../ukol';

const PRAZDNY = { vybranaJednotka: null, vybranaHrozba: null };

function hrozba(druh: DruhHrozby, koridor: number, poloha: number, id = 1): VisibleThreat {
  return {
    id,
    druh,
    koridor,
    poloha,
    usek: Math.floor(poloha),
    kusu: 5,
    odhalenaNavnada: false,
    zakazPalby: false,
    nasviceno: false,
  };
}

function noc() {
  const s = createGame(1, b);
  command(s, { typ: 'dokoncitBrifink' });
  command(s, { typ: 'zacitNoc' });
  return s;
}

describe('pokyn pro hráče', () => {
  it('balistická střela má přednost před vším ostatním', () => {
    const s = noc();
    const h = [hrozba('vrtulovy', 0, 2.5, 1), hrozba('balisticka', 0, 1, 2)];
    expect(ukolNoci(s, h, PRAZDNY)).toMatchObject({
      klic: 'patriot',
      uroven: 'poplach',
      ukazatel: { typ: 'hrozba', id: 2 },
    });
    expect(ukolNoci(s, [hrozba('balisticka', 4, 1)], PRAZDNY).klic).toBe('bezPatriotu');
    s.stock.patriot = 0;
    expect(ukolNoci(s, h, PRAZDNY).klic).toBe('patriotNabiji');
    expect(ukolStrelce(true, true, ukolNoci(s, h, PRAZDNY)).uroven).toBe('poplach');
  });

  it('ukáže na drony na dostřel a po nasvícení už nežádá o totéž', () => {
    const s = noc();
    const h = hrozba('vrtulovy', 5, 2.4);
    expect(ukolNoci(s, [h], PRAZDNY)).toMatchObject({ klic: 'nasvit', koridor: 5 });
    expect(ukolNoci(s, [{ ...h, nasviceno: true }], PRAZDNY).klic).toBe('strili');
    expect(ukolNoci(s, [{ ...h, odhalenaNavnada: true }], PRAZDNY).klic).toBe('cekej');
  });

  it('bez kulometů v koridoru navrhne přesun a pak místo', () => {
    const s = noc();
    const auto = s.units.find((u) => u.druh === 'mobilni' && u.koridor === 5)!;
    auto.koridor = 4;
    const h = [hrozba('vrtulovy', 5, 0.3)];
    const u = ukolNoci(s, h, PRAZDNY);
    expect(u).toMatchObject({ klic: 'presun', koridor: 5 });
    expect(ukolNoci(s, h, { ...PRAZDNY, vybranaJednotka: auto.id }).ukazatel).toMatchObject({
      typ: 'usek',
      koridor: 5,
    });
  });

  it('před nocí nejdřív nákup, pak start', () => {
    const s = createGame(1, b);
    command(s, { typ: 'dokoncitBrifink' });
    expect(ukolRozmisteni(s, null).prvek).toBe('nakup');
    command(s, { typ: 'koupit', druh: 'zachytne', pocetZasahu: 5 });
    expect(ukolRozmisteni(s, null).prvek).toBe('start');
    expect(ukolRozmisteni(s, 'mobilni-1').klic).toBe('umisti');
  });

  it('v celé hře vždy existuje pokyn s textem a cíl ukazatele je na mapě', () => {
    const s = createGame(5, b);
    const bot = ROBOTI[1]!.tovarna(5);
    while (s.phase !== 'konec' && s.phase !== 'odveta') {
      if (s.phase === 'brifink') {
        bot.brifink(s);
        command(s, { typ: 'dokoncitBrifink' });
      } else if (s.phase === 'rozmisteni') {
        bot.rozmisteni(s);
        command(s, { typ: 'zacitNoc' });
      } else if (s.phase === 'noc') {
        bot.tick(s);
        step(s);
        const h = visibleThreats(s);
        const u = ukolNoci(s, h, PRAZDNY);
        expect(cs.ukol).toHaveProperty(u.klic);
        const c = u.ukazatel;
        if (c?.typ === 'hrozba') expect(h.some((x) => x.id === c.id)).toBe(true);
      } else command(s, { typ: 'dalsiNoc' });
    }
  });
});
