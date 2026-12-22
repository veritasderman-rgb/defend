import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { DRUHY_HROZEB, overBalance, pocetSkupin } from '../index';
import { B } from './pomocne';

describe('balance.json', () => {
  it('projde kontrolou konzistence', () => {
    expect(overBalance(B)).toEqual([]);
  });

  it('plná obrana stojí 10 175 000 $ a má 85 + 61 skupin (součty z balance.json)', () => {
    let levne = 0;
    let proudove = 0;
    let cena = 0;
    const cenaLevne = B.jednotky.zachytne.cenaZasahu;
    const cenaProudove = B.jednotky.protidronove.cenaZasahu;
    for (const sc of B.scenare) {
      const l = sc.ikony.vrtulovy + sc.ikony.navnada;
      const p = sc.ikony.proudovy;
      levne += l;
      proudove += p;
      cena += l * cenaLevne + p * cenaProudove;
    }
    expect(levne).toBe(85);
    expect(proudove).toBe(61);
    expect(cena).toBe(10_175_000);
    expect(levne).toBe(B.kontrola.skupinVrtulovychANavnad);
    expect(proudove).toBe(B.kontrola.skupinProudovych);
    expect(cena).toBe(B.kontrola.planaObranaUSD);
  });

  it('ceny jednotlivých nocí odpovídají tabulce GDD', () => {
    const cena = (n: number) => {
      const sc = B.scenare[n - 1]!;
      return (
        (sc.ikony.vrtulovy + sc.ikony.navnada) * B.jednotky.zachytne.cenaZasahu +
        sc.ikony.proudovy * B.jednotky.protidronove.cenaZasahu
      );
    };
    expect([1, 2, 3, 4, 5].map(cena)).toEqual([
      630_000, 1_020_000, 2_265_000, 3_305_000, 2_955_000,
    ]);
  });

  it('strop rozpočtu za celou hru je 7 900 000 $', () => {
    const e = B.ekonomika;
    const strop = e.start + (B.casovani.pocetNoci - 1) * e.ranniPrijem + e.bonusMaxZaHru;
    expect(strop).toBe(7_900_000);
    expect(strop).toBe(B.kontrola.stropRozpoctuUSD);
    expect(e.bonusMaxZaRano * (B.casovani.pocetNoci - 1)).toBe(e.bonusMaxZaHru);
    // rozpočet pokryje nejvýš 80 % plné obrany
    expect(strop / B.kontrola.planaObranaUSD).toBeLessThan(0.8001);
  });

  it('kusy na ikonu a počty skupin sedí s tabulkou scénářů', () => {
    for (const sc of B.scenare) {
      for (const d of DRUHY_HROZEB) {
        expect(pocetSkupin(sc.kusy[d], B.hrozby[d].kusuNaIkonu)).toBe(sc.ikony[d]);
      }
    }
  });

  it('násobky cen sedí: 10 dronů po 3 000 $, 5 raket po 25 000 $, FP-1 po 55 000 $', () => {
    expect((B.jednotky.zachytne.dronuNaZasah ?? 0) * (B.jednotky.zachytne.cenaDronu ?? 0)).toBe(
      B.jednotky.zachytne.cenaZasahu,
    );
    expect(
      (B.jednotky.protidronove.raketNaZasah ?? 0) * (B.jednotky.protidronove.cenaRakety ?? 0),
    ).toBe(B.jednotky.protidronove.cenaZasahu);
    for (const k of ['sklad', 'letiste', 'rafinerie'] as const) {
      expect(B.udery[k].kusuFP1 * B.udery.cenaFP1).toBe(B.udery[k].cena);
    }
    expect([B.udery.sklad.cena, B.udery.letiste.cena, B.udery.rafinerie.cena]).toEqual([
      550_000, 825_000, 1_100_000,
    ]);
  });

  it('jednotek je 19, koridorů a měst 6, cílů 12', () => {
    const celkem = Object.values(B.jednotky).reduce((a, j) => a + j.pocet, 0);
    expect(celkem).toBe(19);
    expect(B.mapa.koridory).toHaveLength(6);
    expect(B.mapa.koridory.map((k) => k.mesto)).toEqual([
      'Kyjev',
      'Charkov',
      'Dnipro',
      'Záporoží',
      'Oděsa',
      'Lvov',
    ]);
    expect(B.casovani.delkaNoci).toBe(120);
  });

  it('každý klíč z herniHodnoty je v dokumentu GDD', () => {
    const gdd = readFileSync(join(__dirname, '../../../docs/GDD.md'), 'utf8');
    expect(gdd).toContain('Doplněné herní hodnoty');
    for (const klic of B.herniHodnoty) expect(gdd.includes(klic), klic).toBe(true);
  });
});

describe('zdrojový kód simulace', () => {
  function soubory(dir: string): string[] {
    const out: string[] = [];
    for (const f of readdirSync(dir)) {
      const p = join(dir, f);
      if (statSync(p).isDirectory()) {
        if (f !== '__tests__') out.push(...soubory(p));
      } else if (p.endsWith('.ts')) out.push(p);
    }
    return out;
  }

  it('nepoužívá Math.random, Date.now ani prvky prohlížeče', () => {
    for (const f of soubory(join(__dirname, '..'))) {
      const kod = readFileSync(f, 'utf8');
      expect(kod, f).not.toMatch(/Math\.random|Date\.now|new Date|performance\.now/);
      expect(kod, f).not.toMatch(/\b(window|document|localStorage)\b/);
    }
  });
});
