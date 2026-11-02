import { getT } from '@/i18n';
import type { CancelOutcome, CancelPreview } from '@/services/domain';
import { messages } from '../../i18n';
import {
  ALERT_QUESTIONS,
  CANCEL_REASONS,
  criteriaFor,
  cancelAlertLevel,
  cancelStep,
  extensionTimes,
  extensionWindow,
  hoursUntilPickup,
  isExpiredCart,
  isInExtensionWindow,
  outcomeText,
  presetScores,
  previewText,
  average,
} from './tripActions';

const money = (n: number, c: string) => `${n} ${c}`;
const t = getT(messages, 'fr');
const en = getT(messages, 'en');
const preview = (over: Partial<CancelPreview> = {}): CancelPreview => ({
  cancellable: true,
  refundAmount: 2300,
  currency: 'MAD',
  pct: 100,
  paidOnline: 2300,
  released: false,
  noOnlinePayment: false,
  ...over,
});
const outcome = (over: Partial<CancelOutcome> = {}): CancelOutcome => ({
  released: false,
  refunded: false,
  pending: false,
  amount: 0,
  pct: 0,
  currency: 'MAD',
  noOnlinePayment: false,
  ...over,
});

describe('cancel flow', () => {
  it('offers the five server reasons', () => {
    expect(CANCEL_REASONS.map((r) => r.value)).toEqual([
      'cheaper_offer',
      'plans_changed',
      'support_no_contact',
      'car_mismatch',
      'other',
    ]);
  });

  it('moves loading → form → outcome, and stops on a refused or failed preview', () => {
    const base = { previewPending: false, previewError: false, preview: preview(), outcome: undefined };
    expect(cancelStep({ ...base, previewPending: true, preview: undefined })).toBe('loading');
    expect(cancelStep({ ...base, previewError: true, preview: undefined })).toBe('previewError');
    expect(cancelStep(base)).toBe('form');
    expect(cancelStep({ ...base, preview: preview({ cancellable: false, blocked: 'start_date_reached' }) })).toBe(
      'blocked',
    );
    // Once cancelled, the outcome stays even when the preview refetches (now refused).
    expect(
      cancelStep({ ...base, preview: preview({ cancellable: false }), previewPending: true, outcome: outcome() }),
    ).toBe('outcome');
  });

  it('asks the 24/48 h questions from the start date and the pickup time (H17)', () => {
    const now = new Date(2026, 10, 10, 9, 0);
    const trip = { start: '2026-11-11', pickupTime: '10:00' };
    expect(hoursUntilPickup(trip, now)).toBe(25);
    expect(cancelAlertLevel(25)).toBe('warning');
    expect(cancelAlertLevel(hoursUntilPickup({ start: '2026-11-11', pickupTime: '08:30' }, now))).toBe('critical');
    expect(cancelAlertLevel(hoursUntilPickup({ start: '2026-11-13', pickupTime: '10:00' }, now))).toBeNull();
    expect(cancelAlertLevel(48)).toBe('warning');
    expect(cancelAlertLevel(48.5)).toBeNull();
  });

  it('words the server preview', () => {
    expect(previewText(preview(), money, t)).toBe('Vous serez remboursé de 2300 MAD, selon les conditions d’annulation.');
    expect(previewText(preview({ refundAmount: 2000 }), money, t)).toBe(
      'Vous serez remboursé de 2000 MAD sur 2300 MAD payés, selon les conditions d’annulation.',
    );
    expect(previewText(preview({ refundAmount: 0, pct: 0 }), money, t)).toContain('aucun remboursement');
    expect(previewText(preview({ released: true }), money, t)).toContain('aucun montant n’est prélevé');
    expect(previewText(preview({ noOnlinePayment: true, refundAmount: 0 }), money, t)).toContain('rien à rembourser');
  });

  it('words the server preview in English', () => {
    expect(previewText(preview(), money, en)).toBe('You will be refunded 2300 MAD, under the cancellation terms.');
    expect(previewText(preview({ refundAmount: 2000 }), money, en)).toBe(
      'You will be refunded 2000 MAD of the 2300 MAD paid, under the cancellation terms.',
    );
    expect(previewText(preview({ refundAmount: 0, pct: 0 }), money, en)).toContain('no refund applies');
    expect(previewText(preview({ released: true }), money, en)).toContain('has not been charged');
  });

  it('words the outcome (released, pending, refunded, none)', () => {
    expect(outcomeText(outcome({ released: true }), money, t)).toContain('autorisation sur votre carte a été annulée');
    expect(outcomeText(outcome({ pending: true, amount: 120.5, currency: 'EUR' }), money, t)).toContain(
      'Remboursement de 120.5 EUR en cours',
    );
    expect(outcomeText(outcome({ refunded: true, amount: 890, pct: 76.86 }), money, t)).toBe(
      'Remboursement de 890 MAD (77 %) effectué sur votre carte.',
    );
    expect(outcomeText(outcome(), money, t)).toContain('aucun remboursement');
    expect(outcomeText(outcome({ noOnlinePayment: true }), money, t)).toContain('Aucun paiement en ligne');
    expect(outcomeText(outcome({ refunded: true, amount: 890, pct: 76.86 }), money, en)).toBe(
      'Refund of 890 MAD (77%) made to your card.',
    );
    expect(outcomeText(outcome({ pending: true, amount: 120.5, currency: 'EUR' }), money, en)).toContain(
      'Refund of 120.5 EUR being processed',
    );
  });

  it('labels the reasons, questions and criteria in both languages', () => {
    expect(CANCEL_REASONS.map((r) => t(r.label))).toEqual([
      'J’ai trouvé une offre moins chère',
      'Mes plans ont changé',
      'Le support ne m’a pas contacté à temps',
      'Le véhicule ne correspond pas à mes besoins',
      'Autre',
    ]);
    expect(CANCEL_REASONS.map((r) => en(r.label))[1]).toBe('My plans changed');
    expect(ALERT_QUESTIONS.map((q) => en(q.text))).toEqual([
      'Did our support team contact you?',
      'Did you find a cheaper vehicle elsewhere?',
      'Have your plans changed?',
    ]);
    expect(criteriaFor('vehicle').map((c) => t(c.label))).toEqual([
      'Service',
      'État du véhicule',
      'Rapport qualité-prix',
      'Performance',
      'Propreté',
    ]);
    expect(criteriaFor('experience').map((c) => en(c.label))).toEqual([
      'Guide’s knowledge',
      'Fun and atmosphere',
      'Value for money',
      'Communication',
      'Accuracy of the description',
    ]);
  });
});

describe('extension dates', () => {
  it('runs from the day after the return to 30 days after, as local days', () => {
    expect(extensionWindow('2026-11-17')).toEqual({ min: '2026-11-18', max: '2026-12-17' });
    expect(extensionWindow('2026-12-31')).toEqual({ min: '2027-01-01', max: '2027-01-30' });
    // Across the end of March (DST in Europe, Ramadan clock changes in Morocco): still whole days.
    expect(extensionWindow('2027-03-27')).toEqual({ min: '2027-03-28', max: '2027-04-26' });
  });

  it('accepts only days inside the window', () => {
    expect(isInExtensionWindow('2026-11-17', '2026-11-17')).toBe(false);
    expect(isInExtensionWindow('2026-11-18', '2026-11-17')).toBe(true);
    expect(isInExtensionWindow('2026-12-17', '2026-11-17')).toBe(true);
    expect(isInExtensionWindow('2026-12-18', '2026-11-17')).toBe(false);
    expect(isInExtensionWindow('18/11/2026', '2026-11-17')).toBe(false);
  });

  it('keeps an off-grid return time among the choices', () => {
    expect(extensionTimes('10:00')).toContain('10:00');
    const t = extensionTimes('22:15');
    expect(t).toContain('22:15');
    expect(t.at(-1)).toBe('22:15');
    expect(extensionTimes('')).not.toContain('');
  });
});

describe('rating and carts', () => {
  it('presets every criterion of the kind and averages the given ones', () => {
    expect(Object.keys(presetScores('vehicle', 4))).toEqual([
      'service',
      'carCondition',
      'valueForMoney',
      'carPerformance',
      'cleanliness',
    ]);
    expect(Object.keys(presetScores('experience', 0))).toEqual(['knowledge', 'fun', 'value', 'communication', 'accuracy']);
    expect(average({ a: 5, b: 4, c: 0 })).toBe(4.5);
  });

  it('treats a cart whose start day has passed as expired (AV-07)', () => {
    expect(isExpiredCart('2026-10-31', '2026-11-01')).toBe(true);
    expect(isExpiredCart('2026-11-01', '2026-11-01')).toBe(false);
  });
});
