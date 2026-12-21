// Tažení jednotky z lišty na úsek (myš i dotyk). Klepnutí bez tažení se předá dál jako běžný klik.

import type { DruhJednotky } from '../../sim';
import { duch } from './tabulka';

const PRAH_TAZENI = 10;

export function povolPretahovani(
  zdroj: HTMLElement,
  druh: DruhJednotky,
  naPusteni: (clientX: number, clientY: number) => void,
): void {
  let start: { x: number; y: number; id: number } | null = null;
  let kopie: HTMLElement | null = null;
  let tazeno = false;

  const umistit = (x: number, y: number): void => {
    if (!kopie) return;
    kopie.style.left = `${x}px`;
    kopie.style.top = `${y}px`;
  };
  const uklid = (): void => {
    kopie?.remove();
    kopie = null;
    start = null;
  };

  zdroj.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    start = { x: e.clientX, y: e.clientY, id: e.pointerId };
    tazeno = false;
  });
  zdroj.addEventListener('pointermove', (e) => {
    if (!start || e.pointerId !== start.id) return;
    if (!kopie && Math.hypot(e.clientX - start.x, e.clientY - start.y) > PRAH_TAZENI) {
      tazeno = true;
      zdroj.setPointerCapture(e.pointerId);
      kopie = duch(druh);
    }
    umistit(e.clientX, e.clientY);
  });
  const konec = (e: PointerEvent, zrusit: boolean): void => {
    if (!start || e.pointerId !== start.id) return;
    const bylaKopie = kopie !== null;
    uklid();
    if (bylaKopie && !zrusit) naPusteni(e.clientX, e.clientY);
  };
  zdroj.addEventListener('pointerup', (e) => konec(e, false));
  zdroj.addEventListener('pointercancel', (e) => konec(e, true));
  // po tažení nesmí vzniknout klik, který by jednotku vybral
  zdroj.addEventListener(
    'click',
    (e) => {
      if (tazeno) {
        e.stopImmediatePropagation();
        e.preventDefault();
        tazeno = false;
      }
    },
    true,
  );
}
