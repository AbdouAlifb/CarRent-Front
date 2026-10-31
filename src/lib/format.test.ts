import { formatDays, formatMoney, formatRange, nightsBetween } from './format';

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
