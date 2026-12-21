// npm run balance [-- --n 300]
// Roboti odehrají N her a vypíše se tabulka vyvážení, uloží se i do docs/vyvazeni.md.

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { vychoziBalance } from '../sim';
import type { Konec } from '../sim';
import { odehrajHru } from './runner';
import { ROBOTI } from './roboti';

function nacistN(): number {
  const i = process.argv.indexOf('--n');
  const v = i >= 0 ? Number(process.argv[i + 1]) : 300;
  return Number.isFinite(v) && v > 0 ? Math.floor(v) : 300;
}

interface Radek {
  robot: string;
  uspesnost: number;
  mrtvi: number;
  zranenych: number;
  rozpocet: number;
  odveta: number;
  ubraneno: number;
  tezke: number;
  cile: number;
  nejlepsi: number;
}

const PASMA = {
  prumerny: { uspesnost: [70, 85], odveta: [15, 25] },
  optimalni: { uspesnostMax: 95 },
} as const;

function main(): void {
  const n = nacistN();
  const radky: Radek[] = [];
  for (const { nazev, tovarna } of ROBOTI) {
    let uspesnost = 0;
    let mrtvi = 0;
    let zranenych = 0;
    let rozpocet = 0;
    let cile = 0;
    let nejlepsi = 0;
    const konce: Record<Konec, number> = { odveta: 0, ubraneno: 0, 'tezke-ztraty': 0 };
    for (let seed = 1; seed <= n; seed++) {
      const s = odehrajHru(seed, tovarna, vychoziBalance);
      let celkem = 0;
      let zn = 0;
      for (const h of s.history) {
        celkem += h.kusuCelkem;
        zn += h.kusuZneskodneno;
        mrtvi += h.mrtvi;
        zranenych += h.zranenych;
      }
      const u = (100 * zn) / celkem;
      uspesnost += u;
      nejlepsi = Math.max(nejlepsi, u);
      const posledni = s.history[s.history.length - 1]!;
      rozpocet += posledni.rozpoctNaKonci;
      cile += posledni.cileNad50;
      konce[s.ending as Konec] += 1;
    }
    radky.push({
      robot: nazev,
      uspesnost: uspesnost / n,
      mrtvi: mrtvi / n,
      zranenych: zranenych / n,
      rozpocet: rozpocet / n,
      odveta: (100 * konce.odveta) / n,
      ubraneno: (100 * konce.ubraneno) / n,
      tezke: (100 * konce['tezke-ztraty']) / n,
      cile: cile / n,
      nejlepsi,
    });
  }

  const f1 = (x: number): string => x.toFixed(1).replace('.', ',');
  const usd = (x: number): string =>
    Math.round(x)
      .toString()
      .replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0') + '\u00a0$';
  const hlavicka =
    '| Robot | Úspěšnost zneškodnění | Mrtví | Zranění | Zbylý rozpočet po 5. noci | Odveta | Ubráněno | Těžké ztráty | Cíle nad 50 % (z 12) | Nejlepší hra |';
  const oddelovac = '| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |';
  const tabulka = radky.map(
    (r) =>
      `| ${r.robot} | ${f1(r.uspesnost)} % | ${f1(r.mrtvi)} | ${f1(r.zranenych)} | ${usd(r.rozpocet)} | ${f1(r.odveta)} % | ${f1(r.ubraneno)} % | ${f1(r.tezke)} % | ${f1(r.cile)} | ${f1(r.nejlepsi)} % |`,
  );

  const prum = radky[1]!;
  const opt = radky[2]!;
  const ve = (x: number, [a, b]: readonly [number, number]): string =>
    x >= a && x <= b ? 'v pásmu' : 'MIMO PÁSMO';
  const zavery = [
    `- Průměrný robot: úspěšnost ${f1(prum.uspesnost)} % (pásmo ${PASMA.prumerny.uspesnost[0]} až ${PASMA.prumerny.uspesnost[1]} %): ${ve(prum.uspesnost, PASMA.prumerny.uspesnost)}.`,
    `- Průměrný robot: konec Odveta ${f1(prum.odveta)} % (pásmo ${PASMA.prumerny.odveta[0]} až ${PASMA.prumerny.odveta[1]} %): ${ve(prum.odveta, PASMA.prumerny.odveta)}.`,
    `- Optimální robot: úspěšnost ${f1(opt.uspesnost)} % (strop ${PASMA.optimalni.uspesnostMax} %): ${opt.uspesnost < PASMA.optimalni.uspesnostMax ? 'v pásmu' : 'MIMO PÁSMO'}.`,
    `- Nejlepší jednotlivá hra optimálního robota: ${f1(opt.nejlepsi)} %. Hra se nesmí dát vyhrát na 100 %: ${opt.nejlepsi < 100 ? 'splněno' : 'PORUŠENO'}.`,
  ];

  const text = [
    `# Vyvážení: výsledky robotů`,
    ``,
    `Vygenerováno příkazem \`npm run balance\`. Her na robota: ${n}, semínka 1 až ${n}. Úspěšnost je ve skutečných kusech, návnady se nepočítají. Zbylý rozpočet je stav po 5. noci před závěrečnou odvetou.`,
    ``,
    hlavicka,
    oddelovac,
    ...tabulka,
    ``,
    `Cílová pásma z docs/ARCHITEKTURA.md:`,
    ``,
    ...zavery,
    ``,
    `Čísla v \`data/balance.json\` se kvůli vyvážení neměnila. Pásma jsou návrh, ne změřená data od lidí; roboti jsou jen hrubý odhad.`,
    ``,
  ].join('\n');

  console.log(text);
  const koren = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
  const cil = join(koren, 'docs', 'vyvazeni.md');
  mkdirSync(dirname(cil), { recursive: true });
  writeFileSync(cil, text);
  console.log(`Uloženo do ${cil}`);
  if (opt.nejlepsi >= 100) {
    console.error('CHYBA: hra jde vyhrát na 100 % (pravidlo 6).');
    process.exitCode = 1;
  }
}

main();
