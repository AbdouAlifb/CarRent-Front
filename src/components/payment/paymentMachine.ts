/**
 * The card step as a small state machine (pure: no React, no network), shared by the vehicle checkout,
 * the cart resume and, later, the experience checkout.
 *
 *   idle ──submit──▶ creating ──created──▶ card (sheet open) ──confirm──▶ confirming ──authorised──▶ finalizing ──finalized──▶ paid
 *     ▲                 │ zeroFee ─────────────────────────────────────────────────────────────────────────────────────▶ paid
 *     └── createFailed ─┘        card ──close──▶ idle (the reservation and its payment are kept)
 *                                idle ──submit (same key)──▶ card (the same payment reopens: no second reservation, F7/F8)
 */
import { ApiError } from '@/services/api';
import type { Booking } from '@/services/domain';

export type PayPhase = 'idle' | 'creating' | 'card' | 'confirming' | 'finalizing' | 'paid';

export type PayErrorKind = 'declined' | 'invalid' | 'unavailable' | 'expired' | 'failed';
export interface PayError {
  kind: PayErrorKind;
  message: string;
}

export interface PayState {
  phase: PayPhase;
  /** The inputs the open reservation was made for: «Payer» again with the same key reopens its payment. */
  key: string | null;
  /** The reservation being paid, with its payment (`clientSecret`, amount, currency). */
  booking: Booking | null;
  sheetOpen: boolean;
  /** Shown in the sheet while it is open, on the page otherwise. */
  error: PayError | null;
}

export type PayEvent =
  | { type: 'submit'; key: string }
  | { type: 'created'; key: string; booking: Booking }
  | { type: 'createFailed'; error: PayError }
  | { type: 'close' }
  | { type: 'confirm' }
  | { type: 'confirmFailed'; error: PayError }
  | { type: 'authorised' }
  | { type: 'finalized' };

export const INITIAL_PAY_STATE: PayState = { phase: 'idle', key: null, booking: null, sheetOpen: false, error: null };

/** PAY-04: Stripe holds (`requires_capture`) or took (`succeeded`) the money. */
export const isAuthorisedStatus = (status: string | null | undefined): boolean =>
  status === 'requires_capture' || status === 'succeeded';

const BUSY: PayPhase[] = ['creating', 'confirming', 'finalizing'];
export const isBusy = (s: PayState) => BUSY.includes(s.phase);

/** «Payer» again with unchanged inputs: the open payment is reused instead of creating a reservation. */
export const canReopen = (s: PayState, key: string): boolean =>
  s.phase !== 'paid' && s.key === key && !!s.booking?.payment?.clientSecret && !s.booking.payment.zeroFee;

/** A reservation waits for its card step (the leave guard is armed). */
export const hasUnpaidPayment = (s: PayState): boolean =>
  s.phase !== 'paid' && !!s.booking?.payment && !s.booking.payment.zeroFee;

export const NO_SECRET_MESSAGE =
  'Le paiement en ligne n’a pas pu démarrer. Votre réservation est conservée : réessayez dans un instant.';
export const EXPIRED_MESSAGE =
  'Ce paiement n’est plus valable. Relancez la pré-autorisation : votre réservation est conservée.';

export function paymentReducer(s: PayState, e: PayEvent): PayState {
  switch (e.type) {
    case 'submit':
      if (isBusy(s) || s.phase === 'paid') return s;
      if (canReopen(s, e.key)) return { ...s, phase: 'card', sheetOpen: true, error: null };
      return { ...s, phase: 'creating', sheetOpen: false, error: null };

    case 'created': {
      const p = e.booking.payment;
      if (p?.zeroFee) return { phase: 'paid', key: e.key, booking: e.booking, sheetOpen: false, error: null };
      if (!p?.clientSecret)
        return {
          phase: 'idle',
          key: e.key,
          booking: e.booking,
          sheetOpen: false,
          error: { kind: 'unavailable', message: NO_SECRET_MESSAGE },
        };
      return { phase: 'card', key: e.key, booking: e.booking, sheetOpen: true, error: null };
    }

    case 'createFailed':
      return { ...s, phase: 'idle', sheetOpen: false, error: e.error };

    case 'close':
      // Never while the card is being confirmed: Stripe may already hold the money.
      if (s.phase === 'confirming' || s.phase === 'finalizing') return s;
      return { ...s, phase: s.phase === 'paid' ? 'paid' : 'idle', sheetOpen: false, error: null };

    case 'confirm':
      return s.phase === 'card' ? { ...s, phase: 'confirming', error: null } : s;

    case 'confirmFailed':
      if (s.phase !== 'confirming' && s.phase !== 'finalizing' && s.phase !== 'card') return s;
      // A dead intent (expired, cancelled): forget it, so «Payer» asks the server again (it resumes the reservation).
      if (e.error.kind === 'expired') return { ...INITIAL_PAY_STATE, error: e.error };
      return { ...s, phase: 'card', error: e.error };

    case 'authorised':
      return s.phase === 'confirming' ? { ...s, phase: 'finalizing' } : s;

    case 'finalized':
      return s.phase === 'finalizing' ? { ...s, phase: 'paid', sheetOpen: false, error: null } : s;
  }
}

/** A failed create or resume (ApiError, French message) as the error the page shows. */
export const toPayError = (e: unknown): PayError =>
  e instanceof ApiError
    ? { kind: e.code === 'unavailable' || e.code === 'network' ? 'unavailable' : 'failed', message: e.message }
    : { kind: 'failed', message: 'La réservation n’a pas pu être créée. Réessayez dans un instant.' };
