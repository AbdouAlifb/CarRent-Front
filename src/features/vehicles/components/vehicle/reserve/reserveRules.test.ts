import { afterEach, describe, expect, it } from 'vitest';
import { setLocale } from '@/i18n';
import {
  earliestSlotToday,
  firstOpenSlot,
  isPastSlot,
  minStayDays,
  minStayMessage,
  moveToTomorrow,
  pickupSlots,
} from './reserveRules';

const at = (hhmm: string, day = '2026-11-01') => new Date(`${day}T${hhmm}:00`);

describe('today’s pickup slots (AV-08)', () => {
  it('starts at the clock rounded up to the half hour', () => {
    expect(earliestSlotToday(at('10:00'))).toBe('10:00');
    expect(earliestSlotToday(at('10:01'))).toBe('10:30');
    expect(earliestSlotToday(at('10:31'))).toBe('11:00');
    expect(earliestSlotToday(at('23:31'))).toBe('24:00');
  });

  it('disables past slots today only', () => {
    const today = pickupSlots('2026-11-01', at('14:10'));
    expect(today.find((s) => s.value === '14:00')?.disabled).toBe(true);
    expect(today.find((s) => s.value === '14:30')?.disabled).toBe(false);
    expect(pickupSlots('2026-11-02', at('14:10')).every((s) => !s.disabled)).toBe(true);
    expect(firstOpenSlot('2026-11-01', at('14:10'))).toBe('14:30');
    expect(isPastSlot('2026-11-01', '10:00', at('14:10'))).toBe(true);
    expect(isPastSlot('2026-11-02', '10:00', at('14:10'))).toBe(false);
  });

  it('no slot left in the evening: the stay moves to tomorrow, same length', () => {
    expect(firstOpenSlot('2026-11-01', at('21:05'))).toBeNull();
    expect(firstOpenSlot('2026-11-01', at('21:00'))).toBe('21:00');
    expect(moveToTomorrow('2026-11-01', '2026-11-05', at('21:30'))).toEqual({ start: '2026-11-02', end: '2026-11-06' });
    expect(moveToTomorrow('2026-11-01', '2026-11-01', at('21:30'))).toEqual({ start: '2026-11-02', end: '2026-11-03' });
  });
});

describe('minimum stay (AV-03, D1g)', () => {
  it('is the larger of the platform and vehicle minimums, sanitised', () => {
    expect(minStayDays(1, 3)).toBe(3);
    expect(minStayDays(5, 2)).toBe(5);
    expect(minStayDays(undefined, undefined)).toBe(1);
    expect(minStayDays(0, 2.7)).toBe(2);
    expect(minStayDays(Number.NaN, -4)).toBe(1);
  });
  it('blocks a shorter stay with «Minimum N jours»', () => {
    expect(minStayMessage(2, 3)).toBe('Minimum 3 jours pour ce véhicule : allongez la location.');
    expect(minStayMessage(3, 3)).toBeNull();
  });
  afterEach(() => setLocale('fr'));
  it('reads the message in the current language (P12)', () => {
    setLocale('en');
    expect(minStayMessage(2, 3)).toBe('Minimum 3 days for this vehicle: extend the rental.');
  });
});
