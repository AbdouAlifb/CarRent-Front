import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { paths, resultsUrl } from '@/app/paths';
import { useVehicleSearch } from '@/app/state/vehicleSearch';
import { Seo } from '@/components/seo/Seo';
import { Button, ButtonLink, EmptyState } from '@/design-system';
import { ns, useT } from '@/i18n';
import type { Cart, Trip } from '@/services/domain';
import { useCarts, useSession, useTrips } from '@/services/queries';
import { SignInGate } from '@/components/layout/SignInGate';
import { messages } from '../i18n';
import { PageHeader } from '../components/shared/PageHeader';
import { CancelTripSheet } from '../components/trips/CancelTripSheet';
import { CartCard } from '../components/trips/CartCard';
import { ExtendTripSheet } from '../components/trips/ExtendTripSheet';
import { RateTripSheet } from '../components/trips/RateTripSheet';
import { TripCard, type TripAction } from '../components/trips/TripCard';
import { TripListSkeleton } from '../components/trips/TripListSkeleton';
import { panelId, readTripsTab, tabId, type TripsTab } from '../components/trips/tripsTab';
import { TripsTabs } from '../components/trips/TripsTabs';
import { useVoucherDownload } from '../components/trips/useVoucherDownload';

const isUpcoming = (t: Trip) => t.status === 'pending' || t.status === 'confirmed';

/** The sheet open on the page, with the trip as it was when opened (the list refreshes underneath). */
type OpenAction = { trip: Trip; action: TripAction } | null;

/** «Mes voyages» (screens 10, 23): upcoming, finished and unpaid bookings, and their actions. */
export default function TripsPage() {
  const t = useT(messages);
  const session = useSession();
  const user = session.data;
  const [params, setParams] = useSearchParams();
  const tab = readTripsTab(params.get('tab'));
  const trips = useTrips(!!user);
  const carts = useCarts(!!user);
  const [open, setOpen] = useState<OpenAction>(null);
  const [rated, setRated] = useState<Record<string, number>>({});
  const voucher = useVoucherDownload();

  const selectTab = (next: TripsTab) =>
    setParams(
      (p) => {
        if (next === 'up') p.delete('tab');
        else p.set('tab', next);
        return p;
      },
      { replace: true },
    );
  const close = () => setOpen(null);

  return (
    <div className="l-wrap m-page">
      <Seo title={t('trips.seoTitle')} description={t('trips.seoDescription')} path={paths.trips} noindex />
      <PageHeader lead={t('trips.lead')} accent={t('trips.accent')}>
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
        <SignInGate icon="briefcase" title={t('trips.gate.title')}>
          {t('trips.gate.text')}
        </SignInGate>
      ) : (
        <div role="tabpanel" id={panelId(tab)} aria-labelledby={tabId(tab)}>
          {tab === 'cart' ? (
            <CartsPanel query={carts} />
          ) : (
            <TripsPanel
              query={trips}
              tab={tab}
              rated={rated}
              onAction={(trip, action) => setOpen({ trip, action })}
              onDownload={voucher.download}
              downloading={voucher.pending}
            />
          )}
        </div>
      )}
      {open?.action.kind === 'cancel' && <CancelTripSheet trip={open.trip} onClose={close} />}
      {open?.action.kind === 'extend' && <ExtendTripSheet trip={open.trip} onClose={close} />}
      {open?.action.kind === 'rate' && (
        <RateTripSheet
          trip={open.trip}
          initialStars={open.action.stars}
          onClose={close}
          onRated={(stars) => setRated((r) => ({ ...r, [open.trip.id]: stars }))}
        />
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
  const t = useT(messages);
  const tc = useT(ns.common);
  return (
    <EmptyState
      icon="alert"
      title={t('trips.error')}
      actions={
        <Button size="sm" onClick={() => void onRetry()}>
          {tc('retry')}
        </Button>
      }
    >
      {t('checkConnection')}
    </EmptyState>
  );
}

interface TripsPanelProps {
  query: ListQuery<Trip>;
  tab: 'up' | 'done';
  rated: Record<string, number>;
  onAction: (trip: Trip, action: TripAction) => void;
  onDownload: (id: string) => void;
  downloading?: string;
}

function TripsPanel({ query, tab, rated, onAction, onDownload, downloading }: TripsPanelProps) {
  const t = useT(messages);
  const { search } = useVehicleSearch();
  if (query.isPending) return <TripListSkeleton />;
  if (query.isError || !query.data) return <LoadError onRetry={query.refetch} />;

  const list = query.data.filter((trip) => (tab === 'up' ? isUpcoming(trip) : !isUpcoming(trip)));
  if (list.length === 0) {
    return tab === 'up' ? (
      <EmptyState
        icon="briefcase"
        title={t('trips.empty.up.title')}
        actions={
          <ButtonLink size="sm" to={resultsUrl(search)}>
            {t('exploreVehicles')}
          </ButtonLink>
        }
      >
        {t('trips.empty.up.text')}
      </EmptyState>
    ) : (
      <EmptyState icon="clock" title={t('trips.empty.done.title')}>
        {t('trips.empty.done.text')}
      </EmptyState>
    );
  }
  return (
    <div>
      {list.map((trip) => (
        <TripCard
          key={trip.id}
          trip={trip}
          rated={rated[trip.id]}
          onAction={onAction}
          onDownload={onDownload}
          downloading={downloading === trip.id}
        />
      ))}
    </div>
  );
}

function CartsPanel({ query }: { query: ListQuery<Cart> }) {
  const t = useT(messages);
  if (query.isPending) return <TripListSkeleton />;
  if (query.isError || !query.data) return <LoadError onRetry={query.refetch} />;
  if (query.data.length === 0) {
    return (
      <EmptyState icon="creditCard" title={t('trips.empty.cart.title')}>
        {t('trips.empty.cart.text')}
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
