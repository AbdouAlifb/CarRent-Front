import clsx from 'clsx';
import { useVehicleSearch } from '@/app/state/vehicleSearch';
import { useSearchLinks } from '../../searchLinks';
import { VehicleCard } from '@/components/cards/VehicleCard';
import { useFormat } from '@/app/state/preferences';
import { ButtonLink, Icon, Rail, Skeleton } from '@/design-system';
import { useT } from '@/i18n';
import type { VehicleSummary } from '@/services/domain';
import { messages } from '../../i18n';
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
  const links = useSearchLinks();
  const t = useT(messages);
  const f = useFormat();
  return (
    <section className="l-wrap l-section">
      <div className="l-section-head">
        <div>
          <span className={clsx('t-eyebrow', styles.live)}>
            <span className={clsx(styles.dot, 'm-live')} />
            {t('rail.live')}
          </span>
          <h2 className={clsx('t-display t-h2', headingClassName)}>
            {t.rich('rail.title', {
              city: cityShort(search.city),
              serif: (c) => <span className="t-serif">{c}</span>,
            })}
          </h2>
          <p className="t-lead">
            {t.rich('rail.lead', { days: f.days(days), dates: f.range(search.start, search.end) })}
          </p>
        </div>
        <ButtonLink variant="ghost" size="sm" to={links.results(search)}>
          {t('rail.all')}
          <Icon name="arrowRight" size={16} strokeWidth={2.2} />
        </ButtonLink>
      </div>
      {isError ? (
        <SectionError title={t('error.vehicles')} onRetry={onRetry} />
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
