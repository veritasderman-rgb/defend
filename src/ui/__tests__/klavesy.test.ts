import { describe, expect, it } from 'vitest';
import { akceKlavesy, type KontextStisku, type Stisk } from '../klavesy';

const stisk = (code: string, key = '', navic: Partial<Stisk> = {}): Stisk => ({
  code,
  key,
  ctrlKey: false,
  altKey: false,
  metaKey: false,
  repeat: false,
  ...navic,
});
const volno: KontextStisku = { dialog: false, fokus: 'jinde' };

describe('klávesy v noci', () => {
  it('číslice 1 až 6 vybírají města, i z numerické klávesnice', () => {
    expect(akceKlavesy(stisk('Digit1', '1'), volno)).toEqual({ typ: 'mesto', koridor: 0 });
    expect(akceKlavesy(stisk('Numpad6', '6'), volno)).toEqual({ typ: 'mesto', koridor: 5 });
    expect(akceKlavesy(stisk('Digit1', '&'), volno)).toEqual({ typ: 'mesto', koridor: 0 });
    expect(akceKlavesy(stisk('Digit7', '7'), volno)).toBeNull();
    expect(akceKlavesy(stisk('Digit0', '0'), volno)).toBeNull();
  });

  it('mapuje mezerník a písmena', () => {
    expect(akceKlavesy(stisk('Space', ' '), volno)).toEqual({ typ: 'pauza' });
    const pary = [
      ['k', 'kulomet'],
      ['S', 'stihacky'],
      ['r', 'rychlost'],
      ['a', 'auto'],
      ['p', 'patriot'],
    ] as const;
    for (const [znak, typ] of pary)
      expect(akceKlavesy(stisk(`Key${znak.toUpperCase()}`, znak), volno)).toEqual({ typ });
  });

  it('respektuje rozložení klávesnice', () => {
    // francouzská: písmeno A leží na místě Q
    expect(akceKlavesy(stisk('KeyQ', 'a'), volno)).toEqual({ typ: 'auto' });
    expect(akceKlavesy(stisk('KeyA', 'q'), volno)).toBeNull();
    // ukrajinská: píše azbukou, rozhoduje poloha
    expect(akceKlavesy(stisk('KeyK', 'л'), volno)).toEqual({ typ: 'kulomet' });
  });

  it('s Ctrl, Alt, Meta a při opakování nic nedělá', () => {
    for (const m of ['ctrlKey', 'altKey', 'metaKey', 'repeat'] as const)
      expect(akceKlavesy(stisk('KeyR', 'r', { [m]: true }), volno)).toBeNull();
  });

  it('mlčí u dialogu a ve formulářovém poli', () => {
    expect(akceKlavesy(stisk('KeyS', 's'), { dialog: true, fokus: 'jinde' })).toBeNull();
    expect(akceKlavesy(stisk('Digit2', '2'), { dialog: false, fokus: 'pole' })).toBeNull();
  });

  it('mezerník na tlačítku nechá tlačítku, písmena fungují', () => {
    const naTlacitku: KontextStisku = { dialog: false, fokus: 'tlacitko' };
    expect(akceKlavesy(stisk('Space', ' '), naTlacitku)).toBeNull();
    expect(akceKlavesy(stisk('KeyS', 's'), naTlacitku)).toEqual({ typ: 'stihacky' });
  });
});
