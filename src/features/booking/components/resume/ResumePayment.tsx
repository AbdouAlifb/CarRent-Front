import clsx from 'clsx';
import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router';
import { paths, vehicleUrl } from '@/app/paths';
import { useMoney, usePreferences } from '@/app/state/preferences';
import { PaymentSheet, toPayError, usePaymentFlow } from '@/components/payment';
import { PriceRow } from '@/components/pricing/PriceLines';
import { Alert, Button, ButtonLink, EmptyState, Icon, Skeleton } from '@/design-system';
import { cityShort } from '@/features/vehicles/components/labels';
import { SignInSheet } from '@/features/vehicles/components/vehicle/reserve/SignInSheet';
import { formatDayShort, formatDays, formatRange } from '@/lib/format';
import { ApiError } from '@/services';
import type { Booking, User, Vehicle, VehicleSearch } from '@/services/domain';
import { useFinalizePayment, useReservation, useResumePayment } from '@/services/queries';
import { CheckoutSection, Panel } from '../CheckoutSection';
import { PaySummary } from '../checkout/PaySummary';
import { StepsBar } from '../StepsBar';
import pageStyles from '../../pages/CheckoutPage.module.css';
import styles from './ResumePayment.module.css';

interface Props {
  vehicle: Vehicle;
  reservationId: string;
  user: User | null;
  search: VehicleSearch;
}

/**
 * Cart resume (PAY-11): `/pages/booking-detail/:carId?resume=<reservationId>` asks the server to re-open the
 * payment of that unpaid reservation (`resume-payment`, with the chosen currency) and opens the card step.
 * After a bank redirect, Stripe comes back here with `payment_intent` and `redirect_status`.
 */
export function ResumePayment({ vehicle, reservationId, user, search }: Props) {
  const location = useLocation();
  const [signIn, setSignIn] = useState(false);
  if (!user) {
    return (
      <div className={clsx('l-wrap m-page', pageStyles.state)}>
        <EmptyState
          icon="lock"
          title="Connectez-vous pour payer cette réservation"
          actions={<Button onClick={() => setSignIn(true)}>Se connecter</Button>}
        >
          Votre réservation est rattachée à votre compte : connectez-vous pour la retrouver et la payer.
        </EmptyState>
        {signIn && (
          <SignInSheet
            redirectTo={location.pathname + location.search}
            onClose={() => setSignIn(false)}
            onSignedIn={() => setSignIn(false)}
          />
        )}
      </div>
    );
  }
  return <ResumeView vehicle={vehicle} reservationId={reservationId} search={search} />;
}

function ResumeView({ vehicle, reservationId, search }: Omit<Props, 'user'>) {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const reservation = useReservation(reservationId);

  if (reservation.isPending) return <ResumeSkeleton />;
  if (reservation.isError) {
    const gone = reservation.error instanceof ApiError && reservation.error.code === 'not_found';
    return (
      <div className={clsx('l-wrap m-page', pageStyles.state)}>
        <EmptyState
          icon={gone ? 'search' : 'alert'}
          title={gone ? 'Réservation introuvable' : 'Impossible d’afficher votre réservation'}
          actions={
            gone ? (
              <ButtonLink to={paths.trips}>Voir mes voyages</ButtonLink>
            ) : (
              <Button onClick={() => void reservation.refetch()}>Réessayer</Button>
            )
          }
        >
          {gone
            ? 'Elle a peut-être été retirée ou a expiré. Retrouvez vos réservations dans « Mes voyages ».'
            : 'Vérifiez votre connexion, puis réessayez.'}
        </EmptyState>
      </div>
    );
  }
  return (
    <Resume
      vehicle={vehicle}
      booking={reservation.data}
      search={search}
      returned={params.get('payment_intent')}
      redirectStatus={params.get('redirect_status')}
      onDone={(id) => navigate(paths.confirmation(id), { replace: true })}
    />
  );
}

function Resume({
  vehicle,
  booking,
  search,
  returned,
  redirectStatus,
  onDone,
}: {
  vehicle: Vehicle;
  booking: Booking;
  search: VehicleSearch;
  returned: string | null;
  redirectStatus: string | null;
  onDone: (reservationId: string) => void;
}) {
  const money = useMoney();
  const { currency } = usePreferences();
  const resume = useResumePayment();
  const finalize = useFinalizePayment();
  const flow = usePaymentFlow({ onPaid: (b) => onDone(b.id) });
  const key = `resume:${booking.id}`;
  const city = cityShort(booking.city || search.city);
  // Back from the bank without an authorisation: say so until the client tries again.
  const returnError =
    returned && redirectStatus !== 'succeeded' && flow.state.phase === 'idle' && !flow.state.booking
      ? 'La vérification de votre banque n’a pas abouti. Réessayez ou utilisez une autre carte.'
      : null;

  const start = () => {
    if (flow.submit(key) !== 'create') return;
    resume.mutate(
      { reservationId: booking.id, currency },
      {
        onSuccess: (payment) => flow.created(key, { ...booking, payment }),
        onError: (e) => flow.failed(toPayError(e)),
      },
    );
  };

  // The link from Mes voyages means «pay now»: open the card step once; after a bank redirect, finalize instead.
  const once = useRef(false);
  useEffect(() => {
    if (once.current) return;
    once.current = true;
    if (returned && redirectStatus === 'succeeded') {
      void finalize
        .mutateAsync(returned)
        .catch(() => null)
        .then(() => onDone(booking.id));
      return;
    }
    if (returned) return;
    start();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, on arrival
  }, []);

  const error = (!flow.state.sheetOpen && flow.state.error?.message) || returnError;
  const serverCode = resume.error instanceof ApiError ? resume.error.details.serverCode : undefined;
  const rebook = serverCode && serverCode !== 'RATE_UNAVAILABLE' && serverCode !== 'ALREADY_PAID';
  const busy = resume.isPending || finalize.isPending;
  const rebookSearch: VehicleSearch = {
    ...search,
    start: booking.start,
    end: booking.end,
    pickupTime: booking.pickupTime || search.pickupTime,
    returnTime: booking.returnTime || search.returnTime,
  };

  return (
    <div className="l-wrap m-page">
      <StepsBar current={1} />
      <div className={pageStyles.pageHd}>
        <div>
          <h1 className="t-display">
            Finalisez votre <span className={clsx('t-serif', pageStyles.serif)}>paiement.</span>
          </h1>
          <p className="t-lead">
            Votre réservation est enregistrée : pré-autorisez votre carte pour l’envoyer aux agences.
          </p>
        </div>
      </div>
      <div className={pageStyles.co}>
        <div className={pageStyles.main}>
          <CheckoutSection n={1} title="Votre réservation">
            <div className={styles.when}>
              <div>
                <span className={clsx('t-mono', styles.lbl)}>DÉPART</span>
                <b>
                  {formatDayShort(booking.start)} · {booking.pickupTime}
                </b>
              </div>
              <span className="t-muted">
                <Icon name="arrowRight" size={18} strokeWidth={2} />
              </span>
              <div>
                <span className={clsx('t-mono', styles.lbl)}>RETOUR</span>
                <b>
                  {formatDayShort(booking.end)} · {booking.returnTime}
                </b>
              </div>
            </div>
            {booking.place && <p className="t-small t-muted">{booking.place}</p>}
          </CheckoutSection>
          <CheckoutSection n={2} title="Paiement">
            <Alert tone="ok" icon="lock">
              <b>Votre carte est pré-autorisée, pas débitée.</b> Le débit a lieu quand une agence confirme ; sinon la
              pré-autorisation est libérée.
            </Alert>
            {error && (
              <Alert tone="error" className={styles.mt12}>
                {error}
              </Alert>
            )}
            <div className={styles.actions}>
              {rebook ? (
                <ButtonLink to={vehicleUrl(vehicle.id, rebookSearch)} block>
                  Réserver à nouveau
                  <Icon name="arrowRight" size={18} strokeWidth={2.2} />
                </ButtonLink>
              ) : serverCode === 'ALREADY_PAID' ? (
                <ButtonLink to={paths.trips} block>
                  Voir mes voyages
                </ButtonLink>
              ) : (
                <Button block onClick={start} loading={busy}>
                  {!busy && <Icon name="lock" size={18} strokeWidth={2} />}
                  Pré-autoriser {money(booking.payOnline)}
                </Button>
              )}
            </div>
          </CheckoutSection>
        </div>
        <aside className={pageStyles.sum} aria-label="Récapitulatif">
          <Panel>
            <PaySummary vehicle={vehicle} line={`${city} · ${formatRange(booking.start, booking.end)}`} />
            <div className={styles.lines}>
              <PriceRow label="Durée" value={formatDays(booking.days)} />
              <PriceRow label="Total de la location" value={money(booking.total)} />
              <PriceRow label="Aujourd'hui (pré-autorisé)" value={money(booking.payOnline)} />
              {(booking.payAtPickup ?? 0) > 0 && (
                <PriceRow label="À l'agence, en espèces" value={money(booking.payAtPickup ?? 0)} />
              )}
            </div>
          </Panel>
        </aside>
      </div>
      <PaymentSheet
        flow={flow}
        returnUrl={window.location.href.replace(
          /[?&](payment_intent|payment_intent_client_secret|redirect_status)=[^&]*/g,
          '',
        )}
        summary={
          <PaySummary
            vehicle={vehicle}
            line={`${formatRange(booking.start, booking.end)} · ${booking.pickupTime} → ${booking.returnTime} · ${city}`}
          />
        }
      />
    </div>
  );
}

function ResumeSkeleton() {
  return (
    <div className="l-wrap" aria-busy="true" aria-label="Chargement de votre réservation">
      <div className={pageStyles.pageHd}>
        <Skeleton width="min(620px, 90%)" height={56} radius={14} />
      </div>
      <div className={pageStyles.co}>
        <div className={pageStyles.main}>
          <Skeleton height={160} radius={30} />
          <Skeleton height={220} radius={30} />
        </div>
        <div className={pageStyles.sum}>
          <Skeleton height={300} radius={30} />
        </div>
      </div>
    </div>
  );
}
