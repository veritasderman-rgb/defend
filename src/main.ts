import './ui/styl.css';
import { nastavJazyk, urciJazyk } from './i18n';
import { zapniMereni } from './ui/mereni';
import { Ridic } from './ui/ridic';

async function start(): Promise<void> {
  const koren = document.getElementById('app');
  if (!koren) return;
  zapniMereni();
  await nastavJazyk(urciJazyk());
  new Ridic(koren).spust();
}

void start();
