import { describe, expect, it } from 'vitest';
import { ROBOTI } from '../../bots/roboti';
import {
  command,
  createGame,
  step,
  visibleThreats,
  vychoziBalance as b,
  vzletyNoci,
} from '../../sim';
import type { DruhHrozby, VisibleThreat } from '../../sim';
import cs from '../../../texty/cs.json';
import { cileStihacek, ukolNoci, ukolRozmisteni, ukolStrelce } from '../ukol';

const PRAZDNY = { vybranaJednotka: null };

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
  // první noc letka nelétá, pokyny se zkoušejí s plným počtem vzletů
  s.stihacka.vzletyZbyva = vzletyNoci(b, 2);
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
    expect(ukolNoci(s, h, { vybranaJednotka: auto.id }).ukazatel).toMatchObject({
      typ: 'usek',
      koridor: 5,
    });
  });

  it('před nocí nejdřív nákup, pak start', () => {
    const s = createGame(1, b);
    command(s, { typ: 'dokoncitBrifink' });
    expect(ukolRozmisteni(s).prvek).toBe('nakup');
    command(s, { typ: 'koupit', druh: 'zachytne', pocetZasahu: 5 });
    expect(ukolRozmisteni(s).prvek).toBe('start');
    command(s, { typ: 'stahnout', unitId: 'mobilni-1' });
    expect(ukolRozmisteni(s).klic).toBe('zaloha');
  });

  it('stíhačky pošle na řízenou střelu, pak na drony nejblíž u města, balistiku vynechá', () => {
    const s = noc();
    const h = [
      hrozba('vrtulovy', 0, 1, 1),
      hrozba('balisticka', 0, 3, 2),
      hrozba('plocha', 1, 0.5, 3),
      hrozba('vrtulovy', 2, 3.1, 4),
      { ...hrozba('vrtulovy', 2, 3.5, 5), odhalenaNavnada: true },
      hrozba('vrtulovy', 3, 0.2, 6),
    ];
    expect(cileStihacek(s, h).map((x) => x.id)).toEqual([3, 4, 1]);
    expect(ukolNoci(s, [h[2]!], PRAZDNY)).toMatchObject({ klic: 'stihacka', prvek: 'stihacka' });
  });

  it('když je dronů u měst moc, poradí stíhačky, dokud mají vzlet', () => {
    const s = noc();
    const h = [1, 2, 3].map((id) => hrozba('vrtulovy', id, 2.5, id));
    expect(ukolNoci(s, h, PRAZDNY).klic).toBe('stihackyPomoc');
    s.stihacka.vzletyZbyva = 0;
    expect(ukolNoci(s, h, PRAZDNY).klic).not.toBe('stihackyPomoc');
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
