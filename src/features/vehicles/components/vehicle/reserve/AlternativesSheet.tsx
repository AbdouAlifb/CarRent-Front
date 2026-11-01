import { resultsUrl } from '@/app/paths';
import { VehicleCard } from '@/components/cards/VehicleCard';
import { Button, ButtonLink, EmptyState, Icon, Sheet, Skeleton } from '@/design-system';
import { formatRange } from '@/lib/format';
import type { Vehicle, VehicleFilters, VehicleSearch } from '@/services/domain';
import { useVehicleSearchResults } from '@/services/queries';
import { cityShort } from '../../labels';
import styles from './ReserveSheets.module.css';

const ALL: VehicleFilters = { category: 'Toutes', transmission: 'all', freeDelivery: false, sort: 'price-asc' };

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
export function AlternativesSheet({ vehicle, search, blackout, onClose }: Props) {
  const city = cityShort(search.city);
  return (
    <Sheet
      open
      onClose={onClose}
      eyebrow={`${formatRange(search.start, search.end)} · ${search.pickupTime} → ${search.returnTime}`}
      title={blackout ? 'Pas de réservation sur ces dates' : 'Ce modèle est déjà réservé'}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Changer de dates
          </Button>
          {!blackout && (
            <ButtonLink to={resultsUrl(search)}>
              Tous les véhicules à {city}
              <Icon name="arrowRight" size={18} strokeWidth={2.2} />
            </ButtonLink>
          )}
        </>
      }
    >
      {blackout ? (
        <p className="t-muted">
          Cardnd ne prend pas de réservation sur cette période à {city}. Choisissez d’autres dates.
        </p>
      ) : (
        <>
          <p className="t-muted">
            {vehicle.name} n’est plus disponible sur vos dates. Ces modèles sont libres à {city}, aux mêmes dates et
            horaires.
          </p>
          <Alternatives vehicle={vehicle} search={search} city={city} />
        </>
      )}
    </Sheet>
  );
}

function Alternatives({ vehicle, search, city }: { vehicle: Vehicle; search: VehicleSearch; city: string }) {
  const results = useVehicleSearchResults(search, ALL);
  if (results.isError)
    return (
      <EmptyState
        compact
        icon="alert"
        title="Suggestions indisponibles"
        actions={
          <Button size="sm" onClick={() => void results.refetch()}>
            Réessayer
          </Button>
        }
      >
        Vérifiez votre connexion, puis réessayez.
      </EmptyState>
    );
  if (!results.data)
    return (
      <div className={styles.alts} aria-busy="true" aria-label="Recherche des modèles disponibles">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} height={354} radius={26} />
        ))}
      </div>
    );
  const list = results.data.filter((v) => v.id !== vehicle.id && v.kind === vehicle.kind).slice(0, 6);
  if (list.length === 0)
    return (
      <EmptyState compact icon="car" title={`Aucun autre modèle libre à ${city}`}>
        Essayez d’autres dates ou d’autres horaires.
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
