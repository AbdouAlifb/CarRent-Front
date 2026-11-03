import { Skeleton } from '@/design-system';
import styles from './ExperienceCardSkeleton.module.css';

/** Loading placeholder sized like ExperienceCard (`.ec`), so the grid does not shift. */
export function ExperienceCardSkeleton() {
  return (
    <div className={styles.card} aria-hidden="true">
      <Skeleton className={styles.photo} width="calc(100% - 16px)" height={230} radius={20} />
      <div className={styles.body}>
        <Skeleton width="86%" height={20} radius={6} />
        <Skeleton width="52%" height={20} radius={6} />
        <Skeleton width="64%" height={15} radius={6} />
        <Skeleton className={styles.price} width="44%" height={22} radius={6} />
      </div>
    </div>
  );
}
