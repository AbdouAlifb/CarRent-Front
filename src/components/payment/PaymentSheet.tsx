import { Elements, PaymentElement, useElements, useStripe } from '@stripe/react-stripe-js';
import type { Appearance, Stripe } from '@stripe/stripe-js';
import clsx from 'clsx';
import { useEffect, useState, type ReactNode } from 'react';
import { Alert, Button, Icon, Sheet, Skeleton } from '@/design-system';
import type { Booking, BookingPayment } from '@/services/domain';
import { useFinalizePayment, usePaymentConfig } from '@/services/queries';
import { formatCharge } from './charge';
import { isAuthorisedStatus, type PayError } from './paymentMachine';
import { loadStripeOnce } from './stripeLoader';
import { statusToPayError, stripeErrorToPayError } from './stripeErrors';
import type { PaymentFlow } from './usePaymentFlow';
import styles from './PaymentSheet.module.css';

interface Props {
  flow: PaymentFlow;
  /** What is being paid (vehicle, dates…), shown at the top of the sheet. */
  summary?: ReactNode;
  /** Where Stripe brings the client back after a bank redirect (default: this page). */
  returnUrl?: string;
}

/**
 * The card step (P4), shared by every checkout: a sheet with Stripe's PaymentElement mounted on the
 * reservation's `clientSecret` (key from `GET /api/payments/config`), «Pré-autoriser», then
 * `POST /api/payments/finalize`. Also renders the leave guard while a reservation is unpaid.
 * The mock data source answers `provider: 'demo'`: the same sheet without a card form.
 */
export function PaymentSheet({ flow, summary, returnUrl }: Props) {
  const { state } = flow;
  const booking = state.booking;
  const payment = booking?.payment;
  const open = state.sheetOpen && !!booking && !!payment?.clientSecret;
  return (
    <>
      {open && booking && payment && (
        <OpenSheet flow={flow} booking={booking} payment={payment} summary={summary} returnUrl={returnUrl} />
      )}
      <LeaveGuard flow={flow} />
    </>
  );
}

interface OpenProps {
  flow: PaymentFlow;
  booking: Booking;
  payment: BookingPayment;
  summary?: ReactNode;
  returnUrl?: string;
}

function OpenSheet(props: OpenProps) {
  const { flow, booking, payment } = props;
  const config = usePaymentConfig();
  const amount = formatCharge(payment.amount ?? booking.payOnline, payment.currency ?? 'MAD');
  const shell = useSheetFrame(flow, amount);

  if (config.isPending) {
    return (
      <Sheet {...shell.sheet} footer={shell.footer(false)}>
        <Intro {...props} amount={amount} />
        <Skeleton height={180} radius={16} />
      </Sheet>
    );
  }
  if (config.isError || !config.data.configured || (config.data.provider === 'stripe' && !config.data.publishableKey)) {
    return (
      <Sheet
        {...shell.sheet}
        footer={
          <Button variant="ghost" onClick={() => void config.refetch()}>
            Réessayer
          </Button>
        }
      >
        <Intro {...props} amount={amount} />
        <Alert tone="error">
          Le paiement en ligne est momentanément indisponible. Votre réservation est conservée : réessayez dans un
          instant.
        </Alert>
      </Sheet>
    );
  }
  if (config.data.provider === 'demo') return <DemoStep {...props} amount={amount} />;
  return <StripeStep {...props} amount={amount} publishableKey={config.data.publishableKey ?? ''} />;
}

/** Sheet frame and footer shared by the steps. */
function useSheetFrame(flow: PaymentFlow, amount: string) {
  const busy = flow.state.phase === 'confirming' || flow.state.phase === 'finalizing';
  return {
    busy,
    sheet: {
      open: true,
      size: 'md' as const,
      eyebrow: 'Paiement sécurisé · Stripe',
      title: 'Pré-autorisez votre carte',
      onClose: () => flow.dispatch({ type: 'close' }),
    },
    footer: (ready: boolean, onPay?: () => void) => (
      <>
        <div className={styles.footSum}>
          <b className="t-display">{amount}</b>
          <span className="t-small t-muted">pré-autorisés, pas débités</span>
        </div>
        <Button onClick={onPay} disabled={!ready || !onPay} loading={busy}>
          {!busy && <Icon name="lock" size={18} strokeWidth={2} />}
          {busy ? 'Vérification…' : `Pré-autoriser ${amount}`}
        </Button>
      </>
    ),
  };
}

function Intro({ booking, payment, summary, amount }: OpenProps & { amount: string }) {
  const cur = (payment.currency ?? 'MAD').toUpperCase();
  return (
    <>
      {summary}
      <div className={styles.amount}>
        <span>Montant pré-autorisé aujourd'hui</span>
        <b className="t-display">{amount}</b>
      </div>
      {cur !== 'MAD' && (
        <p className={clsx('t-small t-muted', styles.fx)}>
          Votre carte est débitée en {cur}, au taux de Cardnd du moment : c’est ce montant exact qui est bloqué.
          {booking.payAtPickup ? ' Le solde à l’agence se règle en MAD.' : ''}
        </p>
      )}
    </>
  );
}

function Reassurance() {
  return (
    <Alert tone="ok" icon="lock" className={styles.mt14}>
      <b>Votre carte est pré-autorisée, pas débitée.</b> Le débit a lieu quand une agence confirme ; sinon la
      pré-autorisation est libérée.
    </Alert>
  );
}

function SheetError({ error }: { error: PayError | null }) {
  return error ? (
    <Alert tone="error" className={styles.mt14}>
      {error.message}
    </Alert>
  ) : null;
}

/** Finalize with the server, then paid. A finalize failure never blocks: Stripe holds the money, the webhook confirms. */
function useComplete(flow: PaymentFlow) {
  const finalize = useFinalizePayment();
  return async (paymentIntentId: string) => {
    flow.dispatch({ type: 'authorised' });
    const r = await finalize.mutateAsync(paymentIntentId).catch(() => null);
    if (r && !r.paid && r.status !== 'unknown') {
      flow.dispatch({ type: 'confirmFailed', error: statusToPayError(r.status) });
      return;
    }
    flow.dispatch({ type: 'finalized' });
  };
}

/* ── Stripe ─────────────────────────────────────────────────────────────── */

const APPEARANCE: Appearance = {
  theme: 'stripe',
  variables: {
    colorPrimary: '#0f4d32',
    colorText: '#0e1a14',
    colorTextSecondary: '#5c6962',
    colorDanger: '#8a1c12',
    borderRadius: '14px',
    fontFamily: 'Inter, ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif',
  },
};

type Loaded = { key: string; attempt: number; stripe: Stripe | null };

function StripeStep(props: OpenProps & { amount: string; publishableKey: string }) {
  const { flow, payment, publishableKey, amount } = props;
  const [attempt, setAttempt] = useState(0);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  useEffect(() => {
    let live = true;
    void loadStripeOnce(publishableKey).then((stripe) => {
      if (live) setLoaded({ key: publishableKey, attempt, stripe });
    });
    return () => {
      live = false;
    };
  }, [publishableKey, attempt]);
  const shell = useSheetFrame(flow, amount);
  const current = loaded && loaded.key === publishableKey && loaded.attempt === attempt ? loaded : null;

  if (!current || !current.stripe) {
    return (
      <Sheet
        {...shell.sheet}
        footer={
          current ? (
            <Button variant="ghost" onClick={() => setAttempt((a) => a + 1)}>
              Réessayer
            </Button>
          ) : (
            shell.footer(false)
          )
        }
      >
        <Intro {...props} />
        {current ? (
          <Alert tone="error">
            Le formulaire de paiement sécurisé n’a pas pu se charger (paiement indisponible). Vérifiez votre connexion,
            puis réessayez : votre réservation est conservée.
          </Alert>
        ) : (
          <Skeleton height={180} radius={16} />
        )}
      </Sheet>
    );
  }
  return (
    <Elements
      key={`${publishableKey}|${payment.clientSecret ?? ''}`}
      stripe={current.stripe}
      options={{ clientSecret: payment.clientSecret, locale: 'fr', appearance: APPEARANCE }}
    >
      <StripeForm {...props} />
    </Elements>
  );
}

function StripeForm(props: OpenProps & { amount: string }) {
  const { flow, amount, returnUrl } = props;
  const stripe = useStripe();
  const elements = useElements();
  const [ready, setReady] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const complete = useComplete(flow);
  const shell = useSheetFrame(flow, amount);

  const pay = async () => {
    if (!stripe || !elements || shell.busy) return;
    flow.dispatch({ type: 'confirm' });
    try {
      const { error, paymentIntent } = await stripe.confirmPayment({
        elements,
        redirect: 'if_required',
        confirmParams: { return_url: returnUrl ?? window.location.href },
      });
      if (error) {
        flow.dispatch({ type: 'confirmFailed', error: stripeErrorToPayError(error) });
        return;
      }
      if (paymentIntent && isAuthorisedStatus(paymentIntent.status)) await complete(paymentIntent.id);
      else flow.dispatch({ type: 'confirmFailed', error: statusToPayError(paymentIntent?.status) });
    } catch {
      flow.dispatch({ type: 'confirmFailed', error: stripeErrorToPayError({ type: 'api_connection_error' }) });
    }
  };

  return (
    <Sheet {...shell.sheet} footer={shell.footer(ready && !!stripe && !loadError, () => void pay())}>
      <Intro {...props} />
      <div className={styles.card} data-testid="stripe-payment-element">
        <PaymentElement
          options={{ layout: 'tabs' }}
          onReady={() => setReady(true)}
          onLoadError={() => setLoadError(true)}
        />
      </div>
      {loadError && (
        <Alert tone="error" className={styles.mt14}>
          Le formulaire de carte n’a pas pu se charger (paiement indisponible). Fermez cette fenêtre et réessayez dans
          un instant : votre réservation est conservée.
        </Alert>
      )}
      <SheetError error={flow.state.error} />
      <Reassurance />
      <p className={clsx('t-small t-muted', styles.mt10)}>
        Paiement traité par Stripe. Vos coordonnées bancaires ne transitent jamais par Cardnd.
      </p>
    </Sheet>
  );
}

/* ── Demo (mock data source) ────────────────────────────────────────────── */

function DemoStep(props: OpenProps & { amount: string }) {
  const { flow, payment, amount } = props;
  const complete = useComplete(flow);
  const shell = useSheetFrame(flow, amount);
  const pay = async () => {
    flow.dispatch({ type: 'confirm' });
    await new Promise((r) => setTimeout(r, 250));
    await complete(payment.paymentIntentId ?? '');
  };
  return (
    <Sheet {...shell.sheet} footer={shell.footer(true, () => void pay())}>
      <Intro {...props} />
      <div className={styles.demo} role="note">
        <span className={styles.demoIc}>
          <Icon name="creditCard" size={20} strokeWidth={1.9} />
        </span>
        <span className={styles.demoText}>
          <b>Mode démonstration</b>
          <span>Aucune carte n’est demandée ni débitée : le formulaire Stripe s’affiche ici avec le vrai serveur.</span>
        </span>
      </div>
      <SheetError error={flow.state.error} />
      <Reassurance />
    </Sheet>
  );
}

/* ── Leave guard (PAY-10) ───────────────────────────────────────────────── */

function LeaveGuard({ flow }: { flow: PaymentFlow }) {
  const b = flow.blocker;
  if (b.state !== 'blocked') return null;
  return (
    <Sheet
      open
      size="sm"
      eyebrow="Paiement en attente"
      title="Quitter sans payer ?"
      onClose={() => b.reset()}
      footer={
        <>
          <Button variant="ghost" onClick={() => b.proceed()}>
            Quitter
          </Button>
          <Button onClick={() => b.reset()}>Rester</Button>
        </>
      }
    >
      <p className="t-small">
        Votre réservation est enregistrée mais pas encore pré-autorisée : aucune agence ne la reçoit tant que la carte
        n’est pas validée. Vous la retrouverez pendant un temps limité dans Mes voyages, onglet « À payer ».
      </p>
    </Sheet>
  );
}
