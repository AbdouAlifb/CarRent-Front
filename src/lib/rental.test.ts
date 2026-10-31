import { addMinutes, billableDays, isLateReturn, stepTime, TIME_SLOTS } from './rental';

describe('billableDays (display only, mirrors the server 2 h rule)', () => {
  it('counts nights when the return is not later than pickup + 2 h', () => {
    expect(billableDays('2026-11-13', '2026-11-17', '10:00', '10:00')).toBe(4);
    expect(billableDays('2026-11-13', '2026-11-17', '10:00', '11:59')).toBe(4);
  });
  it('adds a day from pickup + 2 h', () => {
    expect(billableDays('2026-11-13', '2026-11-17', '10:00', '12:00')).toBe(5);
    expect(isLateReturn('10:00', '12:00')).toBe(true);
    expect(isLateReturn('10:00', '11:30')).toBe(false);
  });
  it('never returns less than one day', () => {
    expect(billableDays('2026-11-13', '2026-11-13', '10:00', '10:00')).toBe(1);
  });
});

describe('time slots', () => {
  it('runs from 07:00 to 21:00 in 30-minute steps', () => {
    expect(TIME_SLOTS[0]).toBe('07:00');
    expect(TIME_SLOTS.at(-1)).toBe('21:00');
    expect(TIME_SLOTS).toContain('10:30');
  });
  it('steps and clamps', () => {
    expect(stepTime('10:00', 1)).toBe('10:30');
    expect(stepTime('07:00', -1)).toBe('07:00');
    expect(stepTime('21:00', 1)).toBe('21:00');
  });
  it('adds minutes for the grace note', () => {
    expect(addMinutes('10:00', 120)).toBe('12:00');
  });
});
