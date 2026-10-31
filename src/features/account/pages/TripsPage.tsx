import { useSearchParams } from 'react-router';
import { resultsUrl } from '@/app/paths';
import { useVehicleSearch } from '@/app/state/vehicleSearch';
import { Button, ButtonLink, EmptyState } from '@/design-system';
import type { Cart, Trip } from '@/services/domain';
import { useCarts, useSession, useTrips } from '@/services/queries';
import { SignInGate } from '@/components/layout/SignInGate';
import { PageHeader } from '../components/shared/PageHeader';
import { CartCard } from '../components/trips/CartCard';
import { TripCard } from '../components/trips/TripCard';
import { TripListSkeleton } from '../components/trips/TripListSkeleton';
import { panelId, readTripsTab, tabId, type TripsTab } from '../components/trips/tripsTab';
import { TripsTabs } from '../components/trips/TripsTabs';

const isUpcoming = (t: Trip) => t.status === 'pending' || t.status === 'confirmed';

/** «Mes voyages» (screens 10, 23): upcoming, finished and unpaid bookings. */
export default function TripsPage() {
  const session = useSession();
  const user = session.data;
  const [params, setParams] = useSearchParams();
  const tab = readTripsTab(params.get('tab'));
  const trips = useTrips(!!user);
  const carts = useCarts(!!user);

  const selectTab = (next: TripsTab) =>
    setParams(
      (p) => {
        if (next === 'up') p.delete('tab');
        else p.set('tab', next);
        return p;
      },
      { replace: true },
    );

  return (
    <div className="l-wrap m-page">
      <PageHeader lead="Mes" accent="voyages">
        {user && (
          <TripsTabs
            value={tab}
            onChange={selectTab}
            upcoming={trips.data?.filter(isUpcoming).length}
            carts={carts.data?.length}
          />
        )}
      </PageHeader>
      {session.isPending ? (
        <TripListSkeleton />
      ) : !user ? (
        <SignInGate icon="briefcase" title="Vos voyages vous attendent">
          Connectez-vous pour retrouver vos réservations, vos bons QR et vos paniers en attente.
        </SignInGate>
      ) : (
        <div role="tabpanel" id={panelId(tab)} aria-labelledby={tabId(tab)}>
          {tab === 'cart' ? <CartsPanel query={carts} /> : <TripsPanel query={trips} tab={tab} />}
        </div>
      )}
    </div>
  );
}

interface ListQuery<T> {
  data: T[] | undefined;
  isPending: boolean;
  isError: boolean;
  refetch: () => unknown;
}

function LoadError({ onRetry }: { onRetry: () => unknown }) {
  return (
    <EmptyState
      icon="alert"
      title="Impossible de charger vos voyages"
      actions={
        <Button size="sm" onClick={() => void onRetry()}>
          Réessayer
        </Button>
      }
    >
      Vérifiez votre connexion, puis réessayez.
    </EmptyState>
  );
}

function TripsPanel({ query, tab }: { query: ListQuery<Trip>; tab: 'up' | 'done' }) {
  const { search } = useVehicleSearch();
  if (query.isPending) return <TripListSkeleton />;
  if (query.isError || !query.data) return <LoadError onRetry={query.refetch} />;

  const list = query.data.filter((t) => (tab === 'up' ? isUpcoming(t) : !isUpcoming(t)));
  if (list.length === 0) {
    return tab === 'up' ? (
      <EmptyState
        icon="briefcase"
        title="Aucun voyage à venir"
        actions={
          <ButtonLink size="sm" to={resultsUrl(search)}>
            Explorer les véhicules
          </ButtonLink>
        }
      >
        Vos prochaines réservations apparaîtront ici.
      </EmptyState>
    ) : (
      <EmptyState icon="clock" title="Aucune location terminée">
        Vos locations passées apparaîtront ici. Vous pourrez les noter.
      </EmptyState>
    );
  }
  return (
    <div>
      {list.map((t) => (
        <TripCard key={t.id} trip={t} />
      ))}
    </div>
  );
}

function CartsPanel({ query }: { query: ListQuery<Cart> }) {
  if (query.isPending) return <TripListSkeleton />;
  if (query.isError || !query.data) return <LoadError onRetry={query.refetch} />;
  if (query.data.length === 0) {
    return (
      <EmptyState icon="creditCard" title="Aucun paiement en attente">
        Vos réservations non finalisées apparaîtront ici.
      </EmptyState>
    );
  }
  return (
    <div>
      {query.data.map((c) => (
        <CartCard key={c.id} cart={c} />
      ))}
    </div>
  );
}
