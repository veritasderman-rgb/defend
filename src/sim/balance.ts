import balanceJson from '../../data/balance.json';
import type { Balance, DruhHrozby, DruhJednotky } from './types';

/** Výchozí balance z data/balance.json. */
export const vychoziBalance: Balance = balanceJson as unknown as Balance;

export const DRUHY_HROZEB: DruhHrozby[] = [
  'vrtulovy',
  'proudovy',
  'navnada',
  'plocha',
  'balisticka',
];
export const DRUHY_JEDNOTEK: DruhJednotky[] = [
  'mobilni',
  'zachytne',
  'protidronove',
  'reb',
  'stredni',
  'stihacka',
  'patriot',
];

/** Počet skupin (ikon) pro daný počet kusů. */
export function pocetSkupin(kusy: number, kusuNaIkonu: number): number {
  return Math.ceil(kusy / kusuNaIkonu);
}

/** Základní kontrola konzistence balance. Vrací seznam problémů, prázdný = v pořádku. */
export function overBalance(b: Balance): string[] {
  const chyby: string[] = [];
  const noci = b.casovani.pocetNoci;
  if (b.scenare.length !== noci) chyby.push('počet scénářů neodpovídá počtu noci');
  if (b.cile.pomerObytnaPodleNoci.length !== noci) chyby.push('pomerObytnaPodleNoci');
  if (b.jednotky.stihacka.vzletyPodleNoci?.length !== noci) chyby.push('vzletyPodleNoci');
  if (b.mapa.koridory.length !== 6) chyby.push('koridorů musí být 6');
  if (Math.abs(b.mapa.koridory.reduce((a, k) => a + k.vaha, 0) - 1) > 1e-9)
    chyby.push('váhy koridorů nedávají 1');
  const soucetPodilu = b.vlny.podily.reduce((a, c) => a + c, 0);
  if (Math.abs(soucetPodilu - 1) > 1e-9) chyby.push('podíly vln nedávají 1');
  if (b.vlny.delka * b.vlny.podily.length !== b.casovani.delkaNoci) chyby.push('vlny nevyplní noc');
  for (const sc of b.scenare) {
    for (const d of DRUHY_HROZEB) {
      const velikost = b.hrozby[d].kusuNaIkonu;
      if (pocetSkupin(sc.kusy[d], velikost) !== sc.ikony[d])
        chyby.push(`noc ${sc.noc}: ikony ${d} neodpovídají kusům`);
    }
  }
  const celkemJednotek = DRUHY_JEDNOTEK.reduce((a, d) => a + b.jednotky[d].pocet, 0);
  if (celkemJednotek !== 19) chyby.push('jednotek musí být 19');
  for (const d of DRUHY_JEDNOTEK) {
    const j = b.jednotky[d];
    if (j.vychoziRozmisteni.length !== (d === 'stihacka' ? 0 : j.pocet))
      chyby.push(`výchozí rozmístění ${d}`);
  }
  return chyby;
}

/** Kolik vzletů má letka stíhaček v dané noci. První noc nelétá, hráč se učí bez ní. */
export function vzletyNoci(b: Balance, noc: number): number {
  return b.jednotky.stihacka.vzletyPodleNoci?.[noc - 1] ?? 0;
}
