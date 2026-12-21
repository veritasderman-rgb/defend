import { describe, expect, it } from 'vitest';
import { command, createGame, doporucenaPomoc, souhrnHry, step, vychoziBalance } from '..';
import type { DruhBalicku, GameState } from '..';

/** Celá hra jen s automatickou palbou; `pomoc` je balíček, o který hráč každou noc žádá. */
function hra(seed: number, pomoc: DruhBalicku | null): GameState {
  const s = createGame(seed, vychoziBalance);
  while (s.phase !== 'konec' && s.phase !== 'odveta') {
    if (s.phase === 'brifink') {
      if (pomoc) command(s, { typ: 'zadostOPomoc', balicek: pomoc });
      command(s, { typ: 'dokoncitBrifink' });
    } else if (s.phase === 'rozmisteni') command(s, { typ: 'zacitNoc' });
    else if (s.phase === 'noc') step(s);
    else command(s, { typ: 'dalsiNoc' });
  }
  return s;
}

describe('účet zahraniční pomoci', () => {
  it('bez žádosti nezastaví darovaná munice nic', () => {
    expect(souhrnHry(hra(3, null)).kusuPomoci).toBe(0);
  });

  it('darované záchytné drony se vystřílí první a zásahy se počítají', () => {
    const s = hra(3, 'zachytne');
    const sh = souhrnHry(s);
    expect(sh.kusuPomoci).toBeGreaterThan(0);
    expect(sh.kusuPomoci).toBeLessThanOrEqual(sh.kusuZneskodneno);
    expect(s.aid.zbyva.zachytne).toBeLessThanOrEqual(s.stock.zachytne);
  });

  it('bez munice a bez pomoci prochází cíle kolem prázdných jednotek', () => {
    const bez = souhrnHry(hra(3, null)).kusuBezMunice;
    expect(bez).toBeGreaterThan(0);
    expect(souhrnHry(hra(3, 'zachytne')).kusuBezMunice).toBeLessThan(bez);
  });

  it('doporučí balíček podle toho, co letí příští noc', () => {
    const s = createGame(1, vychoziBalance);
    expect(doporucenaPomoc(s)).toBe('zachytne');
    s.night = 4;
    s.stock.patriot = 0;
    expect(doporucenaPomoc(s)).toBe('patriot');
    s.stock.patriot = 100;
    s.stock.stredni = 0;
    expect(doporucenaPomoc(s)).toBe('stredni');
    s.night = 5;
    expect(doporucenaPomoc(s)).toBeNull();
  });
});
