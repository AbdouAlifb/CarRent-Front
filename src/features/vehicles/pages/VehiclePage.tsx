import clsx from 'clsx';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { paths, resultsUrl, searchToParams } from '@/app/paths';
import { useShell } from '@/app/shell/ShellContext';
import { StickyActionBar } from '@/app/shell/StickyActionBar';
import { useFormat, useMoney, usePreferences } from '@/app/state/preferences';
import { FavouriteButton } from '@/components/favourites/FavouriteButton';
import { Seo } from '@/components/seo/Seo';
import { Button, ButtonLink, EmptyState, Icon, Pill, Skeleton, useToast } from '@/design-system';
import { ns, useT } from '@/i18n';
import { prerenderToday, today, toISODate } from '@/lib/clock';
import { useHydrated } from '@/lib/hooks/useHydrated';
import { billableDays } from '@/lib/rental';
import { ApiError } from '@/services';
import { track } from '@/services/analytics';
import type { Vehicle, VehicleSearch } from '@/services/domain';
import { useAvailability, usePlatformConfig, useSession, useVehicle, useVehicleQuote } from '@/services/queries';
import { cityShort, listedCity } from '../components/labels';
import { BookingCard } from '../components/vehicle/BookingCard';
import { useSearchLinks } from '../searchLinks';
import { longStayOffered } from '../components/vehicle/longStay';
import { AlternativesSheet } from '../components/vehicle/reserve/AlternativesSheet';
import {
  earliestSlotToday,
  firstOpenSlot,
  isPastSlot,
  minStayDays,
  minStayMessage,
} from '../components/vehicle/reserve/reserveRules';
import { SignInSheet } from '../components/vehicle/reserve/SignInSheet';
import { TimeConfirmSheet } from '../components/vehicle/reserve/TimeConfirmSheet';
import { useUrlVehicleSearch } from '../components/vehicle/useUrlVehicleSearch';
import { VehicleGallery } from '../components/vehicle/VehicleGallery';
import { vehicleJsonLd } from '../components/vehicle/vehicleSeo';
import {
  AgencySection,
  IncludedSection,
  PoliciesSection,
  ReviewsSection,
  SimilarSection,
} from '../components/vehicle/VehicleSections';
import { messages } from '../i18n';
import { useBookingOpenUntil } from '../useBookingWindow';
import { beyondWindow, resolveOpenUntil, shortDay } from '@/lib/bookingWindow';
import styles from './VehiclePage.module.css';

/** Vehicle page (screen 05): gallery, specs, sticky booking card, inclusions, agency, policies, reviews, similar models. */
export default function VehiclePage() {
  const { id = '' } = useParams();
  const { search, apply } = useUrlVehicleSearch();
  const vehicle = useVehicle(id);
  const v = vehicle.data;
  const t = useT(messages);
  const tc = useT(ns.common);

  const actions = useMemo(() => (v ? <FavouriteButton id={v.id} name={v.name} look="icon" /> : undefined), [v]);
  useShell({ title: v?.name, actions });

  if (vehicle.isPending) return <VehiclePageSkeleton />;
  if (vehicle.isError) {
    const gone = vehicle.error instanceof ApiError && vehicle.error.code === 'not_found';
    return (
      <div className={clsx('l-wrap m-page', styles.state)}>
        {/* No soft 404: a missing vehicle or a failed load is never indexed (Decision 108). */}
        <Seo title={t(gone ? 'vehicle.gone.title' : 'vehicle.error.title')} noindex />
        {gone ? (
          <EmptyState
            icon="car"
            title={t('vehicle.gone.title')}
            actions={<ButtonLink to={resultsUrl(search)}>{t('vehicle.gone.cta')}</ButtonLink>}
          >
            {t.rich('vehicle.gone.text', { city: cityShort(search.city) })}
          </EmptyState>
        ) : (
          <EmptyState
            icon="alert"
            title={t('vehicle.error.title')}
            actions={<Button onClick={() => void vehicle.refetch()}>{tc('retry')}</Button>}
          >
            {t('checkConnection')}
          </EmptyState>
        )}
      </div>
    );
  }
  // Keyed by vehicle: an alternative opened from the sheet starts a fresh reserve flow.
  return <VehicleView key={vehicle.data.id} vehicle={vehicle.data} search={search} apply={apply} />;
}

function VehicleView({
  vehicle: v,
  search,
  apply,
}: {
  vehicle: Vehicle;
  search: VehicleSearch;
  apply: (patch: Partial<VehicleSearch>) => void;
}) {
  const navigate = useNavigate();
  const toast = useToast();
  const money = useMoney();
  const { currency } = usePreferences();
  const f = useFormat();
  const t = useT(messages);
  const session = useSession();
  const config = usePlatformConfig().data;
  const [pendingStart, setPendingStart] = useState<string | null>(null);
  // Not while a prerendered page hydrates: its search is still the build day's, replaced by the visitor's right
  // after (Decision 118); a quote or availability for those dates would be a wasted call (or a 400 in the past).
  const hydrated = useHydrated();
  // The breadcrumb links to the canonical city (and category) pages until the search is settled (Decision 133).
  const links = useSearchLinks();
  // Same key as the checkout's quote (PR-15: one number), the chosen currency included (PR-11).
  const quote = useVehicleQuote(v.id, search, hydrated, currency).data;
  const availabilityQ = useAvailability(
    v.id,
    search.start,
    search.end,
    { pickupTime: search.pickupTime, returnTime: search.returnTime },
    hydrated,
  );
  const availability = availabilityQ.data;
  // '' = taken on these dates, first booked day unknown (the backend does not say which).
  const conflict = availability && !availability.available ? (availability.conflict ?? '') : undefined;
  // The visitor's search city when the car is listed there, else the car's own (a direct visit has the default
  // search, Marrakech): the page, its reserve sheets and the checkout name the same city. The head names the car's
  // own city, whatever the visitor's search (the same for every visitor, as the prerendered head, Decision 118).
  const carCity = listedCity(v, search.city);
  const city = cityShort(carCity);
  const ownCity = cityShort(v.city || search.city);
  const days = quote?.days ?? billableDays(search.start, search.end, search.pickupTime, search.returnTime);
  const minDays = minStayDays(config?.minRentalDays, v.minDays);
  const now = today();
  // The build day until hydrated, as the search (prerendered page, Decision 118).
  const shownToday = hydrated ? now : prerenderToday();
  // Booking window (2026-12-27): a pickup past the last bookable day blocks « Réserver » with its reason,
  // through the same message slot as the minimum stay (card, sticky bar, button state).
  const liveOpenUntil = useBookingOpenUntil();
  const openUntil = hydrated ? liveOpenUntil : resolveOpenUntil(undefined, prerenderToday());
  const windowMessage = beyondWindow(search.start, openUntil) ? t('window.tooFar', { date: shortDay(openUntil) }) : null;
  const minMessage = pendingStart ? null : (windowMessage ?? minStayMessage(days, minDays, t));
  const earliestPickup = search.start === toISODate(shownToday) ? earliestSlotToday(shownToday) : null;
  const checkoutUrl = `${paths.checkout(v.id)}?${searchToParams(search)}`;

  // ViewContent once per vehicle shown (P9).
  const viewed = useRef<string | null>(null);
  useEffect(() => {
    if (viewed.current === v.id) return;
    viewed.current = v.id;
    track('ViewContent', {
      content_ids: [v.id],
      content_name: v.name,
      content_type: 'product',
      value: v.pricePerDay,
      currency: 'MAD',
    });
  }, [v.id, v.name, v.pricePerDay]);

  /* Reserve flow (P1): time confirm → availability (server) → alternatives, or sign-in for guests → checkout. */
  const [step, setStep] = useState<'closed' | 'times' | 'alternatives' | 'signin'>('closed');
  const [checking, setChecking] = useState(false);
  const [checkError, setCheckError] = useState<string | null>(null);
  const [blackout, setBlackout] = useState(false);

  const book = () => {
    if (pendingStart) {
      toast.show(t('reserve.chooseReturn'));
      return;
    }
    if (minMessage) {
      toast.show(minMessage);
      return;
    }
    // A start today keeps only the slots still ahead (AV-08).
    if (isPastSlot(search.start, search.pickupTime, now)) {
      const first = firstOpenSlot(search.start, now);
      if (first) apply({ pickupTime: first });
    }
    setCheckError(null);
    setStep('times');
  };

  const confirmTimes = async () => {
    setChecking(true);
    setCheckError(null);
    const r = await availabilityQ.refetch();
    setChecking(false);
    if (r.isError || !r.data) {
      setCheckError(
        r.error instanceof ApiError && r.error.code === 'invalid' ? r.error.message : t('reserve.checkFailed'),
      );
      return;
    }
    // Only `available === true` counts (H20).
    if (r.data.available !== true) {
      setBlackout(r.data.blackout === true);
      setStep('alternatives');
      return;
    }
    const user = session.data !== undefined ? session.data : (await session.refetch()).data;
    if (!user) {
      setStep('signin');
      return;
    }
    setStep('closed');
    navigate(checkoutUrl);
  };

  return (
    <div className="l-wrap m-page">
      <Seo
        title={t('seo.vehicle.title', { name: v.name, city: ownCity })}
        description={t('seo.vehicle.description', {
          vehicle: v.year ? `${v.name} ${v.year}` : v.name,
          city: ownCity,
          count: v.seats,
          transmission: v.transmission.toLowerCase(),
          price: Math.round(v.pricePerDay),
        })}
        path={paths.vehicle(v.id)}
        image={absoluteUrl(v.image)}
        jsonLd={vehicleJsonLd(v, ownCity, absoluteUrl, t)}
      />
      <nav className={styles.crumb} aria-label={t('vehicle.crumb')}>
        <Link to={links.results({ ...search, city: carCity })}>{t.rich('vehicle.crumbResults', { city })}</Link>
        <span aria-hidden="true">/</span>
        <Link to={links.results({ ...search, city: carCity }, v.category)}>{v.category}</Link>
        <span aria-hidden="true">/</span>
        <span aria-current="page">{v.name}</span>
      </nav>

      <div className={styles.vd}>
        <div className={styles.top}>
          <VehicleGallery vehicle={v} />
          <div className={styles.vt}>
            <div className={styles.tags}>
              <Pill tone="mint">{v.category}</Pill>
              {v.tag && <Pill tone={v.tag.tone}>{v.tag.label}</Pill>}
            </div>
            <h1 className="t-display">
              {v.name} {v.year && <span className={clsx('t-serif', styles.year)}>{v.year}</span>}
            </h1>
            <p className="t-muted">{t.rich('vehicle.where', { city })}</p>
            <div className={styles.specs}>
              <span className={styles.spec}>
                <Icon name="user" size={17} strokeWidth={1.9} />
                {t.rich('seats', { count: v.seats })}
              </span>
              <span className={styles.spec}>
                <Icon name="gearbox" size={17} strokeWidth={1.9} />
                {v.transmission}
              </span>
              <span className={styles.spec}>
                <Icon name="fuel" size={17} strokeWidth={1.9} />
                {v.fuel}
              </span>
              <span className={styles.spec}>
                <Icon name="road" size={17} strokeWidth={1.9} />
                {v.mileage}
              </span>
            </div>
          </div>
        </div>

        <aside className={styles.side} aria-label={t('vehicle.booking')}>
          <BookingCard
            vehicle={v}
            search={search}
            apply={apply}
            quote={quote}
            conflict={conflict}
            pendingStart={pendingStart}
            onPendingStart={setPendingStart}
            onBook={book}
            minStayMessage={minMessage}
            earliestPickup={earliestPickup}
            showLongStay={longStayOffered(config?.longStay)}
          />
        </aside>

        <div className={styles.rest}>
          <IncludedSection vehicle={v} />
          <AgencySection city={city} />
          <PoliciesSection vehicle={v} search={search} />
          <ReviewsSection vehicle={v} city={city} />
          {/* The similar models come from the car's own city's list. */}
          <SimilarSection vehicleId={v.id} city={ownCity} />
        </div>
      </div>

      <StickyActionBar
        amount={quote ? money(quote.total) : '—'}
        caption={`${f.days(quote?.days ?? billableDays(search.start, search.end, search.pickupTime, search.returnTime))} · ${f.range(search.start, search.end)}`}
        action={
          <Button onClick={book} disabled={!!minMessage}>
            {t('reserve.cta')}
            <Icon name="arrowRight" size={18} strokeWidth={2.2} />
          </Button>
        }
      />

      {step === 'times' && (
        <TimeConfirmSheet
          vehicle={v}
          search={search}
          apply={apply}
          quote={quote}
          minDays={minDays}
          checking={checking}
          error={checkError}
          onClose={() => setStep('closed')}
          onContinue={() => void confirmTimes()}
        />
      )}
      {step === 'alternatives' && (
        <AlternativesSheet vehicle={v} search={search} blackout={blackout} onClose={() => setStep('closed')} />
      )}
      {step === 'signin' && (
        <SignInSheet
          redirectTo={checkoutUrl}
          onClose={() => setStep('closed')}
          onSignedIn={() => {
            toast.show(t('reserve.signedIn'));
            setStep('closed');
            navigate(checkoutUrl);
          }}
        />
      )}
    </div>
  );
}

/** Image URLs for the head tags: absolute (API images may be same-origin paths; the build has no window). */
function absoluteUrl(src: string): string {
  try {
    return new URL(src, typeof window === 'undefined' ? 'https://cardnd.com' : window.location.origin).href;
  } catch {
    return src;
  }
}

/** Same grid and block sizes as the loaded page, so nothing jumps. */
function VehiclePageSkeleton() {
  const t = useT(messages);
  return (
    <div className="l-wrap" aria-busy="true" aria-label={t('vehicle.loading')}>
      <div className={styles.crumb}>
        <Skeleton width={260} height={16} />
      </div>
      <div className={styles.vd}>
        <div className={styles.top}>
          <div className={styles.galSk}>
            <Skeleton height="100%" radius={32} />
            <div className={styles.galSkSide}>
              <Skeleton height="100%" radius={26} />
              <Skeleton height="100%" radius={26} />
            </div>
          </div>
          <div className={styles.vt}>
            <Skeleton width={160} height={24} radius={999} />
            <Skeleton width="min(420px, 80%)" height={52} radius={14} />
            <Skeleton width="min(360px, 70%)" height={18} />
            <Skeleton width="min(480px, 90%)" height={40} radius={999} />
          </div>
        </div>
        <aside className={styles.side}>
          <Skeleton height={900} radius={30} />
        </aside>
      </div>
    </div>
  );
}
