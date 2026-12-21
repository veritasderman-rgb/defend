import type { Profil } from './profil';
import { vytvorBota } from './profil';
import type { TovarnaBota } from './bot';

/** Pasivní: výchozí rozmístění, nákup levné munice, žádné rozkazy, žádné údery ani pomoc. */
export const PASIVNI: Profil = {
  nazev: 'pasivní',
  rozmisteni: 'vychozi',
  pomoc: [null, null, null, null],
  udery: [null, null, null, null],
  nakup: 'pasivni',
  nasobekPodilu: 1,
  rezervaNaUder: 0,
  reakce: 0,
  jitter: 0,
  vynechani: 1,
  zakazujeNavnady: false,
  pouzivaSvetlomet: false,
  pouzivaPatriot: false,
  pouzivaStihacky: false,
  pohybujeMobilni: false,
  usek: 2,
};

/** Průměrný: čte brífink, reaguje po 2 až 4 s a v pětině případů nereaguje vůbec. */
export const PRUMERNY: Profil = {
  nazev: 'průměrný',
  rozmisteni: 'brifink',
  pomoc: ['stredni', 'patriot', 'stredni', 'patriot'],
  udery: ['sklad', null, null, null],
  nakup: 'rovnomerny',
  nasobekPodilu: 1,
  rezervaNaUder: 0,
  reakce: 20,
  jitter: 20,
  vynechani: 0.2,
  zakazujeNavnady: true,
  pouzivaSvetlomet: true,
  pouzivaPatriot: true,
  pouzivaStihacky: true,
  pohybujeMobilni: true,
  usek: 2,
};

/** Optimální: plánuje podle scénáře, reaguje do 0,3 s, nic nevynechá, šetří Patriot na balistiku. */
export const OPTIMALNI: Profil = {
  nazev: 'optimální',
  rozmisteni: 'brifink',
  pomoc: ['stredni', 'stredni', 'patriot', 'patriot'],
  udery: ['sklad', 'sklad', 'letiste', null],
  nakup: 'planovany',
  nasobekPodilu: 2,
  rezervaNaUder: 550_000,
  reakce: 2,
  jitter: 1,
  vynechani: 0,
  zakazujeNavnady: true,
  pouzivaSvetlomet: true,
  pouzivaPatriot: true,
  pouzivaStihacky: true,
  pohybujeMobilni: true,
  usek: 2,
};

export const ROBOTI: { nazev: string; tovarna: TovarnaBota }[] = [PASIVNI, PRUMERNY, OPTIMALNI].map(
  (p) => ({ nazev: p.nazev, tovarna: (seed: number) => vytvorBota(p, seed) }),
);
