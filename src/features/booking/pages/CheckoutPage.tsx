import { zodResolver } from '@hookform/resolvers/zod';
import clsx from 'clsx';
import { useEffect, useMemo, useState } from 'react';
import { useForm, useWatch, type FieldErrors } from 'react-hook-form';
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router';
import { paths, resultsUrl, searchToParams, vehicleUrl, withRedirect } from '@/app/paths';
import { StickyActionBar } from '@/app/shell/StickyActionBar';
import { useFormat, usePreferences } from '@/app/state/preferences';
import { PaymentSheet, toPayError, usePaymentFlow } from '@/components/payment';
import { Seo } from '@/components/seo/Seo';
import { Alert, Button, ButtonLink, EmptyState, Icon, Skeleton } from '@/design-system';
import { cityShort, listedCity } from '@/features/vehicles/components/labels';
import { SignInSheet } from '@/features/vehicles/components/vehicle/reserve/SignInSheet';
import { useUrlVehicleSearch } from '@/features/vehicles/components/vehicle/useUrlVehicleSearch';
import { ns, useT } from '@/i18n';
import { ApiError } from '@/services';
import { track } from '@/services/analytics';
import type { CouponCheck, User, Vehicle, VehicleBookingInput, VehicleSearch } from '@/services/domain';
import {
  useBestCoupon,
  useCreateVehicleBooking,
  usePlatformConfig,
  useRefundPolicy,
  useSession,
  useVehicle,
  useVehicleQuote,
} from '@/services/queries';
import { promoStorage } from '@/app/shell/promos/promoRules';
import {
  checkoutSchema,
  DRIVER_FIELDS,
  driverDefaults,
  toDriver,
  type CheckoutValues,
} from '../components/checkout/checkoutForm';
import { todayCharge } from '../components/checkout/charge';
import { CheckoutSummary } from '../components/checkout/CheckoutSummary';
import { couponToSend, isReferral } from '../components/checkout/coupon';
import { CouponField } from '../components/checkout/CouponField';
import { DriverSection } from '../components/checkout/DriverSection';
import { PaymentSection } from '../components/checkout/PaymentSection';
import { PaySummary } from '../components/checkout/PaySummary';
import { TripSection } from '../components/checkout/TripSection';
import { ResumePayment } from '../components/resume/ResumePayment';
import { StepsBar } from '../components/StepsBar';
import { useBookingOpenUntil } from '@/features/vehicles/useBookingWindow';
import { beyondWindow } from '@/lib/bookingWindow';
import { messages } from '../i18n';
import styles from './CheckoutPage.module.css';

const FORM_ID = 'checkout-form';

/**
 * «Réservation & paiement» (screens 06 signed in, 07 guest). `?resume=<reservationId>` opens the payment of an
 * unpaid reservation instead (cart resume, linked from Mes voyages).
 */
export default function CheckoutPage() {
  const { carId = '' } = useParams();
  const [params] = useSearchParams();
  const resumeId = params.get('resume');
  const { search, apply } = useUrlVehicleSearch();
  const vehicle = useVehicle(carId);
  const session = useSession();
  const t = useT(messages);
  const tc = useT(ns.common);
  const seo = <Seo title={t('seo.checkout')} path={paths.checkout(carId)} noindex />;

  if (vehicle.isPending || session.isPending)
    return (
      <>
        {seo}
        <CheckoutSkeleton />
      </>
    );
  if (vehicle.isError) {
    const gone = vehicle.error instanceof ApiError && vehicle.error.code === 'not_found';
    return (
      <div className={clsx('l-wrap m-page', styles.state)}>
        {seo}
        {gone ? (
          <EmptyState
            icon="car"
            title={t('gone.title')}
            actions={<ButtonLink to={resultsUrl(search)}>{t('gone.cta')}</ButtonLink>}
          >
            {t('gone.text')}
          </EmptyState>
        ) : (
          <EmptyState
            icon="alert"
            title={t('prepare.error')}
            actions={<Button onClick={() => void vehicle.refetch()}>{tc('retry')}</Button>}
          >
            {t('checkConnection')}
          </EmptyState>
        )}
      </div>
    );
  }
  return (
    <>
      {seo}
      {resumeId ? (
        <ResumePayment
          key={resumeId}
          vehicle={vehicle.data}
          reservationId={resumeId}
          user={session.data ?? null}
          search={search}
        />
      ) : (
        <CheckoutView vehicle={vehicle.data} user={session.data ?? null} search={search} apply={apply} />
      )}
    </>
  );
}

interface ViewProps {
  vehicle: Vehicle;
  user: User | null;
  search: VehicleSearch;
  apply: (patch: Partial<VehicleSearch>) => void;
}

/** Same reservation inputs (Decision 8) → «Pré-autoriser» again reuses its payment. */
const bookingKey = (i: VehicleBookingInput) =>
  JSON.stringify([
    i.vehicleId,
    i.search.start,
    i.search.end,
    i.search.pickupTime,
    i.search.returnTime,
    i.delivery.enabled ? i.delivery.address : '',
    i.coupon ?? '',
    i.currency ?? 'MAD',
  ]);

function CheckoutView({ vehicle, user, search, apply }: ViewProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const f = useFormat();
  const t = useT(messages);
  // Booking window (2026-12-27): a pickup past the last bookable day (an old link, a stored search) is refused
  // here with its reason instead of after the server call.
  const te = useT(ns.errors);
  const openUntil = useBookingOpenUntil();
  const tooFar = beyondWindow(search.start, openUntil);
  const tc = useT(ns.common);
  const tp = useT(ns.payment);
  const { currency } = usePreferences();
  const [coupon, setCoupon] = useState<CouponCheck | null>(null);
  // A Cardnd referral code (« 50 MAD offerts ») is priced by the server quote: the total shown already has it. The
  // `/best` code (welcome offer or reward, v1.1) is applied by default by `CouponBox`; the friend code of a shared
  // link goes with it so the friend is rewarded.
  const referralCode = isReferral(coupon) ? coupon.code : '';
  const quoteQ = useVehicleQuote(vehicle.id, search, true, currency, referralCode);
  const quote = quoteQ.data;
  const referralOn = usePlatformConfig().data?.referralCoupon?.enabled === true;
  const [friendCode] = useState(() => promoStorage.friendCode() ?? '');
  const best = useBestCoupon('vehicle', friendCode, referralOn && !!user).data;
  // PR-09: the delivery option shows the quoted fee (`rentalType=delivery`), also while pickup is chosen; when
  // delivery is chosen this is the page's own quote (same key).
  const deliverySearch = useMemo(() => ({ ...search, delivery: true }), [search]);
  const deliveryFee = useVehicleQuote(vehicle.id, deliverySearch, true, currency).data?.deliveryFee;
  const refund = useRefundPolicy(search.start, search.pickupTime).data;
  const create = useCreateVehicleBooking();
  const [editing, setEditing] = useState(false);
  const [signIn, setSignIn] = useState(false);
  // The city the vehicle page named (`listedCity`, Decision 118).
  const city = cityShort(listedCity(vehicle, search.city));
  const here = location.pathname + location.search;

  const flow = usePaymentFlow({
    onPaid: (b) => navigate(paths.confirmation(b.id), { replace: true }),
  });

  const resolver = useMemo(() => zodResolver(checkoutSchema(search.delivery)), [search.delivery]);
  const form = useForm<CheckoutValues>({ resolver, defaultValues: driverDefaults(user) });
  const { register, control, handleSubmit, formState, setError, reset } = form;
  const [licence, terms] = useWatch({ control, name: ['licenceYears', 'terms'] });
  const blocked = licence === 'lt2' || !terms;

  // The Cardnd code's amount is the quote's (v1.1: capped so the card still holds the online minimum, may be under
  // 50): null until the quote asked with this code answers, never an assumed 50.
  const quoteCoupon = quoteQ.isPlaceholderData ? undefined : quote?.coupon;
  const couponMad = referralCode && quoteCoupon?.ok && quoteCoupon.code === referralCode ? quoteCoupon.amountMad : null;
  // The offered code's quote (the same request as the page's while it is applied, so cached): its figure names
  // « Utiliser … (−X) » once removed.
  const offerQuote = useVehicleQuote(vehicle.id, search, !!best, currency, best?.code ?? '').data?.coupon;
  const offerMad = offerQuote?.ok ? offerQuote.amountMad : undefined;

  // The server refused the referral code for these dates (minimum, commission, not a first booking): it is not
  // applied (nothing sent, the quote has no discount) and the field says why. A pre-applied code the client never
  // typed leaves the field empty.
  const refused = referralCode && quoteCoupon && !quoteCoupon.ok ? quoteCoupon.message : '';
  const applied = refused ? null : coupon;
  useEffect(() => {
    if (!refused) return;
    if (best && referralCode === best.code) form.setValue('coupon', '');
    setError('coupon', { message: refused });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per refusal
  }, [refused, setError]);

  // Signed in from the sheet: the account fills what the driver has not typed (H7: typed values stay).
  const userId = user?.id;
  useEffect(() => {
    if (userId && user) reset(driverDefaults(user), { keepDirtyValues: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per account
  }, [userId]);

  const busy = create.isPending || flow.state.phase === 'creating' || flow.state.phase === 'confirming';

  const submit = handleSubmit(
    (v) => {
      // Decision 3: the reservation is made signed in (the amount is the server's, the cart is the client's).
      if (tooFar) return;
      if (!user) {
        setSignIn(true);
        return;
      }
      const c = couponToSend(v.coupon, applied);
      if (c.error) {
        setError('coupon', { message: c.error }, { shouldFocus: true });
        return;
      }
      const input: VehicleBookingInput = {
        vehicleId: vehicle.id,
        search,
        delivery: { enabled: search.delivery, address: search.delivery ? v.address.trim() : '' },
        driver: toDriver(v),
        coupon: c.code,
        currency,
      };
      const key = bookingKey(input);
      const action = flow.submit(key);
      if (action === 'busy') return;
      // InitiateCheckout once per valid «Pré-autoriser» (Decision 18), with the server quote.
      track('InitiateCheckout', {
        value: quote?.total ?? 0,
        currency: 'MAD',
        content_ids: [vehicle.id],
        content_type: 'product',
        num_items: 1,
      });
      if (action === 'reopen') return;
      create.mutate(input, {
        onSuccess: (b) => flow.created(key, b),
        onError: (e) => flow.failed(toPayError(e)),
      });
    },
    (errors: FieldErrors<CheckoutValues>) => {
      // A signed-in driver summary hides the fields: open the form so the errors are visible.
      if (DRIVER_FIELDS.some((f) => errors[f])) setEditing(true);
    },
  );

  const pageError = !flow.state.sheetOpen ? flow.state.error : null;
  const windowError = tooFar && (
    <Alert tone="error" className={styles.payError}>
      {te('tooFarAhead', { date: `${openUntil.slice(8, 10)}/${openUntil.slice(5, 7)}/${openUntil.slice(0, 4)}` })}
    </Alert>
  );
  const payError = windowError || (pageError && (
    <Alert tone="error" className={styles.payError}>
      {pageError.message}
      {create.error instanceof ApiError && create.error.code === 'unauthorized' && (
        <>
          {' '}
          <Button variant="ghost" size="sm" className={styles.inlineBtn} onClick={() => setSignIn(true)}>
            {tc('signIn')}
          </Button>
        </>
      )}
    </Alert>
  ));

  const today = quote ? todayCharge(quote, currency, f) : '';
  const reservationId = flow.state.booking?.id;
  const returnUrl = reservationId
    ? `${window.location.origin}${paths.checkout(vehicle.id)}?${searchToParams(search, { resume: reservationId })}`
    : undefined;

  return (
    <div className="l-wrap m-page">
      <StepsBar current={1} />
      <div className={styles.pageHd}>
        <div>
          <h1 className="t-display">
            {t.rich('checkout.title', { serif: (c) => <span className={clsx('t-serif', styles.serif)}>{c}</span> })}
          </h1>
          <p className="t-lead">{t('checkout.lead')}</p>
        </div>
      </div>

      <div className={styles.co}>
        <form id={FORM_ID} className={styles.main} noValidate onSubmit={(e) => void submit(e)}>
          {!user && (
            <div className={styles.guestBox}>
              <div>
                <b>{t('guest.title')}</b>
                <span>{t('guest.text')}</span>
              </div>
              <div className={styles.guestActs}>
                <Button variant="lime" size="sm" onClick={() => setSignIn(true)}>
                  {tc('signIn')}
                </Button>
                <ButtonLink size="sm" className={styles.guestGo} to={withRedirect(paths.register, here)}>
                  {tc('signUp')}
                </ButtonLink>
              </div>
            </div>
          )}

          <TripSection
            vehicle={vehicle}
            search={search}
            city={city}
            deliveryFee={deliveryFee}
            onDelivery={(delivery) => apply({ delivery })}
            onEditDates={() => navigate(vehicleUrl(vehicle.id, search))}
            address={register('address')}
            addressError={formState.errors.address?.message}
          />
          <DriverSection form={form} user={user} editing={editing} onEdit={() => setEditing(true)} />
          <PaymentSection
            quote={quote}
            refund={refund}
            couponField={
              <CouponField
                form={form}
                applied={applied}
                onApplied={setCoupon}
                offer={best}
                appliedAmountMad={referralCode ? couponMad : undefined}
                offerAmountMad={offerMad}
              />
            }
            error={payError}
            payButton={
              <Button type="submit" block className={styles.payGo} disabled={blocked || !quote} loading={busy}>
                {!busy && <Icon name="lock" size={18} strokeWidth={2} />}
                {today ? tp('submit', { amount: today }) : t('pay.cta')}
              </Button>
            }
          />
        </form>

        <aside className={styles.sum} aria-label={t('summary.label')}>
          <CheckoutSummary
            vehicle={vehicle}
            city={city}
            quote={quote}
            quoteError={quoteQ.isError}
            onRetry={() => void quoteQ.refetch()}
          />
        </aside>
      </div>

      <StickyActionBar
        amount={today || '—'}
        caption={t('sticky.caption')}
        action={
          <Button type="submit" form={FORM_ID} disabled={blocked || !quote} loading={busy}>
            {!busy && <Icon name="lock" size={17} strokeWidth={2} />}
            {t('pay.cta')}
          </Button>
        }
      />

      <PaymentSheet
        flow={flow}
        returnUrl={returnUrl}
        summary={
          <PaySummary
            vehicle={vehicle}
            line={`${f.range(search.start, search.end)} · ${search.pickupTime} → ${search.returnTime} · ${city}`}
          />
        }
      />
      {signIn && <SignInSheet redirectTo={here} onClose={() => setSignIn(false)} onSignedIn={() => setSignIn(false)} />}
    </div>
  );
}

function CheckoutSkeleton() {
  const t = useT(messages);
  return (
    <div className="l-wrap" aria-busy="true" aria-label={t('checkout.loading')}>
      <div className={styles.skSteps}>
        <Skeleton width={420} height={24} radius={999} />
      </div>
      <div className={styles.pageHd}>
        <Skeleton width="min(620px, 90%)" height={56} radius={14} />
      </div>
      <div className={styles.co}>
        <div className={styles.main}>
          <Skeleton height={280} radius={30} />
          <Skeleton height={320} radius={30} />
        </div>
        <div className={styles.sum}>
          <Skeleton height={430} radius={30} />
        </div>
      </div>
    </div>
  );
}
