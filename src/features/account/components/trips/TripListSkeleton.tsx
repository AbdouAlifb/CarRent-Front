import { Skeleton } from '@/design-system';
import { useT } from '@/i18n';
import { messages } from '../../i18n';
import { TripLayout } from './TripLayout';
import styles from './TripListSkeleton.module.css';

/** Loading placeholder sized like a trip card. */
export function TripListSkeleton() {
  const t = useT(messages);
  return (
    <div aria-busy="true" aria-label={t('trips.loading')}>
      <TripLayout look="photo" media={<Skeleton height="100%" radius={20} />}>
        <div className={styles.lines}>
          <Skeleton width={90} height={22} radius={999} />
          <Skeleton width="45%" height={24} radius={8} />
          <Skeleton width="70%" height={18} radius={8} />
        </div>
      </TripLayout>
    </div>
  );
}
