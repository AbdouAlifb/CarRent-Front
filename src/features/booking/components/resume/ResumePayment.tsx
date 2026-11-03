import clsx from 'clsx';
import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router';
import { paths, vehicleUrl } from '@/app/paths';
import { useFormat, useMoney, usePreferences } from '@/app/state/preferences';
import { PaymentSheet, toPayError, usePaymentFlow } from '@/components/payment';
import { PriceRow } from '@/components/pricing/PriceLines';
import { Alert, Button, ButtonLink, EmptyState, Icon, Skeleton } from '@/design-system';
import { cityShort } from '@/features/vehicles/components/labels';
import { SignInSheet } from '@/features/vehicles/components/vehicle/reserve/SignInSheet';
import { ns, useT } from '@/i18n';
import { ApiError } from '@/services';
import type { Booking, User, Vehicle, VehicleSearch } from '@/services/domain';
import { useFinalizePayment, useReservation, useResumePayment } from '@/services/queries';
import { CheckoutSection, Panel } from '../CheckoutSection';
import { PaySummary } from '../checkout/PaySummary';
import { messages } from '../../i18n';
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
  const t = useT(messages);
  const tc = useT(ns.common);
  if (!user) {
    return (
      <div className={clsx('l-wrap m-page', pageStyles.state)}>
        <EmptyState
          icon="lock"
          title={t('resume.signIn.title')}
          actions={<Button onClick={() => setSignIn(true)}>{tc('signIn')}</Button>}
        >
          {t('resume.signIn.text')}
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
  const t = useT(messages);
  const tc = useT(ns.common);

  if (reservation.isPending) return <ResumeSkeleton />;
  if (reservation.isError) {
    const gone = reservation.error instanceof ApiError && reservation.error.code === 'not_found';
    return (
      <div className={clsx('l-wrap m-page', pageStyles.state)}>
        <EmptyState
          icon={gone ? 'search' : 'alert'}
          title={gone ? t('booking.missing') : t('booking.error')}
          actions={
            gone ? (
              <ButtonLink to={paths.trips}>{t('trips.see')}</ButtonLink>
            ) : (
              <Button onClick={() => void reservation.refetch()}>{tc('retry')}</Button>
            )
          }
        >
          {gone ? t('resume.gone') : t('checkConnection')}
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
  const f = useFormat();
  const t = useT(messages);
  const tp = useT(ns.payment);
  const { currency } = usePreferences();
  const resume = useResumePayment();
  const finalize = useFinalizePayment();
  const flow = usePaymentFlow({ onPaid: (b) => onDone(b.id) });
  const key = `resume:${booking.id}`;
  const city = cityShort(booking.city || search.city);
  // Back from the bank without an authorisation: say so until the client tries again.
  const returnError =
    returned && redirectStatus !== 'succeeded' && flow.state.phase === 'idle' && !flow.state.booking
      ? t('resume.bankFailed')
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
            {t.rich('resume.title', { serif: (c) => <span className={clsx('t-serif', pageStyles.serif)}>{c}</span> })}
          </h1>
          <p className="t-lead">{t('resume.lead')}</p>
        </div>
      </div>
      <div className={pageStyles.co}>
        <div className={pageStyles.main}>
          <CheckoutSection n={1} title={t('resume.booking')}>
            <div className={styles.when}>
              <div>
                <span className={clsx('t-mono', styles.lbl)}>{t('when.pickup')}</span>
                <b>
                  {f.dayShort(booking.start)} · {booking.pickupTime}
                </b>
              </div>
              <span className="t-muted">
                <Icon name="arrowRight" size={18} strokeWidth={2} />
              </span>
              <div>
                <span className={clsx('t-mono', styles.lbl)}>{t('when.return')}</span>
                <b>
                  {f.dayShort(booking.end)} · {booking.returnTime}
                </b>
              </div>
            </div>
            {booking.place && <p className="t-small t-muted">{booking.place}</p>}
          </CheckoutSection>
          <CheckoutSection n={2} title={t('payment.title')}>
            <Alert tone="ok" icon="lock">
              {tp.rich('reassurance', { b: (c) => <b>{c}</b> })}
            </Alert>
            {error && (
              <Alert tone="error" className={styles.mt12}>
                {error}
              </Alert>
            )}
            <div className={styles.actions}>
              {rebook ? (
                <ButtonLink to={vehicleUrl(vehicle.id, rebookSearch)} block>
                  {t('resume.rebook')}
                  <Icon name="arrowRight" size={18} strokeWidth={2.2} />
                </ButtonLink>
              ) : serverCode === 'ALREADY_PAID' ? (
                <ButtonLink to={paths.trips} block>
                  {t('trips.see')}
                </ButtonLink>
              ) : (
                <Button block onClick={start} loading={busy}>
                  {!busy && <Icon name="lock" size={18} strokeWidth={2} />}
                  {tp.rich('submit', { amount: money(booking.payOnline) })}
                </Button>
              )}
            </div>
          </CheckoutSection>
        </div>
        <aside className={pageStyles.sum} aria-label={t('summary.label')}>
          <Panel>
            <PaySummary vehicle={vehicle} line={`${city} · ${f.range(booking.start, booking.end)}`} />
            <div className={styles.lines}>
              <PriceRow label={t('fact.duration')} value={f.days(booking.days)} />
              <PriceRow label={t('fact.total')} value={money(booking.total)} />
              <PriceRow label={t('summary.today')} value={money(booking.payOnline)} />
              {(booking.payAtPickup ?? 0) > 0 && (
                <PriceRow label={t('summary.atAgency')} value={money(booking.payAtPickup ?? 0)} />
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
            line={`${f.range(booking.start, booking.end)} · ${booking.pickupTime} → ${booking.returnTime} · ${city}`}
          />
        }
      />
    </div>
  );
}

function ResumeSkeleton() {
  const t = useT(messages);
  return (
    <div className="l-wrap" aria-busy="true" aria-label={t('booking.loading')}>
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
