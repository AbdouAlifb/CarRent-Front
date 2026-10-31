import clsx from 'clsx';
import { resultsUrl } from '@/app/paths';
import { useVehicleSearch } from '@/app/state/vehicleSearch';
import { VehicleCard } from '@/components/cards/VehicleCard';
import { ButtonLink, Icon, Rail, Skeleton } from '@/design-system';
import { formatDays, formatRange } from '@/lib/format';
import type { VehicleSummary } from '@/services/domain';
import { cityShort } from '../labels';
import { SectionError } from '../SectionError';
import styles from './AvailableRail.module.css';

interface Props {
  vehicles: VehicleSummary[] | undefined;
  isError: boolean;
  onRetry: () => void;
  headingClassName?: string;
}

/** «Disponibles à <ville>.»: a rail of vehicle cards priced for the current search. */
export function AvailableRail({ vehicles, isError, onRetry, headingClassName }: Props) {
  const { search, days } = useVehicleSearch();
  return (
    <section className="l-wrap l-section">
      <div className="l-section-head">
        <div>
          <span className={clsx('t-eyebrow', styles.live)}>
            <span className={clsx(styles.dot, 'm-live')} />
            En direct
          </span>
          <h2 className={clsx('t-display t-h2', headingClassName)}>
            Disponibles à <span className="t-serif">{cityShort(search.city)}.</span>
          </h2>
          <p className="t-lead">
            Prix total pour {formatDays(days)} ({formatRange(search.start, search.end)}), affiché avant de réserver.
          </p>
        </div>
        <ButtonLink variant="ghost" size="sm" to={resultsUrl(search)}>
          Tout voir
          <Icon name="arrowRight" size={16} strokeWidth={2.2} />
        </ButtonLink>
      </div>
      {isError ? (
        <SectionError title="Impossible de charger les véhicules" onRetry={onRetry} />
      ) : (
        <Rail>
          {vehicles
            ? vehicles.map((v) => <VehicleCard key={v.id} vehicle={v} inRail />)
            : Array.from({ length: 5 }, (_, i) => (
                <div key={i} className={styles.cardSk}>
                  <Skeleton height="100%" radius={26} />
                </div>
              ))}
        </Rail>
      )}
    </section>
  );
}
