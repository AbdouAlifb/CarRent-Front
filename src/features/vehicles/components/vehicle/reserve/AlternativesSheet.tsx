import { resultsUrl } from '@/app/paths';
import { useFormat } from '@/app/state/preferences';
import { VehicleCard } from '@/components/cards/VehicleCard';
import { Button, ButtonLink, EmptyState, Icon, Sheet, Skeleton } from '@/design-system';
import { ns, useT } from '@/i18n';
import { ALL_CATEGORIES, type Vehicle, type VehicleFilters, type VehicleSearch } from '@/services/domain';
import { useVehicleSearchResults } from '@/services/queries';
import { messages } from '../../../i18n';
import { cityShort, listedCity } from '../../labels';
import styles from './ReserveSheets.module.css';

const ALL: VehicleFilters = { category: ALL_CATEGORIES, transmission: 'all', freeDelivery: false, sort: 'price-asc' };

interface Props {
  vehicle: Vehicle;
  search: VehicleSearch;
  /** The platform takes no booking on these dates. */
  blackout: boolean;
  onClose: () => void;
}

/**
 * The model is taken on these dates (AV-02): the other models of the city that the server lists as
 * available for the same dates and times (API-VEH-18), and a link to all the results.
 */
export function AlternativesSheet({ vehicle, search: visitorSearch, blackout, onClose }: Props) {
  // The city the vehicle page names (`listedCity`): its other models there, and its results.
  const search = { ...visitorSearch, city: listedCity(vehicle, visitorSearch.city) };
  const city = cityShort(search.city);
  const t = useT(messages);
  const f = useFormat();
  return (
    <Sheet
      open
      onClose={onClose}
      eyebrow={`${f.range(search.start, search.end)} · ${search.pickupTime} → ${search.returnTime}`}
      title={blackout ? t('alt.blackoutTitle') : t('alt.title')}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {t('alt.changeDates')}
          </Button>
          {!blackout && (
            <ButtonLink to={resultsUrl(search)}>
              {t.rich('alt.all', { city })}
              <Icon name="arrowRight" size={18} strokeWidth={2.2} />
            </ButtonLink>
          )}
        </>
      }
    >
      {blackout ? (
        <p className="t-muted">{t.rich('alt.blackout', { city })}</p>
      ) : (
        <>
          <p className="t-muted">{t.rich('alt.text', { name: vehicle.name, city })}</p>
          <Alternatives vehicle={vehicle} search={search} city={city} />
        </>
      )}
    </Sheet>
  );
}

function Alternatives({ vehicle, search, city }: { vehicle: Vehicle; search: VehicleSearch; city: string }) {
  const results = useVehicleSearchResults(search, ALL);
  const t = useT(messages);
  const tc = useT(ns.common);
  if (results.isError)
    return (
      <EmptyState
        compact
        icon="alert"
        title={t('similar.error')}
        actions={
          <Button size="sm" onClick={() => void results.refetch()}>
            {tc('retry')}
          </Button>
        }
      >
        {t('checkConnection')}
      </EmptyState>
    );
  if (!results.data)
    return (
      <div className={styles.alts} aria-busy="true" aria-label={t('alt.loading')}>
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} height={354} radius={26} />
        ))}
      </div>
    );
  const list = results.data.filter((v) => v.id !== vehicle.id && v.kind === vehicle.kind).slice(0, 6);
  if (list.length === 0)
    return (
      <EmptyState compact icon="car" title={t('alt.none', { city })}>
        {t('alt.noneText')}
      </EmptyState>
    );
  return (
    <div className={styles.alts}>
      {list.map((v) => (
        <VehicleCard key={v.id} vehicle={v} />
      ))}
    </div>
  );
}
