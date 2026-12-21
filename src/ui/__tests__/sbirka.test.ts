import { describe, expect, it } from 'vitest';
import konfigurace from '../../../config/sbirka.json';
import { POVOLENE_HOSTY, overAdresuSbirky, sestavOdkaz, type KonfiguraceSbirky } from '../sbirka';

// Seznam povolených hostů je v src/ui/sbirka.ts (POVOLENE_HOSTY) a platí i za běhu a při sestavení.

const cfg = konfigurace as unknown as KonfiguraceSbirky;

describe('config/sbirka.json', () => {
  it('každá zapnutá položka má https URL na povolenou doménu a jméno', () => {
    for (const [jazyk, p] of Object.entries(cfg.jazyky)) {
      if (!p || p.enabled !== true) continue;
      expect(p.url.startsWith('https://'), `${jazyk}: https`).toBe(true);
      const u = new URL(p.url);
      expect(POVOLENE_HOSTY, `${jazyk}: host ${u.host} není v seznamu`).toContain(u.host);
      expect(u.username + u.password, `${jazyk}: přihlašovací údaje v URL`).toBe('');
      expect(overAdresuSbirky(p.url), `${jazyk}: adresa neprojde ověřením za běhu`).not.toBeNull();
      expect(p.nazev.trim(), `${jazyk}: jméno partnera`).not.toBe('');
    }
  });

  it('seznam povolených hostů je zmrazený a obsahuje jen holé hosty', () => {
    expect(Object.isFrozen(POVOLENE_HOSTY)).toBe(true);
    for (const h of POVOLENE_HOSTY) expect(h).toMatch(/^[a-z0-9.-]+$/);
  });

  it('vypnutá položka nemá vyplněné jméno partnera ani adresu', () => {
    for (const [jazyk, p] of Object.entries(cfg.jazyky)) {
      if (p && p.enabled !== true) {
        expect(p.nazev, jazyk).toBe('');
        expect(p.url, jazyk).toBe('');
      }
    }
  });

  it('existuje výchozí položka a položka pro každý jazyk hry', () => {
    for (const j of ['default', 'cs', 'uk', 'en', 'fr', 'de', 'it'])
      expect(cfg.jazyky[j]).toBeDefined();
  });
});

describe('sestavOdkaz', () => {
  const POVOLENE = ['example.org'];
  const sestav = (c: KonfiguraceSbirky, j: string, m: 'brifink' | 'zaver') =>
    sestavOdkaz(c, j, m, POVOLENE);
  const zaklad: KonfiguraceSbirky = {
    znaceniBrifink: 'utm_source=hra&utm_medium=brifink',
    znaceniZaver: 'utm_source=hra&utm_medium=zaver',
    jazyky: {
      default: { enabled: true, nazev: 'Výchozí', url: 'https://example.org/dar' },
      uk: { enabled: false, nazev: '', url: '' },
      de: { enabled: true, nazev: 'DE', url: 'https://example.org/spenden?a=1' },
      fr: { enabled: true, nazev: 'FR', url: 'http://example.org/' },
      it: { enabled: true, nazev: 'IT', url: 'javascript:alert(1)' },
    },
  };

  it('vypnutá sbírka nic nevrací', () => {
    expect(sestav(zaklad, 'uk', 'zaver')).toEqual({
      aktivni: false,
      nazev: '',
      odkaz: '',
      host: '',
    });
  });

  it('jazyk bez položky použije default', () => {
    const s = sestav(zaklad, 'en', 'brifink');
    expect(s.aktivni).toBe(true);
    expect(s.nazev).toBe('Výchozí');
    expect(new URL(s.odkaz).searchParams.get('utm_medium')).toBe('brifink');
  });

  it('značení se přidá k existujícím parametrům a rozliší místo', () => {
    const u = new URL(sestav(zaklad, 'de', 'zaver').odkaz);
    expect(u.searchParams.get('a')).toBe('1');
    expect(u.searchParams.get('utm_medium')).toBe('zaver');
  });

  it('jiné schéma než https se odmítne', () => {
    expect(sestav(zaklad, 'fr', 'zaver').aktivni).toBe(false);
    expect(sestav(zaklad, 'it', 'zaver').aktivni).toBe(false);
  });

  it('bez povoleného hostu se nezobrazí nic, ani když je položka zapnutá', () => {
    expect(sestavOdkaz(zaklad, 'de', 'zaver', []).aktivni).toBe(false);
  });

  it.each([
    ['cizí doména', 'https://evil.example/dar'],
    ['podobná doména', 'https://example.org.evil.example/dar'],
    ['subdoména mimo seznam', 'https://pay.example.org/dar'],
    ['přihlašovací údaje', 'https://example.org@evil.example/dar'],
    ['jméno a heslo', 'https://a:b@example.org/dar'],
    ['port', 'https://example.org:8443/dar'],
    ['tečka na konci', 'https://example.org./dar'],
    ['data:', 'data:text/html,<script>alert(1)</script>'],
    ['protokolově relativní', '//evil.example/dar'],
    ['nečíslo', 42],
  ])('podvržená adresa se odmítne: %s', (_n, url) => {
    const c: KonfiguraceSbirky = {
      ...zaklad,
      jazyky: { default: { enabled: true, nazev: 'X', url: url as string } },
    };
    expect(sestav(c, 'cs', 'zaver')).toEqual({
      aktivni: false,
      nazev: '',
      odkaz: '',
      host: '',
    });
  });

  it('jazyk jako vlastnost prototypu nepoužije zděděnou položku', () => {
    const c: KonfiguraceSbirky = { ...zaklad, jazyky: { ...zaklad.jazyky } };
    // constructor, __proto__ a podobné se neberou z prototypu, použije se default
    expect(sestav(c, 'constructor', 'zaver').nazev).toBe('Výchozí');
    expect(sestav(c, '__proto__', 'zaver').nazev).toBe('Výchozí');
  });

  it('značení z konfigurace nezmění host ani schéma', () => {
    const c: KonfiguraceSbirky = { ...zaklad, znaceniZaver: 'x=1&@evil.example=2#frag' };
    const u = new URL(sestav(c, 'en', 'zaver').odkaz);
    expect(u.protocol).toBe('https:');
    expect(u.hostname).toBe('example.org');
  });
});
