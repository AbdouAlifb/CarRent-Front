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

/* ── Cancellation ── */

/** The server's five reasons (`clientCancelReservation` VALID_REASONS), labels of the legacy modal. */
export const CANCEL_REASONS: readonly { value: CancelReason; label: string }[] = [
  { value: 'cheaper_offer', label: 'J’ai trouvé une offre moins chère' },
  { value: 'plans_changed', label: 'Mes plans ont changé' },
  { value: 'support_no_contact', label: 'Le support ne m’a pas contacté à temps' },
  { value: 'car_mismatch', label: 'Le véhicule ne correspond pas à mes besoins' },
  { value: 'other', label: 'Autre' },
];

export const NOTE_MAX = 500;

/** The questions asked within 48 h of the pickup (stored in `clientCancellationAlert`). */
export const ALERT_QUESTIONS = [
  { key: 'supportReachedOut', noteKey: 'supportReachedOutNote', text: 'Notre équipe support vous a-t-elle contacté ?' },
  {
    key: 'foundCheaperCar',
    noteKey: 'foundCheaperCarNote',
    text: 'Avez-vous trouvé un véhicule moins cher ailleurs ?',
  },
  { key: 'plansChanged', noteKey: 'plansChangedNote', text: 'Vos plans ont-ils changé ?' },
] as const;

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

/** What the client gets back, before confirming (the cancel-preview figure). */
export function previewText(p: CancelPreview, money: (amount: number, currency: string) => string): string {
  if (p.released)
    return 'Votre carte n’a pas été débitée : l’autorisation est simplement annulée, aucun montant n’est prélevé.';
  if (p.noOnlinePayment) return 'Aucun paiement en ligne n’a été effectué : il n’y a rien à rembourser.';
  if (p.refundAmount > 0)
    return `Vous serez remboursé de ${money(p.refundAmount, p.currency)}${
      p.paidOnline > 0 && p.refundAmount < p.paidOnline ? ` sur ${money(p.paidOnline, p.currency)} payés` : ''
    }, selon les conditions d’annulation.`;
  return 'Selon les conditions d’annulation, aucun remboursement n’est applicable à cette date.';
}

/** The outcome step (legacy result texts). */
export function outcomeText(o: CancelOutcome, money: (amount: number, currency: string) => string): string {
  if (o.released) return 'Aucun montant n’a été prélevé : l’autorisation sur votre carte a été annulée.';
  if (o.noOnlinePayment) return 'Votre réservation est annulée. Aucun paiement en ligne n’avait été effectué.';
  if (o.pending && o.amount > 0)
    return `Remboursement de ${money(o.amount, o.currency)} en cours de traitement : il apparaîtra sur votre carte sous quelques jours ouvrés.`;
  if (o.refunded && o.amount > 0)
    return `Remboursement de ${money(o.amount, o.currency)} (${Math.round(o.pct) || 100} %) effectué sur votre carte.`;
  return 'Selon les conditions d’annulation, aucun remboursement n’est applicable pour cette réservation.';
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

export const VEHICLE_CRITERIA: readonly { key: VehicleRatingCriterion; label: string }[] = [
  { key: 'service', label: 'Service' },
  { key: 'carCondition', label: 'État du véhicule' },
  { key: 'valueForMoney', label: 'Rapport qualité-prix' },
  { key: 'carPerformance', label: 'Performance' },
  { key: 'cleanliness', label: 'Propreté' },
];

export const EXPERIENCE_CRITERIA: readonly { key: ExperienceRatingCriterion; label: string }[] = [
  { key: 'knowledge', label: 'Connaissances du guide' },
  { key: 'fun', label: 'Plaisir et ambiance' },
  { key: 'value', label: 'Rapport qualité-prix' },
  { key: 'communication', label: 'Communication' },
  { key: 'accuracy', label: 'Conformité à la description' },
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
