// Malá značka klávesy u tlačítka. Styl ji ukáže jen tam, kde je myš.

import { el } from './dom';

export function znackaKlavesy(tl: HTMLElement, popis: string, klavesa = popis): HTMLElement {
  tl.setAttribute('aria-keyshortcuts', klavesa);
  return el('kbd', { cls: 'klavesa', text: popis, attrs: { 'aria-hidden': 'true' } });
}
