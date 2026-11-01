import { useCallback, useEffect, useReducer, useRef } from 'react';
import { useBlocker } from 'react-router';
import type { Booking } from '@/services/domain';
import {
  canReopen,
  hasUnpaidPayment,
  INITIAL_PAY_STATE,
  paymentReducer,
  type PayError,
  type PayEvent,
  type PayState,
} from './paymentMachine';
import { trackPurchaseOnce } from './purchase';

export interface PaymentFlow {
  state: PayState;
  dispatch: (e: PayEvent) => void;
  /**
   * «Payer»: `'reopen'` when the open payment was reopened for the same inputs (nothing to create),
   * `'create'` when the page must create (or resume) the reservation, then call `created` or `failed`.
   */
  submit: (key: string) => 'reopen' | 'create' | 'busy';
  created: (key: string, booking: Booking) => void;
  failed: (error: PayError) => void;
  /** A reservation waits for its card step: leaving the page asks for confirmation (PAY-10). */
  unpaid: boolean;
  blocker: ReturnType<typeof useBlocker>;
}

/**
 * The card step of a page: the state machine, the Purchase pixel when paid, and the leave guard while a
 * reservation is unpaid (in-app navigation to another page and tab close; never after payment).
 */
export function usePaymentFlow({ onPaid }: { onPaid: (booking: Booking) => void }): PaymentFlow {
  const [state, dispatch] = useReducer(paymentReducer, INITIAL_PAY_STATE);
  const unpaid = hasUnpaidPayment(state);
  const armed = useRef(false);
  const onPaidRef = useRef(onPaid);
  const handled = useRef<string | null>(null);

  useEffect(() => {
    onPaidRef.current = onPaid;
    armed.current = unpaid;
  });

  // Paid (card authorised or nothing to charge): the pixel once, the guard off, then the page moves on.
  useEffect(() => {
    const b = state.booking;
    if (state.phase !== 'paid' || !b || handled.current === b.id) return;
    handled.current = b.id;
    armed.current = false;
    trackPurchaseOnce(b);
    onPaidRef.current(b);
  }, [state.phase, state.booking]);

  const blocker = useBlocker(
    useCallback(
      ({
        currentLocation,
        nextLocation,
      }: {
        currentLocation: { pathname: string };
        nextLocation: { pathname: string };
      }) => armed.current && currentLocation.pathname !== nextLocation.pathname,
      [],
    ),
  );

  useEffect(() => {
    if (!unpaid) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [unpaid]);

  const submit = useCallback(
    (key: string): 'reopen' | 'create' | 'busy' => {
      if (state.phase === 'creating' || state.phase === 'confirming' || state.phase === 'finalizing') return 'busy';
      if (state.phase === 'paid') return 'busy';
      const reopen = canReopen(state, key);
      dispatch({ type: 'submit', key });
      return reopen ? 'reopen' : 'create';
    },
    [state],
  );
  const created = useCallback((key: string, booking: Booking) => dispatch({ type: 'created', key, booking }), []);
  const failed = useCallback((error: PayError) => dispatch({ type: 'createFailed', error }), []);

  return { state, dispatch, submit, created, failed, unpaid, blocker };
}
