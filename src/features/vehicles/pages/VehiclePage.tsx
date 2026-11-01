import clsx from 'clsx';
import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { paths, resultsUrl, searchToParams, withRedirect } from '@/app/paths';
import { useShell } from '@/app/shell/ShellContext';
import { StickyActionBar } from '@/app/shell/StickyActionBar';
import { useMoney } from '@/app/state/preferences';
import { FavouriteButton } from '@/components/favourites/FavouriteButton';
import { Button, ButtonLink, EmptyState, Icon, Pill, Skeleton, useToast } from '@/design-system';
import { formatDays, formatRange } from '@/lib/format';
import { billableDays } from '@/lib/rental';
import { ApiError } from '@/services';
import type { Vehicle, VehicleSearch } from '@/services/domain';
import { useAvailability, useSession, useVehicle, useVehicleQuote } from '@/services/queries';
import { cityShort } from '../components/labels';
import { BookingCard } from '../components/vehicle/BookingCard';
import { useUrlVehicleSearch } from '../components/vehicle/useUrlVehicleSearch';
import { VehicleGallery } from '../components/vehicle/VehicleGallery';
import {
  AgencySection,
  IncludedSection,
  PoliciesSection,
  ReviewsSection,
  SimilarSection,
} from '../components/vehicle/VehicleSections';
import styles from './VehiclePage.module.css';

/** Vehicle page (screen 05): gallery, specs, sticky booking card, inclusions, agency, policies, reviews, similar models. */
export default function VehiclePage() {
  const { id = '' } = useParams();
  const { search, apply } = useUrlVehicleSearch();
  const vehicle = useVehicle(id);
  const v = vehicle.data;

  const actions = useMemo(() => (v ? <FavouriteButton id={v.id} name={v.name} look="icon" /> : undefined), [v]);
  useShell({ title: v?.name, actions });

  if (vehicle.isPending) return <VehiclePageSkeleton />;
  if (vehicle.isError) {
    const gone = vehicle.error instanceof ApiError && vehicle.error.code === 'not_found';
    return (
      <div className={clsx('l-wrap m-page', styles.state)}>
        {gone ? (
          <EmptyState
            icon="car"
            title="Ce véhicule n’est plus disponible"
            actions={<ButtonLink to={resultsUrl(search)}>Voir les véhicules disponibles</ButtonLink>}
          >
            Il a peut-être été retiré par l’agence. D’autres modèles vous attendent à {cityShort(search.city)}.
          </EmptyState>
        ) : (
          <EmptyState
            icon="alert"
            title="Impossible d’afficher ce véhicule"
            actions={<Button onClick={() => void vehicle.refetch()}>Réessayer</Button>}
          >
            Vérifiez votre connexion, puis réessayez.
          </EmptyState>
        )}
      </div>
    );
  }
  return <VehicleView vehicle={vehicle.data} search={search} apply={apply} />;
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
  const session = useSession();
  const [pendingStart, setPendingStart] = useState<string | null>(null);
  const quote = useVehicleQuote(v.id, search).data;
  const availability = useAvailability(v.id, search.start, search.end, {
    pickupTime: search.pickupTime,
    returnTime: search.returnTime,
  }).data;
  // '' = taken on these dates, first booked day unknown (the backend does not say which).
  const conflict = availability && !availability.available ? (availability.conflict ?? '') : undefined;
  const city = cityShort(search.city);

  const book = () => {
    if (pendingStart) {
      toast.show('Choisissez une date de retour.');
      return;
    }
    if (availability && !availability.available) {
      toast.show('Ce modèle n’est pas disponible sur ces dates.');
      return;
    }
    const checkout = `${paths.checkout(v.id)}?${searchToParams(search)}`;
    navigate(session.data === null ? withRedirect(paths.login, checkout) : checkout);
  };

  return (
    <div className="l-wrap m-page">
      <nav className={styles.crumb} aria-label="Fil d'Ariane">
        <Link to={resultsUrl(search)}>Résultats à {city}</Link>
        <span aria-hidden="true">/</span>
        <Link to={resultsUrl(search, v.category)}>{v.category}</Link>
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
            <p className="t-muted">à {city} · ou similaire selon l'agence qui confirme</p>
            <div className={styles.specs}>
              <span className={styles.spec}>
                <Icon name="user" size={17} strokeWidth={1.9} />
                {v.seats} places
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

        <aside className={styles.side} aria-label="Réservation">
          <BookingCard
            vehicle={v}
            search={search}
            apply={apply}
            quote={quote}
            conflict={conflict}
            pendingStart={pendingStart}
            onPendingStart={setPendingStart}
            onBook={book}
          />
        </aside>

        <div className={styles.rest}>
          <IncludedSection vehicle={v} />
          <AgencySection city={city} />
          <PoliciesSection vehicle={v} search={search} />
          <ReviewsSection vehicle={v} city={city} />
          <SimilarSection vehicleId={v.id} city={city} />
        </div>
      </div>

      <StickyActionBar
        amount={quote ? money(quote.total) : '—'}
        caption={`${formatDays(quote?.days ?? billableDays(search.start, search.end, search.pickupTime, search.returnTime))} · ${formatRange(search.start, search.end)}`}
        action={
          <Button onClick={book}>
            Réserver
            <Icon name="arrowRight" size={18} strokeWidth={2.2} />
          </Button>
        }
      />
    </div>
  );
}

/** Same grid and block sizes as the loaded page, so nothing jumps. */
function VehiclePageSkeleton() {
  return (
    <div className="l-wrap" aria-busy="true" aria-label="Chargement du véhicule">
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
