// Pomocné funkce pro DOM. Text se do stránky dává jen přes textContent, nikdy jako HTML.

export interface MoznostiEl {
  cls?: string | string[];
  text?: string;
  attrs?: Record<string, string>;
  on?: Record<string, (e: Event) => void>;
}

export type Dite = Node | string | null | undefined | false;

export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  moznosti: MoznostiEl = {},
  ...deti: Dite[]
): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (moznosti.cls) {
    const tridy = Array.isArray(moznosti.cls) ? moznosti.cls : moznosti.cls.split(' ');
    for (const c of tridy) if (c) e.classList.add(c);
  }
  if (moznosti.text !== undefined) e.textContent = moznosti.text;
  if (moznosti.attrs) for (const [k, v] of Object.entries(moznosti.attrs)) e.setAttribute(k, v);
  if (moznosti.on) for (const [k, f] of Object.entries(moznosti.on)) e.addEventListener(k, f);
  pridej(e, deti);
  return e;
}

export function pridej(rodic: Node, deti: Dite[]): void {
  for (const d of deti) {
    if (d === null || d === undefined || d === false) continue;
    rodic.appendChild(typeof d === 'string' ? document.createTextNode(d) : d);
  }
}

export function vyprazdni(e: Node): void {
  while (e.firstChild) e.removeChild(e.firstChild);
}

export function tlacitko(
  text: string,
  naKlik: () => void,
  cls: string | string[] = '',
  attrs: Record<string, string> = {},
): HTMLButtonElement {
  return el('button', {
    cls: ['tl', ...(Array.isArray(cls) ? cls : cls.split(' '))],
    text,
    attrs: { type: 'button', ...attrs },
    on: { click: () => naKlik() },
  });
}

const NS = 'http://www.w3.org/2000/svg';

export function svg<K extends keyof SVGElementTagNameMap>(
  tag: K,
  attrs: Record<string, string> = {},
  ...deti: (SVGElement | null)[]
): SVGElementTagNameMap[K] {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  for (const d of deti) if (d) e.appendChild(d);
  return e;
}
