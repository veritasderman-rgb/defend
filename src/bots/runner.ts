import { command, createGame, step } from '../sim';
import type { Balance, GameState } from '../sim';
import type { TovarnaBota } from './bot';

/** Odehraje celou hru jedním robotem a vrátí konečný stav. */
export function odehrajHru(seed: number, tovarna: TovarnaBota, balance: Balance): GameState {
  const s = createGame(seed, balance);
  const bot = tovarna(seed);
  let zarazka = 0;
  while (s.phase !== 'konec') {
    if (++zarazka > 100) throw new Error(`Hra se zasekla ve fázi ${s.phase}`);
    switch (s.phase) {
      case 'brifink':
        bot.brifink(s);
        command(s, { typ: 'dokoncitBrifink' });
        break;
      case 'rozmisteni':
        bot.rozmisteni(s);
        command(s, { typ: 'zacitNoc' });
        break;
      case 'noc':
        while (s.phase === 'noc') {
          bot.tick(s);
          step(s);
        }
        break;
      case 'rano':
        bot.rano(s);
        command(s, { typ: 'dalsiNoc' });
        break;
      case 'odveta':
        bot.odveta(s);
        // pojistka: kdyby robot neposlal nic, pošle se nejlevnější úder
        if (s.phase === 'odveta') command(s, { typ: 'zaverecnaOdveta', cil: 'sklad' });
        if (s.phase === 'odveta') throw new Error('Odveta se nepodařila');
        break;
    }
  }
  return s;
}
