import { expect, it } from 'vitest';
import { command, createGame, step, vychoziBalance as b } from '..';

it('auto na cestě při svítání dojede, aby šla hra ráno uložit', () => {
  const s = createGame(3, b);
  command(s, { typ: 'dokoncitBrifink' });
  command(s, { typ: 'zacitNoc' });
  const auto = s.units.find((u) => u.druh === 'mobilni' && u.koridor === 0)!;
  while (s.phase === 'noc') {
    if (s.time > b.casovani.delkaNoci - 2 && !auto.presun && auto.koridor === 0)
      command(s, { typ: 'presunout', unitId: auto.id, koridor: 3, usek: 2 });
    step(s);
  }
  expect(s.phase).toBe('rano');
  expect(auto.presun).toBeNull();
  expect(auto.koridor).toBe(3);
});
