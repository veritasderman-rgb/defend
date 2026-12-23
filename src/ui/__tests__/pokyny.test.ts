import { describe, expect, it } from 'vitest';
import {
  command,
  createGame,
  doporucenaPomoc,
  doporucenyNakup,
  doporuceneRozmisteni,
  step,
  vychoziBalance,
  visibleThreats,
  type GameState,
} from '../../sim';
import { cileStihacek, navrhPresunu, ukolNoci } from '../ukol';

/** Udělá přesně to, co říká pruh s pokynem. */
function poslechni(s: GameState): void {
  const hrozby = visibleThreats(s);
  const u = ukolNoci(s, hrozby, { vybranaJednotka: null });
  const id = u.ukazatel?.typ === 'hrozba' ? u.ukazatel.id : null;
  if (u.prvek === 'patriot' && id !== null) {
    const bat = s.units.find(
      (x) => x.druh === 'patriot' && x.koridor === u.koridor && s.tick >= x.prebitiDoTicku,
    );
    const pocet = s.stock.patriot >= 2 ? 2 : 1;
    if (bat) command(s, { typ: 'patriot', unitId: bat.id, threatId: id, pocet });
  } else if (u.prvek === 'stihacka') {
    for (const h of cileStihacek(s, hrozby)) command(s, { typ: 'stihacka', threatId: h.id });
  } else if (u.klic === 'nasvit' && id !== null) {
    command(s, { typ: 'nasvitit', threatId: id });
  } else if (u.prvek === 'presun') {
    const n = navrhPresunu(s, hrozby);
    if (n) command(s, { typ: 'presunout', ...n });
  }
}

function hraj(seed: number): GameState {
  const s = createGame(seed, vychoziBalance);
  while (s.history.length < vychoziBalance.casovani.pocetNoci) {
    if (s.phase === 'brifink') {
      const balicek = doporucenaPomoc(s);
      if (balicek) command(s, { typ: 'zadostOPomoc', balicek });
      command(s, { typ: 'dokoncitBrifink' });
    } else if (s.phase === 'rozmisteni') {
      for (const m of doporuceneRozmisteni(s)) command(s, { typ: 'rozmistit', ...m });
      const n = doporucenyNakup(s);
      for (const druh of ['protidronove', 'zachytne'] as const)
        if (n[druh] > 0) command(s, { typ: 'koupit', druh, pocetZasahu: n[druh] });
      command(s, { typ: 'zacitNoc' });
    } else if (s.phase === 'noc') {
      if (s.tick % 10 === 0) poslechni(s);
      step(s);
    } else command(s, { typ: 'dalsiNoc' });
  }
  return s;
}

describe('hráč, který jen poslouchá pokyny', () => {
  it('ubrání většinu cílů a poslední noc je nejtěžší', () => {
    const noci = [0, 0, 0, 0, 0];
    const her = 30;
    for (let i = 1; i <= her; i++)
      hraj(i).history.forEach((n, k) => {
        noci[k] = (noci[k] as number) + n.kusuZneskodneno / n.kusuCelkem / her;
      });
    // hodnoty naměřené 23. 12. 2026: 85, 91, 78, 77 a 59 %
    expect(noci[0]).toBeGreaterThan(0.8);
    // skutečná obrana té noci zneškodnila 72 %, hra nesmí být o moc snazší
    expect(noci[0]).toBeLessThan(0.9);
    expect(noci[2]).toBeGreaterThan(0.72);
    expect(noci[3]).toBeGreaterThan(0.71);
    expect(noci[4]).toBeGreaterThan(0.54);
    expect(Math.min(...noci)).toBe(noci[4]);
  });
});
