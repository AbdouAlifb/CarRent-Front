/*
 * Trip actions (P5): the rules and wording of the cancel, extension and rating sheets, kept pure so
 * they are unit-tested (tripActions.test.ts). Amounts always come from the server; nothing here prices.
 */
import { addDays, differenceInMinutes, format, parseISO } from 'date-fns';
import { TIME_SLOTS } from '@/lib/rental';
import type {
  CancelAlertAnswers,
  CancelOutcome,
  CancelPreview,
  CancelReason,
  ExperienceRatingCriterion,
  Trip,
  VehicleRatingCriterion,
} from '@/services/domain';
import type { AccountKey, AccountT } from '../../i18n';

/* ── Cancellation ── */

/** The server's five reasons (`clientCancelReservation` VALID_REASONS); `label`: the message key (legacy modal wording). */
export const CANCEL_REASONS: readonly { value: CancelReason; label: AccountKey }[] = [
  { value: 'cheaper_offer', label: 'cancel.reason.cheaper_offer' },
  { value: 'plans_changed', label: 'cancel.reason.plans_changed' },
  { value: 'support_no_contact', label: 'cancel.reason.support_no_contact' },
  { value: 'car_mismatch', label: 'cancel.reason.car_mismatch' },
  { value: 'other', label: 'cancel.reason.other' },
];

export const NOTE_MAX = 500;

/** The questions asked within 48 h of the pickup (stored in `clientCancellationAlert`); `text`: the message key. */
export const ALERT_QUESTIONS = [
  { key: 'supportReachedOut', noteKey: 'supportReachedOutNote', text: 'cancel.q.supportReachedOut' },
  { key: 'foundCheaperCar', noteKey: 'foundCheaperCarNote', text: 'cancel.q.foundCheaperCar' },
  { key: 'plansChanged', noteKey: 'plansChangedNote', text: 'cancel.q.plansChanged' },
] as const satisfies readonly { key: string; noteKey: string; text: AccountKey }[];

export const EMPTY_ANSWERS: CancelAlertAnswers = {
  supportReachedOut: null,
  supportReachedOutNote: '',
  foundCheaperCar: null,
  foundCheaperCarNote: '',
  plansChanged: null,
  plansChangedNote: '',
};

/** Hours until the pickup, from the start date AND the pickup time, local (Decision 16, H17 fixed). */
export function hoursUntilPickup(trip: Pick<Trip, 'start' | 'pickupTime'>, now: Date): number {
  const at = parseISO(`${trip.start}T${/^\d{2}:\d{2}$/.test(trip.pickupTime) ? trip.pickupTime : '00:00'}`);
  return differenceInMinutes(at, now) / 60;
}

/** ≤ 24 h: critical; ≤ 48 h: warning (the questions are asked); otherwise none. */
export function cancelAlertLevel(hours: number): 'critical' | 'warning' | null {
  if (hours <= 24) return 'critical';
  if (hours <= 48) return 'warning';
  return null;
}

/**
 * Which step the vehicle cancel sheet shows. `outcome` wins once the server has cancelled;
 * then the preview: loading, failed, refused (start day reached, terminal status) or the form.
 */
export type CancelStep = 'loading' | 'previewError' | 'blocked' | 'form' | 'outcome';
export function cancelStep(s: {
  previewPending: boolean;
  previewError: boolean;
  preview: CancelPreview | undefined;
  outcome: CancelOutcome | undefined;
}): CancelStep {
  if (s.outcome) return 'outcome';
  if (s.previewPending) return 'loading';
  if (s.previewError || !s.preview) return 'previewError';
  return s.preview.cancellable ? 'form' : 'blocked';
}

type Money = (amount: number, currency: string) => string;

/** What the client gets back, before confirming (the cancel-preview figure), in the language of `t`. */
export function previewText(p: CancelPreview, money: Money, t: AccountT): string {
  if (p.released) return t('cancel.preview.released');
  if (p.noOnlinePayment) return t('cancel.preview.noOnlinePayment');
  if (p.refundAmount > 0) {
    const amount = money(p.refundAmount, p.currency);
    return p.paidOnline > 0 && p.refundAmount < p.paidOnline
      ? t('cancel.preview.refundPart', { amount, paid: money(p.paidOnline, p.currency) })
      : t('cancel.preview.refund', { amount });
  }
  return t('cancel.preview.none');
}

/** The outcome step (legacy result texts), in the language of `t`. */
export function outcomeText(o: CancelOutcome, money: Money, t: AccountT): string {
  if (o.released) return t('cancel.outcome.released');
  if (o.noOnlinePayment) return t('cancel.outcome.noOnlinePayment');
  if (o.pending && o.amount > 0) return t('cancel.outcome.pending', { amount: money(o.amount, o.currency) });
  if (o.refunded && o.amount > 0)
    return t('cancel.outcome.refunded', { amount: money(o.amount, o.currency), pct: Math.round(o.pct) || 100 });
  return t('cancel.outcome.none');
}

/* ── Extension ── */

/** Extension window: the day after the current return up to 30 days after it, as local days (no UTC shift). */
export function extensionWindow(end: string): { min: string; max: string } {
  const e = parseISO(end);
  return { min: format(addDays(e, 1), 'yyyy-MM-dd'), max: format(addDays(e, 30), 'yyyy-MM-dd') };
}

export function isInExtensionWindow(day: string, end: string): boolean {
  const { min, max } = extensionWindow(end);
  return /^\d{4}-\d{2}-\d{2}$/.test(day) && day >= min && day <= max;
}

/** Return-time choices: the 30-minute slots, with the current return time kept when it is off-grid. */
export function extensionTimes(current: string): string[] {
  if (!/^\d{2}:\d{2}$/.test(current) || TIME_SLOTS.includes(current)) return TIME_SLOTS;
  return [...TIME_SLOTS, current].sort();
}

/* ── Rating ── */

/** `label`: the message key of each criterion. */
export const VEHICLE_CRITERIA: readonly { key: VehicleRatingCriterion; label: AccountKey }[] = [
  { key: 'service', label: 'criterion.service' },
  { key: 'carCondition', label: 'criterion.carCondition' },
  { key: 'valueForMoney', label: 'criterion.valueForMoney' },
  { key: 'carPerformance', label: 'criterion.carPerformance' },
  { key: 'cleanliness', label: 'criterion.cleanliness' },
];

export const EXPERIENCE_CRITERIA: readonly { key: ExperienceRatingCriterion; label: AccountKey }[] = [
  { key: 'knowledge', label: 'criterion.knowledge' },
  { key: 'fun', label: 'criterion.fun' },
  { key: 'value', label: 'criterion.valueForMoney' },
  { key: 'communication', label: 'criterion.communication' },
  { key: 'accuracy', label: 'criterion.accuracy' },
];

export const criteriaFor = (kind: Trip['kind']) => (kind === 'vehicle' ? VEHICLE_CRITERIA : EXPERIENCE_CRITERIA);

/** Every criterion preset to the stars the client tapped on the card (0 = none yet). */
export function presetScores(kind: Trip['kind'], stars: number): Record<string, number> {
  return Object.fromEntries(criteriaFor(kind).map((c) => [c.key, stars]));
}

export const average = (scores: Record<string, number>): number => {
  const v = Object.values(scores).filter((n) => n > 0);
  return v.length ? v.reduce((a, n) => a + n, 0) / v.length : 0;
};

/* ── Carts ── */

/** AV-07: a cart whose start day is before today (local) can no longer be paid; only «Retirer» is offered. */
export const isExpiredCart = (start: string, todayIso: string) => start < todayIso;
