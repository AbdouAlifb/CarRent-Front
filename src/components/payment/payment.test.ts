import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/services/api';
import type { Booking, BookingPayment } from '@/services/domain';
import { formatCharge } from './charge';
import {
  canReopen,
  EXPIRED_MESSAGE,
  hasUnpaidPayment,
  INITIAL_PAY_STATE,
  isAuthorisedStatus,
  NO_SECRET_MESSAGE,
  paymentReducer,
  toPayError,
  type PayEvent,
  type PayState,
} from './paymentMachine';
import { purchaseValue, trackPurchaseOnce } from './purchase';
import { statusToPayError, stripeErrorToPayError } from './stripeErrors';

const track = vi.hoisted(() => vi.fn());
vi.mock('@/services/analytics', () => ({ track }));

const booking = (payment?: BookingPayment, id = 'r1'): Booking => ({
  id,
  ref: 'CD-R1',
  kind: 'vehicle',
  status: 'pending',
  title: 'Renault Clio',
  image: '',
  city: 'Marrakech',
  start: '2026-11-13',
  end: '2026-11-17',
  pickupTime: '10:00',
  returnTime: '10:00',
  place: '',
  days: 4,
  total: 1196,
  payOnline: 1196,
  deposit: 5000,
  pin: '',
  agency: '',
  vehicleId: 'clio',
  metaEventId: 'ev_1',
  payment,
});
const card: BookingPayment = {
  clientSecret: 'pi_1_secret',
  paymentIntentId: 'pi_1',
  zeroFee: false,
  amount: 1196,
  currency: 'MAD',
};
const run = (events: PayEvent[], from: PayState = INITIAL_PAY_STATE) => events.reduce(paymentReducer, from);

describe('payment state machine', () => {
  it('creates, opens the card step, confirms, finalizes, paid', () => {
    let s = run([{ type: 'submit', key: 'k' }]);
    expect(s.phase).toBe('creating');
    s = run([{ type: 'created', key: 'k', booking: booking(card) }], s);
    expect(s).toMatchObject({ phase: 'card', sheetOpen: true, key: 'k' });
    expect(hasUnpaidPayment(s)).toBe(true);
    s = run([{ type: 'confirm' }, { type: 'authorised' }], s);
    expect(s.phase).toBe('finalizing');
    s = run([{ type: 'finalized' }], s);
    expect(s).toMatchObject({ phase: 'paid', sheetOpen: false });
    expect(hasUnpaidPayment(s)).toBe(false);
    // Paid: «Pré-autoriser» does nothing any more.
    expect(run([{ type: 'submit', key: 'k' }], s)).toBe(s);
  });

  it('zero fee goes straight to paid (no card step)', () => {
    const s = run([
      { type: 'submit', key: 'k' },
      { type: 'created', key: 'k', booking: booking({ zeroFee: true }) },
    ]);
    expect(s).toMatchObject({ phase: 'paid', sheetOpen: false });
    expect(hasUnpaidPayment(s)).toBe(false);
  });

  it('a reservation without a client secret is an error, kept for a retry', () => {
    const s = run([
      { type: 'submit', key: 'k' },
      { type: 'created', key: 'k', booking: booking({ zeroFee: false }) },
    ]);
    expect(s).toMatchObject({ phase: 'idle', sheetOpen: false, error: { message: NO_SECRET_MESSAGE } });
    expect(canReopen(s, 'k')).toBe(false);
  });

  it('closing keeps the reservation; the same inputs reopen the same payment (F7/F8)', () => {
    let s = run([
      { type: 'submit', key: 'k' },
      { type: 'created', key: 'k', booking: booking(card) },
      { type: 'close' },
    ]);
    expect(s).toMatchObject({ phase: 'idle', sheetOpen: false });
    expect(s.booking?.payment?.clientSecret).toBe('pi_1_secret');
    expect(canReopen(s, 'k')).toBe(true);
    expect(canReopen(s, 'other')).toBe(false);
    s = run([{ type: 'submit', key: 'k' }], s);
    expect(s).toMatchObject({ phase: 'card', sheetOpen: true });
    expect(s.booking?.payment?.clientSecret).toBe('pi_1_secret');
    // Changed inputs: a new create (the http layer abandons the old reservation first).
    s = run([{ type: 'close' }, { type: 'submit', key: 'other' }], s);
    expect(s.phase).toBe('creating');
  });

  it('a declined card stays in the card step with the message; closing is refused while confirming', () => {
    let s = run([
      { type: 'submit', key: 'k' },
      { type: 'created', key: 'k', booking: booking(card) },
      { type: 'confirm' },
    ]);
    expect(run([{ type: 'close' }], s)).toBe(s);
    s = run([{ type: 'confirmFailed', error: { kind: 'declined', message: 'Refusée' } }], s);
    expect(s).toMatchObject({ phase: 'card', sheetOpen: true, error: { kind: 'declined' } });
    s = run([{ type: 'confirm' }], s);
    expect(s.error).toBeNull();
  });

  it('a dead intent is forgotten so «Payer» asks the server again', () => {
    const s = run([
      { type: 'submit', key: 'k' },
      { type: 'created', key: 'k', booking: booking(card) },
      { type: 'confirm' },
      { type: 'confirmFailed', error: { kind: 'expired', message: EXPIRED_MESSAGE } },
    ]);
    expect(s).toMatchObject({ phase: 'idle', sheetOpen: false, booking: null, key: null });
    expect(run([{ type: 'submit', key: 'k' }], s).phase).toBe('creating');
  });

  it('ignores a second submit while creating', () => {
    const s = run([{ type: 'submit', key: 'k' }]);
    expect(run([{ type: 'submit', key: 'k' }], s)).toBe(s);
  });

  it('create errors: unavailable vs failed', () => {
    expect(toPayError(new ApiError('Paiement indisponible', 'unavailable'))).toEqual({
      kind: 'unavailable',
      message: 'Paiement indisponible',
    });
    expect(toPayError(new ApiError('Dates', 'invalid')).kind).toBe('failed');
    expect(toPayError(new Error('x')).kind).toBe('failed');
  });

  it('PAY-04: authorised statuses', () => {
    expect(isAuthorisedStatus('requires_capture')).toBe(true);
    expect(isAuthorisedStatus('succeeded')).toBe(true);
    expect(isAuthorisedStatus('requires_payment_method')).toBe(false);
    expect(isAuthorisedStatus(undefined)).toBe(false);
  });
});

describe('Stripe errors in French', () => {
  it('maps declines, card fields, 3DS, dead intents and outages', () => {
    expect(
      stripeErrorToPayError({ type: 'card_error', code: 'card_declined', decline_code: 'generic_decline' }),
    ).toEqual({
      kind: 'declined',
      message: 'Votre carte a été refusée. Essayez une autre carte ou contactez votre banque.',
    });
    expect(
      stripeErrorToPayError({ type: 'card_error', code: 'card_declined', decline_code: 'insufficient_funds' }).message,
    ).toMatch(/Fonds insuffisants/);
    expect(stripeErrorToPayError({ type: 'card_error', code: 'expired_card' }).message).toMatch(/expiré/);
    expect(stripeErrorToPayError({ type: 'card_error', code: 'incorrect_cvc' }).message).toMatch(/CVC/);
    expect(
      stripeErrorToPayError({ type: 'invalid_request_error', code: 'payment_intent_authentication_failure' }).message,
    ).toMatch(/3-D Secure/);
    expect(stripeErrorToPayError({ type: 'invalid_request_error', code: 'payment_intent_unexpected_state' }).kind).toBe(
      'expired',
    );
    expect(stripeErrorToPayError({ type: 'validation_error', code: 'incomplete_number' }).kind).toBe('invalid');
    expect(stripeErrorToPayError({ type: 'api_connection_error' }).kind).toBe('unavailable');
    expect(stripeErrorToPayError({}).kind).toBe('failed');
    expect(statusToPayError('processing').message).toMatch(/traite encore/);
    expect(statusToPayError('canceled').kind).toBe('expired');
  });
});

describe('charged amount', () => {
  it('MAD whole unless cents, EUR / USD with 2 decimals', () => {
    expect(formatCharge(1196, 'MAD')).toBe('1 196 MAD');
    expect(formatCharge(1076.35, 'mad')).toBe('1 076,35 MAD');
    expect(formatCharge(102.4, 'EUR')).toBe('102,40 €');
    expect(formatCharge(110, 'usd')).toBe('110,00 $');
  });
});

describe('Purchase pixel', () => {
  beforeEach(() => track.mockClear());
  it('fires once per reservation, value = total × 0.10 MAD, with the reservation event id', () => {
    expect(purchaseValue(1196)).toBe(119.6);
    expect(purchaseValue(1076.35)).toBe(107.64);
    const b = booking(card, 'r-purchase');
    expect(trackPurchaseOnce(b)).toBe(true);
    expect(trackPurchaseOnce(b)).toBe(false);
    expect(track).toHaveBeenCalledTimes(1);
    expect(track).toHaveBeenCalledWith(
      'Purchase',
      { value: 119.6, currency: 'MAD', content_ids: ['clio'], content_type: 'product', num_items: 1 },
      'ev_1',
    );
  });
});
