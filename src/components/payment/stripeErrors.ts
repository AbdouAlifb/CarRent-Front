/**
 * Stripe errors and statuses → the French messages of the card step. Stripe's own (localised) text is
 * not shown: the codes are mapped, so the wording is ours and stable.
 */
import type { PayError } from './paymentMachine';

/** The fields of a Stripe.js error the mapping reads (`StripeError`). */
export interface StripeErrorLike {
  type?: string;
  code?: string;
  decline_code?: string;
}

const DECLINED = 'Votre carte a été refusée. Essayez une autre carte ou contactez votre banque.';

const BY_DECLINE: Record<string, string> = {
  insufficient_funds: 'Fonds insuffisants sur cette carte. Essayez une autre carte.',
  lost_card: DECLINED,
  stolen_card: DECLINED,
  expired_card: 'Cette carte a expiré. Utilisez une autre carte.',
  incorrect_cvc: 'Le code de sécurité (CVC) est incorrect.',
};

const BY_CODE: Record<string, string> = {
  expired_card: 'Cette carte a expiré. Utilisez une autre carte.',
  incorrect_cvc: 'Le code de sécurité (CVC) est incorrect.',
  invalid_cvc: 'Le code de sécurité (CVC) est incorrect.',
  incorrect_number: 'Le numéro de carte est incorrect.',
  invalid_number: 'Le numéro de carte est incorrect.',
  invalid_expiry_month: 'La date d’expiration est incorrecte.',
  invalid_expiry_year: 'La date d’expiration est incorrecte.',
  processing_error: 'La banque n’a pas pu traiter la carte. Réessayez dans un instant.',
  card_declined: DECLINED,
};

export function stripeErrorToPayError(e: StripeErrorLike): PayError {
  if (e.code === 'payment_intent_unexpected_state' || e.code === 'payment_intent_invalid_parameter') {
    return {
      kind: 'expired',
      message: 'Ce paiement n’est plus valable. Relancez la pré-autorisation : votre réservation est conservée.',
    };
  }
  if (e.code === 'payment_intent_authentication_failure') {
    return {
      kind: 'declined',
      message: 'La vérification de votre banque (3-D Secure) n’a pas abouti. Réessayez ou utilisez une autre carte.',
    };
  }
  if (e.type === 'card_error') {
    const message = (e.decline_code && BY_DECLINE[e.decline_code]) || (e.code && BY_CODE[e.code]) || DECLINED;
    return { kind: 'declined', message };
  }
  if (e.type === 'validation_error') {
    return { kind: 'invalid', message: 'Vérifiez les informations de la carte.' };
  }
  if (e.type === 'api_connection_error' || e.type === 'api_error' || e.type === 'rate_limit_error') {
    return { kind: 'unavailable', message: 'Paiement momentanément indisponible. Réessayez dans un instant.' };
  }
  return { kind: 'failed', message: 'Le paiement n’a pas abouti. Réessayez.' };
}

/** A confirmation that returned without error but without an authorisation either. */
export function statusToPayError(status: string | null | undefined): PayError {
  if (status === 'processing')
    return {
      kind: 'failed',
      message: 'Votre banque traite encore le paiement. Patientez un instant, puis vérifiez dans Mes voyages.',
    };
  if (status === 'canceled')
    return { kind: 'expired', message: 'Ce paiement a été annulé. Relancez la pré-autorisation.' };
  return { kind: 'failed', message: 'Le paiement n’a pas abouti. Réessayez ou utilisez une autre carte.' };
}
