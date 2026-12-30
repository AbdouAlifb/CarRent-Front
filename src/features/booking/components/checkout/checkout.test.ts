import { afterEach, describe, expect, it } from 'vitest';
import { setLocale } from '@/i18n';
import { LICENCE_AGE } from '@/services/http/mappers/bookings';
import type { User } from '@/services/domain';
import { checkoutSchema, driverDefaults, toDriver, type CheckoutValues } from './checkoutForm';
import { couponSummary, couponToSend, isReferral, normalizeCoupon, notAppliedMessage } from './coupon';
import { COUNTRIES, countryOfPhone, DIAL_CODES, phoneError, splitPhone, toInternationalPhone } from './phone';

const user: User = {
  id: 'u1',
  name: 'Ali Abdou',
  email: 'ali@example.com',
  phone: '+212 6 12 34 56 78',
  memberSince: '2025-01-01',
};
const values = (over: Partial<CheckoutValues> = {}): CheckoutValues => ({
  ...driverDefaults(user),
  terms: true,
  ...over,
});

describe('phone and country (CK-01b, CK-01d, Decision 34)', () => {
  it('Maroc is the default country, first in the list', () => {
    expect(COUNTRIES[0]).toEqual({ name: 'Maroc', dial: '+212' });
    expect(driverDefaults(null).country).toBe('Maroc');
    expect(DIAL_CODES.find((d) => d.value === '+1')?.label).toBe('+1 Canada / États-Unis');
  });

  it('builds the international number posted as phoneNumber', () => {
    expect(toInternationalPhone('+212', '06 12 34 56 78')).toBe('+212612345678');
    expect(toInternationalPhone('+212', '612345678')).toBe('+212612345678');
    expect(toInternationalPhone('+33', '06.12.34.56.78')).toBe('+33612345678');
    expect(toInternationalPhone('+39', '06 1234 5678')).toBe('+390612345678');
    expect(toInternationalPhone('+212', '+44 7700 900123')).toBe('+447700900123');
    expect(toInternationalPhone('', '0044 7700 900123')).toBe('+447700900123');
  });

  it('checks the Moroccan format for +212 only', () => {
    expect(phoneError('+212', '6 12 34 56 78')).toBeNull();
    expect(phoneError('+212', '0612345678')).toBeNull();
    expect(phoneError('+212', '412345678')).toMatch(/marocain/);
    expect(phoneError('+33', '6 12 34 56 78')).toBeNull();
    expect(phoneError('+33', '123')).toMatch(/6 à 14 chiffres/);
    expect(phoneError('+33', '')).toMatch(/Indiquez/);
    expect(phoneError('', '7700900123')).toMatch(/indicatif/);
    expect(phoneError('', '+447700900123')).toBeNull();
    expect(phoneError('+212', '+44 77')).toMatch(/international/);
  });

  it('reads the dial code and country of a stored number', () => {
    expect(splitPhone('+212 6 12 34 56 78')).toEqual({ dial: '+212', local: '612345678' });
    expect(splitPhone('+351912345678')).toEqual({ dial: '+351', local: '912345678' });
    expect(splitPhone('0612345678')).toEqual({ dial: '+212', local: '0612345678' });
    expect(countryOfPhone('+33612345678')).toBe('France');
    expect(countryOfPhone('0612345678')).toBe('Maroc');
  });

  it('a signed-in driver: defaults and the posted driver', () => {
    expect(driverDefaults(user)).toMatchObject({
      firstName: 'Ali',
      lastName: 'Abdou',
      country: 'Maroc',
      phone: '612345678',
    });
    expect(driverDefaults({ ...user, phone: '+33612345678' })).toMatchObject({ country: 'France', phone: '612345678' });
    // A dial code the list does not know keeps its own «+…» number.
    expect(driverDefaults({ ...user, phone: '+79161234567' })).toMatchObject({
      country: 'Maroc',
      phone: '+79161234567',
    });
    expect(toDriver(values({ country: 'Belgique', phone: '0470 12 34 56' }))).toEqual({
      firstName: 'Ali',
      lastName: 'Abdou',
      email: 'ali@example.com',
      phone: '+32470123456',
      licenceYears: '5',
      country: 'Belgique',
    });
  });

  it('the form schema validates the phone with the country, the licence and the terms', () => {
    const schema = checkoutSchema(false);
    expect(schema.safeParse(values()).success).toBe(true);
    const bad = schema.safeParse(values({ phone: '123', licenceYears: 'lt2', terms: false }));
    expect(bad.success).toBe(false);
    const paths = bad.error?.issues.map((i) => i.path.join('.'));
    expect(paths).toEqual(expect.arrayContaining(['phone', 'licenceYears', 'terms']));
    expect(checkoutSchema(true).safeParse(values({ address: 'court' })).success).toBe(false);
  });
});

describe('licence seniority → server enum (Decision 33)', () => {
  it('maps the four options to the legacy values', () => {
    expect(LICENCE_AGE).toEqual({
      lt2: 'less_than_2_years',
      '2': '2_to_4_years',
      '5': '5_years_plus',
      '10': '5_years_plus',
    });
  });
});

describe('coupon (PR-10, F1)', () => {
  const applied = { code: 'BIENVENUE10', label: 'Bienvenue', pct: 10 };
  it('normalises and summarises the server answer', () => {
    expect(normalizeCoupon('  bienvenue 10 ')).toBe('BIENVENUE10');
    expect(couponSummary(applied)).toBe('Bienvenue · −10 %');
    expect(couponSummary({ code: 'X', label: '', pct: 7.5 })).toBe('−7,5 %');
  });
  it('a referral code reads as a fixed amount (« 50 MAD offerts »)', () => {
    const r = { code: 'CDN-K7M4PQ', label: 'Coupon Cardnd', pct: 0, kind: 'referral' as const, amountMad: 50 };
    expect(isReferral(r)).toBe(true);
    expect(isReferral(applied)).toBe(false);
    expect(couponSummary(r)).toBe('Coupon Cardnd · −50 MAD');
    expect(couponSummary(r, 'fr', (m) => `${m} DH`)).toBe('Coupon Cardnd · −50 DH');
    expect(couponToSend('cdn-k7m4pq', r)).toEqual({ code: 'CDN-K7M4PQ' });
  });
  it('sends only a code the server validated, never a typed one', () => {
    expect(couponToSend('', null)).toEqual({});
    expect(couponToSend(' bienvenue10', applied)).toEqual({ code: 'BIENVENUE10' });
    expect(couponToSend('AUTRE', applied)).toEqual({ error: notAppliedMessage() });
    expect(couponToSend('BIENVENUE10', null)).toEqual({ error: notAppliedMessage() });
    expect(notAppliedMessage()).toBe('Appuyez sur « Appliquer » pour valider ce code, ou videz le champ.');
  });
});

describe('checkout in English (P12)', () => {
  afterEach(() => setLocale('fr'));
  it('formats the coupon and the validation messages in the current language', () => {
    setLocale('en');
    expect(couponSummary({ code: 'BIENVENUE10', label: 'Bienvenue', pct: 10 })).toBe('Bienvenue · −10%');
    expect(couponSummary({ code: 'X', label: '', pct: 7.5 })).toBe('−7.5%');
    expect(couponToSend('AUTRE', null)).toEqual({ error: 'Press “Apply” to validate this code, or clear the field.' });
    expect(phoneError('+212', '412345678')).toMatch(/Moroccan number/);
    const bad = checkoutSchema(false).safeParse(values({ licenceYears: 'lt2', terms: false }));
    const messages = bad.error?.issues.map((i) => i.message);
    expect(messages).toEqual(
      expect.arrayContaining([
        'Your licence must be at least 2 years old to book.',
        'Accept the terms and conditions to continue.',
      ]),
    );
  });
});
