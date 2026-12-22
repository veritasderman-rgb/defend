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
    // jedna partie je věc náhody, rozhoduje součet
    const soucet = (pomoc: DruhBalicku | null): number =>
      [1, 2, 3, 4, 5, 6, 7, 8].reduce(
        (n, seed) => n + souhrnHry(hra(seed, pomoc)).kusuBezMunice,
        0,
      );
    expect(soucet(null)).toBeGreaterThan(0);
    expect(soucet('zachytne')).toBeLessThan(soucet(null));
  });

  it('munice, která dojde až po průletu, se za chybějící nepočítá', () => {
    const s = createGame(3, vychoziBalance);
    command(s, { typ: 'dokoncitBrifink' });
    command(s, { typ: 'zacitNoc' });
    s.spawnQueue = [];
    // ve městě stojí jen skupina, která munici nepotřebuje
    for (const u of s.units) if (u.druh !== 'mobilni') u.koridor = null;
    const hrozba = (bezMunice: boolean, id: number) => ({
      id,
      druh: 'vrtulovy' as const,
      koridor: 0,
      poloha: 3.99,
      vek: 299,
      dobaPruletu: 300,
      kusu: 5,
      cil: 'obytna' as const,
      odhaleno: false,
      zakaz: true,
      rebHodil: [],
      bezMunice,
    });
    s.threats = [hrozba(false, 901), hrozba(true, 902)];
    s.stock.zachytne = 0;
    step(s);
    expect(s.nightStats.kusuProslo).toBe(10);
    expect(s.nightStats.kusuBezMunice).toBe(5);
  });

  it('balistická střela se počítá, jen když má baterie nabito a sklad je prázdný', () => {
    const zkus = (strel: number, prebiti: number): number => {
      const s = createGame(3, vychoziBalance);
      command(s, { typ: 'dokoncitBrifink' });
      command(s, { typ: 'zacitNoc' });
      s.spawnQueue = [{ tick: 0, vlna: 1, druh: 'balisticka', koridor: 0, kusu: 1, cil: 'obytna' }];
      for (const u of s.units) {
        u.koridor = u.id === 'patriot-1' ? 0 : null;
        if (u.id === 'patriot-1') u.prebitiDoTicku = prebiti;
      }
      s.stock.patriot = strel;
      for (let i = 0; i < 100; i++) step(s);
      expect(s.nightStats.kusuProslo).toBe(1);
      return s.nightStats.kusuBezMunice;
    };
    expect(zkus(0, 0)).toBe(1);
    expect(zkus(5, 0)).toBe(0);
    expect(zkus(0, 500)).toBe(0);
  });

  it('doporučí balíček podle toho, co letí příští noc', () => {
    const s = createGame(1, vychoziBalance);
    // střely středního dosahu se nedají koupit a na proudové drony chybějí
    expect(doporucenaPomoc(s)).toBe('stredni');
    s.stock.stredni = 100;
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
