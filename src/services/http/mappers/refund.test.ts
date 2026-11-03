/**
 * PAY-12 / H16: the refund preview is the legacy `refundPolicyPreview` + `vehiclePickupDateTime`
 * (`paymentFlow.ts:165-205`), itself the server's `evaluateVehicle` (`back/services/cancellationPolicyService.js:57-92`):
 *   lead ≤ 2 days → full; 2 < lead ≤ 4 → full until −48 h, then minus the fee; lead > 4 → full, minus fee from −48 h, 50 % under 24 h.
 * The lead is pickup − now in milliseconds, the pickup the start date at the pickup time read as UTC (H16).
 */
import { afterEach, describe, expect, it } from 'vitest';
import { getT, ns, setLocale } from '@/i18n';
import { formatDayTime } from '@/lib/format';
import { refundTiers } from './refund';

const DAY = 86_400_000;
/** Pickup 20 Nov 2026 at 10:00, read as 10:00 UTC like the server. */
const START = '2026-11-20';
const PICKUP = Date.UTC(2026, 10, 20, 10, 0);
const at = (leadMs: number) => new Date(PICKUP - leadMs);
const kinds = (start: string, time: string, now: Date) => refundTiers(start, time, now).map((t) => t.tone);

afterEach(() => setLocale('fr'));

describe('refund preview boundaries (PAY-12)', () => {
  it('2 days exactly is still «booked within 2 days»: full refund until the pickup', () => {
    const t = getT(ns.labels);
    expect(refundTiers(START, '10:00', at(2 * DAY))).toEqual([
      { when: t('refund.untilStart'), outcome: t('refund.full'), tone: 'lime' },
    ]);
  });
  it('2 days + 1 ms: full until 48 h before, then minus the service fee', () => {
    const t = getT(ns.labels);
    expect(refundTiers(START, '10:00', at(2 * DAY + 1))).toEqual([
      { when: t('refund.until', { when: formatDayTime(new Date(2026, 10, 18), '10:00') }), outcome: t('refund.full'), tone: 'lime' },
      { when: t('refund.after'), outcome: t('refund.minusFee'), tone: 'warn' },
    ]);
  });
  it('4 days exactly keeps the two tiers', () => {
    expect(kinds(START, '10:00', at(4 * DAY))).toEqual(['lime', 'warn']);
  });
  it('4 days + 1 ms: full until 48 h, minus the fee until 24 h, then 50 %', () => {
    const t = getT(ns.labels);
    expect(refundTiers(START, '10:00', at(4 * DAY + 1))).toEqual([
      { when: t('refund.until', { when: formatDayTime(new Date(2026, 10, 18), '10:00') }), outcome: t('refund.full'), tone: 'lime' },
      { when: t('refund.until', { when: formatDayTime(new Date(2026, 10, 19), '10:00') }), outcome: t('refund.minusFee'), tone: 'mint' },
      { when: t('refund.lastDay'), outcome: t('refund.half'), tone: 'warn' },
    ]);
  });
  it('a pickup already passed (lead ≤ 0) and a far one', () => {
    expect(kinds(START, '10:00', at(0))).toEqual(['lime']);
    expect(kinds(START, '10:00', at(-DAY))).toEqual(['lime']);
    expect(kinds(START, '10:00', at(1))).toEqual(['lime']);
    expect(kinds(START, '10:00', at(60 * DAY))).toEqual(['lime', 'mint', 'warn']);
  });
  it('reads the pickup time as a UTC wall time (H16), to the minute', () => {
    // 10:30 pickup: 2 days before 10:30 UTC is the boundary, not 10:00 or a local-time reading.
    const p = Date.UTC(2026, 10, 20, 10, 30);
    expect(kinds(START, '10:30', new Date(p - 2 * DAY))).toEqual(['lime']);
    expect(kinds(START, '10:30', new Date(p - 2 * DAY - 1))).toEqual(['lime', 'warn']);
    // Across a month end: 2 Dec 08:00 − 4 days = 28 Nov 08:00.
    const dec = Date.UTC(2026, 11, 2, 8, 0);
    expect(kinds('2026-12-02', '08:00', new Date(dec - 4 * DAY))).toEqual(['lime', 'warn']);
    expect(kinds('2026-12-02', '08:00', new Date(dec - 4 * DAY - 1))).toEqual(['lime', 'mint', 'warn']);
  });
  it('a missing pickup time is 12:00 and an unreadable part 0, as the server reads them', () => {
    const noon = Date.UTC(2026, 10, 20, 12, 0);
    expect(kinds(START, '', new Date(noon - 2 * DAY))).toEqual(['lime']);
    expect(kinds(START, '', new Date(noon - 2 * DAY - 1))).toEqual(['lime', 'warn']);
    const t = getT(ns.labels);
    expect(refundTiers(START, '', new Date(noon - 3 * DAY))[0]?.when).toBe(
      t('refund.until', { when: formatDayTime(new Date(2026, 10, 18), '12:00') }),
    );
    const ten = Date.UTC(2026, 10, 20, 10, 0);
    expect(kinds(START, '10:xx', new Date(ten - 2 * DAY))).toEqual(['lime']);
    expect(kinds(START, '10:xx', new Date(ten - 2 * DAY - 1))).toEqual(['lime', 'warn']);
  });
  it('labels follow the language', () => {
    setLocale('en');
    const [first] = refundTiers(START, '10:00', at(3 * DAY));
    expect(first?.outcome).toBe('Full refund');
    expect(first?.when).toBe('Until Wed 18 Nov at 10:00');
  });
});
