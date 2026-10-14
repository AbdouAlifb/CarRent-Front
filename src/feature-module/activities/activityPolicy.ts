/**
 * Cancellation-policy copy — ONE source, mirroring the backend engine.
 *
 * The windows below are `CarRent-back/services/cancellationPolicyService.js`:
 *   flexible  100% ≥ 24h
 *   moderate  100% ≥ 48h, 50% ≥ 24h
 *   strict    100% ≥ 168h (7 days), nothing inside
 *
 * Every surface printed the same hardcoded "Annulation gratuite jusqu'à 24h avant"
 * regardless of the activity — a promise that is simply false on `strict`, where the
 * client loses everything inside a week, and it appeared on the Stripe payment modal
 * itself. Read the activity's policy; never assume flexible.
 */
export type CancellationPolicy = 'flexible' | 'moderate' | 'strict';

interface Copy { fr: string; en: string }

/** One line, for a booking button or a summary strip. */
export const CANCEL_POLICY_SHORT: Record<CancellationPolicy, Copy> = {
  flexible: { fr: "Annulation gratuite jusqu'à 24h avant", en: 'Free cancellation up to 24h before' },
  moderate: { fr: "Annulation gratuite jusqu'à 48h avant", en: 'Free cancellation up to 48h before' },
  strict:   { fr: 'Non remboursable dans les 7 jours',     en: 'Non-refundable within 7 days' },
};

/** The full rule, for the Conditions tab and the payment modal. */
export const CANCEL_POLICY_LABEL: Record<CancellationPolicy, Copy> = {
  flexible: {
    fr: "Flexible — Remboursement intégral jusqu'à 24h avant",
    en: 'Flexible — full refund up to 24h before',
  },
  moderate: {
    fr: 'Modérée — 100% à 48h, 50% à 24h avant',
    en: 'Moderate — 100% at 48h, 50% at 24h before',
  },
  strict: {
    fr: 'Stricte — non remboursable dans les 7 jours',
    en: 'Strict — non-refundable within 7 days',
  },
};

const isPolicy = (value?: string): value is CancellationPolicy =>
  value === 'flexible' || value === 'moderate' || value === 'strict';

type PolicyInput = string | undefined | { fullRefundHoursBefore?: number | null; notes?: string };
const customCopy = (policy: PolicyInput, isEn: boolean) => typeof policy === 'object' && policy.fullRefundHoursBefore != null ? (isEn ? `Full refund up to ${policy.fullRefundHoursBefore} hours before; non-refundable afterwards` : `Remboursement intégral jusqu’à ${policy.fullRefundHoursBefore} heures avant ; non remboursable ensuite`) : null;
export const cancelPolicyShort = (policy: PolicyInput, isEn: boolean): string | null =>
  customCopy(policy, isEn) || (typeof policy === 'string' && isPolicy(policy) ? CANCEL_POLICY_SHORT[policy][isEn ? 'en' : 'fr'] : null);

export const cancelPolicyFull = (policy: PolicyInput, isEn: boolean): string | null =>
  customCopy(policy, isEn) || (typeof policy === 'string' && isPolicy(policy) ? CANCEL_POLICY_LABEL[policy][isEn ? 'en' : 'fr'] : null);
