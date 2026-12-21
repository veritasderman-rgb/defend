import { describe, expect, it } from 'vitest';
import { command, obetiZasahu, step } from '../index';
import type { Command, GameState } from '../types';
import {
  B,
  bezJednotek,
  nastavFronu,
  novaHra,
  odehrajNoc,
  ok,
  zacniNoc,
  zacniPrazdnouNoc,
} from './pomocne';

describe('škody a oběti', () => {
  it('model obětí odpovídá balance.json, návnada nic', () => {
    expect(obetiZasahu(B, 'vrtulovy')).toEqual(B.obeti.skupinaDronu);
    expect(obetiZasahu(B, 'proudovy')).toEqual(B.obeti.skupinaDronu);
    expect(obetiZasahu(B, 'plocha')).toEqual({
      mrtvi: B.obeti.plocha.mrtvi,
      zranenych: B.obeti.plocha.zranenych,
    });
    expect(obetiZasahu(B, 'balisticka')).toEqual({
      mrtvi: B.obeti.balisticka.mrtvi,
      zranenych: B.obeti.balisticka.zranenych,
    });
    expect(obetiZasahu(B, 'navnada')).toEqual({ mrtvi: 0, zranenych: 0 });
  });

  it('kalibrace na noc 19. 12. dá 4 až 5 mrtvých (vzorec z balance.json)', () => {
    const k = B.obeti.kalibrace.noc19_12!;
    const skupin = Math.ceil(k.kusuDronu / B.hrozby.vrtulovy.kusuNaIkonu);
    const mrtvi =
      B.obeti.podilObytnychKalibrace *
      (skupin * obetiZasahu(B, 'proudovy').mrtvi +
        k.balistickych * obetiZasahu(B, 'balisticka').mrtvi);
    expect(mrtvi).toBeGreaterThanOrEqual(k.ocekavanoMin);
    expect(mrtvi).toBeLessThanOrEqual(k.ocekavanoMax);
  });

  it('kalibrace v simulaci: 29 dronů a 3 balistické při polovině zásahů na obytné čtvrti', () => {
    let soucet = 0;
    const N = 300;
    for (let seed = 1; seed <= N; seed++) {
      const s = novaHra(seed);
      s.night = 4;
      s.phase = 'rozmisteni';
      bezJednotek(s);
      ok(s, { typ: 'zacitNoc' });
      const fronta = s.spawnQueue.slice(0, 9);
      fronta.forEach((sp, i) => {
        sp.druh = i < 6 ? 'proudovy' : 'balisticka';
        sp.kusu = i < 6 ? 5 : 1;
        sp.tick = 0;
      });
      // původní cíl (obytná / energetika) padl z generátoru s poměrem 0,5
      nastavFronu(s, fronta);
      odehrajNoc(s);
      soucet += s.history[0]!.mrtviPresne;
    }
    const prumer = soucet / N;
    expect(prumer).toBeGreaterThan(4);
    expect(prumer).toBeLessThan(5);
  });

  it('zásah obytné čtvrti: oběti i škoda; zásah energetiky jen škoda a výpadek proudu', () => {
    const s = novaHra(1);
    bezJednotek(s);
    zacniPrazdnouNoc(s);
    nastavFronu(s, [
      { tick: 0, vlna: 1, druh: 'plocha', koridor: 0, kusu: 1, cil: 'obytna' },
      { tick: 0, vlna: 1, druh: 'balisticka', koridor: 1, kusu: 1, cil: 'energeticky' },
      { tick: 0, vlna: 1, druh: 'balisticka', koridor: 1, kusu: 1, cil: 'energeticky' },
    ]);
    odehrajNoc(s);
    const n = s.history[0]!;
    expect(n.mrtvi).toBe(1);
    expect(n.zranenych).toBe(B.obeti.plocha.zranenych);
    expect(s.targets.find((t) => t.koridor === 0 && t.druh === 'obytna')!.hp).toBe(
      B.cile.odolnost - B.hrozby.plocha.skoda,
    );
    expect(s.targets.find((t) => t.koridor === 1 && t.druh === 'energeticky')!.hp).toBe(
      Math.max(0, B.cile.odolnost - 2 * B.hrozby.balisticka.skoda),
    );
    expect(n.mestaBezProudu).toBe(
      B.cile.odolnost - 2 * B.hrozby.balisticka.skoda < B.konce.odolnostMin ? 1 : 0,
    );
    expect(n.zasahyMesta).toEqual([1, 2, 0, 0, 0, 0]);
    const nad = s.targets.filter((t) => t.hp >= B.konce.odolnostMin).length;
    expect(n.cileNad50).toBe(nad);
  });

  it('obytná čtvrť pod 50 % zvyšuje oběti dalších zásahů o polovinu', () => {
    const s = novaHra(1);
    bezJednotek(s);
    zacniPrazdnouNoc(s);
    const ctvrt = s.targets.find((t) => t.koridor === 2 && t.druh === 'obytna')!;
    ctvrt.hp = B.konce.odolnostMin; // přesně na hranici: zvýšení ještě neplatí
    nastavFronu(s, [{ tick: 0, vlna: 1, druh: 'balisticka', koridor: 2, kusu: 1, cil: 'obytna' }]);
    odehrajNoc(s);
    expect(s.history[0]!.mrtviPresne).toBe(2);
    expect(ctvrt.hp).toBe(Math.max(0, B.konce.odolnostMin - B.hrozby.balisticka.skoda));

    const t = novaHra(1);
    bezJednotek(t);
    zacniPrazdnouNoc(t);
    const c2 = t.targets.find((x) => x.koridor === 2 && x.druh === 'obytna')!;
    c2.hp = B.konce.odolnostMin - 1;
    nastavFronu(t, [{ tick: 0, vlna: 1, druh: 'balisticka', koridor: 2, kusu: 1, cil: 'obytna' }]);
    odehrajNoc(t);
    expect(t.history[0]!.mrtviPresne).toBe(3);
    expect(t.history[0]!.zranenychPresne).toBe(
      B.obeti.balisticka.zranenych * (1 + B.obeti.zvyseniPodObytne),
    );
  });

  it('škoda se nedostane pod nulu a hrozba mimo koridor města nic nezasáhne', () => {
    const s = novaHra(1);
    bezJednotek(s);
    zacniPrazdnouNoc(s);
    s.targets.find((t) => t.koridor === 3 && t.druh === 'obytna')!.hp = 1;
    nastavFronu(s, [{ tick: 0, vlna: 1, druh: 'plocha', koridor: 3, kusu: 1, cil: 'obytna' }]);
    odehrajNoc(s);
    expect(s.targets.find((t) => t.koridor === 3 && t.druh === 'obytna')!.hp).toBe(0);
    expect(s.targets.filter((t) => t.hp < 10)).toHaveLength(1);
  });

  it('statistika noci: zneškodněné i prošlé kusy dávají dohromady celek, návnady zvlášť', () => {
    const s = novaHra(9);
    s.night = 3;
    s.phase = 'rozmisteni';
    ok(s, { typ: 'zacitNoc' });
    odehrajNoc(s);
    const n = s.history[0]!;
    expect(n.kusuZneskodneno + n.kusuProslo).toBe(n.kusuCelkem);
    expect(n.skupinZneskodneno + n.skupinProslo).toBe(n.skupinCelkem);
    expect(n.kusuCelkem).toBe(115);
    expect(n.navnadKusu).toBe(25);
    expect(n.skupinCelkem).toBe(23);
  });
});

function odehrajHru(seed: number, rozdel = false): { s: GameState; json: string } {
  let s = novaHra(seed);
  for (let noc = 1; noc <= 5; noc++) {
    const prikazy: Command[] = [
      { typ: 'zadostOPomoc', balicek: noc % 2 ? 'patriot' : 'stredni' },
      { typ: 'dokoncitBrifink' },
      { typ: 'koupit', druh: 'zachytne', pocetZasahu: 5 },
      { typ: 'rozmistit', unitId: 'mobilni-1', koridor: noc % 6, usek: 1 },
      { typ: 'zacitNoc' },
    ];
    for (const c of prikazy) command(s, c);
    let k = 0;
    while (s.phase === 'noc') {
      step(s);
      k++;
      if (k % 25 === 0 && s.threats.length > 0) {
        command(s, { typ: 'stihacka', threatId: (s.threats[0] ?? { id: 0 }).id });
        const posledni = s.threats[s.threats.length - 1];
        if (posledni) command(s, { typ: 'zakazPalby', threatId: posledni.id, ano: true });
        const prvni = s.threats[0];
        if (prvni)
          command(s, { typ: 'patriot', unitId: 'patriot-1', threatId: prvni.id, pocet: 2 });
      }
      if (rozdel && k === 400) s = JSON.parse(JSON.stringify(s)) as GameState;
    }
    command(s, { typ: 'uder', cil: 'sklad' });
    command(s, { typ: 'dalsiNoc' });
  }
  return { s, json: JSON.stringify(s) };
}

describe('determinismus a serializace', () => {
  it('stejné semínko a stejné příkazy dají stejný stav', () => {
    expect(odehrajHru(123).json).toBe(odehrajHru(123).json);
  });

  it('jiné semínko dá jiný průběh', () => {
    expect(odehrajHru(123).json).not.toBe(odehrajHru(124).json);
  });

  it('stav jde uložit do JSON a po obnovení pokračovat beze změny výsledku', () => {
    const a = odehrajHru(77, false);
    const b = odehrajHru(77, true);
    expect(b.json).toBe(a.json);
  });

  it('stav nemá nic, co by JSON ztratil', () => {
    const s = odehrajHru(5).s;
    expect(JSON.parse(JSON.stringify(s))).toEqual(s);
  });

  it('hra nikdy nejde vyhrát na 100 % zneškodněných kusů bez úderů', () => {
    const s = odehrajHru(3).s;
    const celkem = s.history.reduce((a, n) => a + n.kusuCelkem, 0);
    const zn = s.history.reduce((a, n) => a + n.kusuZneskodneno, 0);
    expect(zn).toBeLessThan(celkem);
  });

  it('začíná noc a uzavírá se se statistikou v historii', () => {
    const s = novaHra(4);
    zacniNoc(s);
    odehrajNoc(s);
    expect(s.history).toHaveLength(1);
    expect(s.history[0]!.noc).toBe(1);
    expect(s.phase).toBe('rano');
  });
});
