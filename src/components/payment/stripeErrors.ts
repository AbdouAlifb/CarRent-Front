/**
 * Stripe errors and statuses → the messages of the card step (current language). Stripe's own (localised)
 * text is not shown: the codes are mapped, so the wording is ours and stable.
 */
import { ns, translate, type PlainKeyOf } from '@/i18n';
import type { PayError } from './paymentMachine';

/** The fields of a Stripe.js error the mapping reads (`StripeError`). */
export interface StripeErrorLike {
  type?: string;
  code?: string;
  decline_code?: string;
}

type PaymentKey = PlainKeyOf<typeof ns.payment>;

const BY_DECLINE: Record<string, PaymentKey> = {
  insufficient_funds: 'card.insufficientFunds',
  lost_card: 'card.declined',
  stolen_card: 'card.declined',
  expired_card: 'card.expired',
  incorrect_cvc: 'card.cvc',
};

const BY_CODE: Record<string, PaymentKey> = {
  expired_card: 'card.expired',
  incorrect_cvc: 'card.cvc',
  invalid_cvc: 'card.cvc',
  incorrect_number: 'card.number',
  invalid_number: 'card.number',
  invalid_expiry_month: 'card.expiry',
  invalid_expiry_year: 'card.expiry',
  processing_error: 'card.processing',
  card_declined: 'card.declined',
};

const message = (key: PaymentKey) => translate(ns.payment, key);

export function stripeErrorToPayError(e: StripeErrorLike): PayError {
  if (e.code === 'payment_intent_unexpected_state' || e.code === 'payment_intent_invalid_parameter') {
    return { kind: 'expired', message: message('expired') };
  }
  if (e.code === 'payment_intent_authentication_failure') {
    return { kind: 'declined', message: message('card.authentication') };
  }
  if (e.type === 'card_error') {
    const key = (e.decline_code && BY_DECLINE[e.decline_code]) || (e.code && BY_CODE[e.code]) || 'card.declined';
    return { kind: 'declined', message: message(key) };
  }
  if (e.type === 'validation_error') {
    return { kind: 'invalid', message: message('card.invalid') };
  }
  if (e.type === 'api_connection_error' || e.type === 'api_error' || e.type === 'rate_limit_error') {
    return { kind: 'unavailable', message: message('card.unavailable') };
  }
  return { kind: 'failed', message: message('card.failed') };
}

/** A confirmation that returned without error but without an authorisation either. */
export function statusToPayError(status: string | null | undefined): PayError {
  if (status === 'processing') return { kind: 'failed', message: message('status.processing') };
  if (status === 'canceled') return { kind: 'expired', message: message('status.canceled') };
  return { kind: 'failed', message: message('status.failed') };
}
