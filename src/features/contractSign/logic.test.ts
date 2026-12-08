import { describe, expect, it } from 'vitest';
import { ar } from './i18n/ar';
import { en } from './i18n/en';
import { fr } from './i18n/fr';
import { signT } from './i18n';
import { amount, cautionKey, cleanCode, errorScreen, formatDay, fuelKey, idLabelKey, initialLang, ltrPlate, moroccoMoment, tokenFromHash } from './logic';

const TOKEN = `6b102a0d98c3e2774ef6b214.${'a'.repeat(43)}`;

describe('contract signing page logic', () => {
  it('reads the token from the fragment only, and only a well-formed one', () => {
    expect(tokenFromHash(`#t=${TOKEN}`)).toBe(TOKEN);
    expect(tokenFromHash(`t=${TOKEN}`)).toBe(TOKEN);
    expect(tokenFromHash('#t=abc')).toBe('');
    expect(tokenFromHash('')).toBe('');
    expect(tokenFromHash(`#t=${TOKEN}<script>`)).toBe('');
  });

  it('cleans the code like the server', () => {
    expect(cleanCode(' jb-4567x')).toBe('JB45');
    expect(cleanCode('45 67')).toBe('4567');
  });

  it('formats days, Morocco instants and amounts', () => {
    expect(formatDay('2026-12-05')).toBe('05/12/2026');
    expect(formatDay('nope')).toBe('');
    expect(moroccoMoment('2026-12-05T23:30:00Z')).toEqual({ date: '05/12/2026', time: '23:30' });
    expect(moroccoMoment(null)).toEqual({ date: '', time: '' });
    expect(amount(1250)).toBe('1 250');
    expect(amount(1250.5)).toBe('1 250,50');
  });

  it('maps codes to labels and screens', () => {
    expect(cautionKey('cheque')).toBe('caution.cheque');
    expect(cautionKey('weird')).toBeNull();
    expect(fuelKey('Plein')).toBe('fuel.full');
    expect(fuelKey('3/4')).toBeNull();
    expect(idLabelKey('cin')).toBe('f.idCin');
    expect(idLabelKey('')).toBe('f.id');
    expect(errorScreen('LINK_LOCKED')).toBe('locked');
    expect(errorScreen('WRONG_CODE')).toBeNull();
    // Feature off on the server, or any 404: the invalid-link screen (no « Réessayer »).
    expect(errorScreen('NOT_FOUND')).toBe('invalid');
    expect(errorScreen('', 404)).toBe('invalid');
    expect(errorScreen('LINK_CLOSED')).toBe('closed');
  });

  it('keeps the plate in its written order', () => {
    expect(ltrPlate('24680-ب-1')).toBe('‎24680-ب‎-1');
    expect(ltrPlate('')).toBe('');
  });

  it('starts in Arabic for an Arabic phone, else the site language', () => {
    expect(initialLang('fr', ['ar-MA', 'fr'])).toBe('ar');
    expect(initialLang('en', ['en-GB'])).toBe('en');
    expect(initialLang('fr', [])).toBe('fr');
  });

  it('every language has every key with the same placeholders', () => {
    const vars = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(',');
    for (const key of Object.keys(fr) as (keyof typeof fr)[]) {
      expect(vars(en[key]), key).toBe(vars(fr[key]));
      expect(vars(ar[key]), key).toBe(vars(fr[key]));
      expect(ar[key].trim(), key).not.toBe('');
    }
    expect(signT('ar')('contract.number', { number: '2026-9501' })).toBe('عقد رقم \u20682026-9501\u2069');
    expect(signT('fr')('teaser.dates', { start: '05/12/2026', end: '08/12/2026' })).toBe('Du 05/12/2026 au 08/12/2026');
  });
});
