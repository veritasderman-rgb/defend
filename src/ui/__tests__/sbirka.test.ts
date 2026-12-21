import { describe, expect, it } from 'vitest';
import konfigurace from '../../../config/sbirka.json';
import { sestavOdkaz, type KonfiguraceSbirky } from '../sbirka';

/**
 * Povolené domény sbírky. Při získání souhlasu partnera sem přidej jeho přesný host
 * (například 'www.priklad.org') a ve stejném commitu v config/sbirka.json zapni enabled.
 * Prázdný seznam znamená, že žádná položka nesmí být zapnutá.
 */
const POVOLENE_HOSTY: string[] = [];

const cfg = konfigurace as unknown as KonfiguraceSbirky;

describe('config/sbirka.json', () => {
  it('každá zapnutá položka má https URL na povolenou doménu a jméno', () => {
    for (const [jazyk, p] of Object.entries(cfg.jazyky)) {
      if (!p || p.enabled !== true) continue;
      expect(p.url.startsWith('https://'), `${jazyk}: https`).toBe(true);
      const u = new URL(p.url);
      expect(POVOLENE_HOSTY, `${jazyk}: host ${u.host} není v seznamu`).toContain(u.host);
      expect(u.username + u.password, `${jazyk}: přihlašovací údaje v URL`).toBe('');
      expect(p.nazev.trim(), `${jazyk}: jméno partnera`).not.toBe('');
    }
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
    for (const j of ['default', 'cs', 'uk', 'en', 'fr', 'de', 'it']) expect(cfg.jazyky[j]).toBeDefined();
  });
});

describe('sestavOdkaz', () => {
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
    expect(sestavOdkaz(zaklad, 'uk', 'zaver')).toEqual({ aktivni: false, nazev: '', odkaz: '' });
  });

  it('jazyk bez položky použije default', () => {
    const s = sestavOdkaz(zaklad, 'en', 'brifink');
    expect(s.aktivni).toBe(true);
    expect(s.nazev).toBe('Výchozí');
    expect(new URL(s.odkaz).searchParams.get('utm_medium')).toBe('brifink');
  });

  it('značení se přidá k existujícím parametrům a rozliší místo', () => {
    const u = new URL(sestavOdkaz(zaklad, 'de', 'zaver').odkaz);
    expect(u.searchParams.get('a')).toBe('1');
    expect(u.searchParams.get('utm_medium')).toBe('zaver');
  });

  it('jiné schéma než https se odmítne', () => {
    expect(sestavOdkaz(zaklad, 'fr', 'zaver').aktivni).toBe(false);
    expect(sestavOdkaz(zaklad, 'it', 'zaver').aktivni).toBe(false);
  });
});
