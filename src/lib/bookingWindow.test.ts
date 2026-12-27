import { describe, expect, it } from 'vitest';
import { beyondWindow, blockedByWindow, parseOpenUntil, resolveOpenUntil, shortDay } from './bookingWindow';

describe('booking window (2026-12-27)', () => {
  it('reads the server day and rejects malformed values', () => {
    expect(parseOpenUntil('2027-02-10')).toBe('2027-02-10');
    for (const v of [undefined, null, 45, '10/02/2027', '2027-02-31', '']) expect(parseOpenUntil(v)).toBeUndefined();
  });
  it('falls back to today + 45 until the server answers', () => {
    expect(resolveOpenUntil(undefined, new Date(2026, 11, 27, 12))).toBe('2027-02-10');
    expect(resolveOpenUntil('2027-03-01', new Date(2026, 11, 27, 12))).toBe('2027-03-01');
  });
  it('is inclusive of the last day', () => {
    expect(beyondWindow('2027-02-10', '2027-02-10')).toBe(false);
    expect(beyondWindow('2027-02-11', '2027-02-10')).toBe(true);
    expect(beyondWindow(undefined, '2027-02-10')).toBe(false);
  });
  it('keeps a later day open only as the return of a start inside the window', () => {
    expect(blockedByWindow('2027-03-01', '2027-02-10', null)).toBe(true);
    expect(blockedByWindow('2027-03-01', '2027-02-10', '2027-02-05')).toBe(false);
    expect(blockedByWindow('2027-02-08', '2027-02-10', null)).toBe(false);
    expect(shortDay('2027-02-10')).toBe('10/02');
  });
});
