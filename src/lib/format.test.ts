import {
  effectiveCurrency,
  formatCharge,
  formatDayLong,
  formatDayShort,
  formatDayTime,
  formatDays,
  formatFixed,
  formatMoney,
  formatPercent,
  formatRange,
  nightsBetween,
} from './format';

describe('formatMoney', () => {
  it('groups thousands with a narrow no-break space and keeps the unit attached', () => {
    expect(formatMoney(1196)).toBe('1 196 MAD');
    expect(formatMoney(299)).toBe('299 MAD');
    expect(formatMoney(1234567)).toBe('1 234 567 MAD');
  });
  it('converts with the indicative rate', () => {
    expect(formatMoney(1000, 'EUR')).toBe('92 €');
    expect(formatMoney(1000, 'USD')).toBe('100 $');
  });
  it('shows MAD when the currency has no usable rate (API-FX-1: never an indicative rate)', () => {
    const mad = '1 196 MAD';
    expect(formatMoney(1196, 'EUR', { MAD: 1, EUR: null, USD: 0.1 })).toBe(mad);
    expect(formatMoney(1196, 'USD', { MAD: 1 })).toBe(mad);
    expect(formatMoney(1196, 'EUR', { MAD: 1, EUR: 0 })).toBe(mad);
    expect(formatMoney(1196, 'EUR', { MAD: 1, EUR: Number.NaN })).toBe(mad);
    expect(formatMoney(1000, 'USD', { MAD: 1, EUR: null, USD: 0.1 })).toBe('100 $');
    expect(formatMoney(1196, 'EUR', { MAD: 1, EUR: null }, 'en')).toBe('1,196 MAD');
  });
  it('rounds to whole units', () => {
    expect(formatMoney(299.5)).toBe('300 MAD');
  });
});

describe('dates', () => {
  it('formats a range in one or two months', () => {
    expect(formatRange('2026-11-13', '2026-11-17')).toBe('13 → 17 nov.');
    expect(formatRange('2026-10-30', '2026-11-02')).toBe('30 oct. → 2 nov.');
    expect(formatRange('2026-11-13', null)).toBe('13 nov. → ?');
  });
  it('pluralises days', () => {
    expect(formatDays(1)).toBe('1 jour');
    expect(formatDays(4)).toBe('4 jours');
  });
  it('counts calendar nights', () => {
    expect(nightsBetween('2026-11-13', '2026-11-17')).toBe(4);
  });
});

describe('English formats (P12)', () => {
  it('formats money with comma thousands (€ and $ first, MAD after)', () => {
    expect(formatMoney(1196, 'MAD', undefined, 'en')).toBe('1,196\u00A0MAD');
    expect(formatMoney(1000, 'EUR', undefined, 'en')).toBe('€92');
    expect(formatMoney(1000, 'USD', undefined, 'en')).toBe('$100');
    expect(formatMoney(1234567, 'MAD', undefined, 'en')).toBe('1,234,567\u00A0MAD');
  });
  it('formats charged amounts with a decimal point', () => {
    expect(formatCharge(1076.35, 'mad', 'en')).toBe('1,076.35\u00A0MAD');
    expect(formatCharge(102.4, 'EUR', 'en')).toBe('€102.40');
    expect(formatCharge(1196, 'MAD', 'fr')).toBe('1\u202F196\u00A0MAD');
  });
  it('formats dates the British way', () => {
    expect(formatDayShort('2026-11-13', 'en')).toBe('Fri 13 Nov');
    expect(formatDayLong('2026-11-13', 'en')).toBe('Friday 13 November');
    expect(formatRange('2026-11-13', '2026-11-17', 'en')).toBe('13 → 17 Nov');
    expect(formatRange('2026-10-30', '2026-11-02', 'en')).toBe('30 Oct → 2 Nov');
    expect(formatDayTime('2026-11-13', '10:00', 'en')).toBe('Fri 13 Nov at 10:00');
    expect(formatDayTime('2026-11-13', '10:00', 'fr')).toBe('ven. 13 nov. à 10:00');
  });
  it('pluralises days in each language (French 0 is singular)', () => {
    expect([0, 1, 4].map((n) => formatDays(n, 'en'))).toEqual(['0 days', '1 day', '4 days']);
    expect([0, 1, 4].map((n) => formatDays(n, 'fr'))).toEqual(['0 jour', '1 jour', '4 jours']);
  });
  it('formats decimals and percentages', () => {
    expect(formatFixed(4, 1, 'fr')).toBe('4,0');
    expect(formatFixed(4, 1, 'en')).toBe('4.0');
    expect(formatPercent(10, 'fr')).toBe('10\u00A0%');
    expect(formatPercent(12.5, 'en')).toBe('12.5%');
  });
});

describe('effectiveCurrency (API-FX-1, legacy resolveEffectiveCurrency)', () => {
  const live = { MAD: 1, EUR: 0.092, USD: 0.1 };
  it('MAD stays MAD', () => {
    expect(effectiveCurrency('MAD', null)).toBe('MAD');
    expect(effectiveCurrency('MAD', live, true)).toBe('MAD');
  });
  it('keeps the choice when its rate is live', () => {
    expect(effectiveCurrency('EUR', live)).toBe('EUR');
    expect(effectiveCurrency('USD', live)).toBe('USD');
  });
  it('keeps the choice while the rates load', () => {
    expect(effectiveCurrency('EUR', undefined, true)).toBe('EUR');
  });
  it('falls back to MAD once loaded when the rate is missing, null or invalid, or the call failed', () => {
    expect(effectiveCurrency('EUR', { MAD: 1, EUR: null, USD: 0.1 })).toBe('MAD');
    expect(effectiveCurrency('USD', { MAD: 1, EUR: 0.092 })).toBe('MAD');
    expect(effectiveCurrency('EUR', { MAD: 1, EUR: -1 })).toBe('MAD');
    expect(effectiveCurrency('EUR', undefined, false)).toBe('MAD');
    expect(effectiveCurrency('USD', { MAD: 1, EUR: null, USD: 0.1 })).toBe('USD');
  });
});
