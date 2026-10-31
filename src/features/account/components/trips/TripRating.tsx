import clsx from 'clsx';
import { Icon } from '@/design-system';
import styles from './TripRating.module.css';

interface TripRatingProps {
  /** 0 until the trip is rated. */
  value: number;
  onRate: (stars: number) => void;
  /** True once rated (read-only) or while saving. */
  disabled: boolean;
}

/** «Comment s’est passée votre location ?» with five stars and the rated criteria. */
export function TripRating({ value, onRate, disabled }: TripRatingProps) {
  return (
    <>
      <p className={styles.title} aria-live="polite">
        {value ? `Merci ! Vous avez donné ${value}/5.` : 'Comment s’est passée votre location ?'}
      </p>
      <div className={styles.stars} role="group" aria-label="Note globale">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            className={clsx(styles.star, n <= value && styles.on)}
            aria-label={`${n} sur 5`}
            aria-pressed={n === value}
            disabled={disabled}
            onClick={() => onRate(n)}
          >
            <Icon name="star" size={28} strokeWidth={1.5} />
          </button>
        ))}
      </div>
      <p className={styles.criteria}>Service · État du véhicule · Rapport qualité-prix · Performance · Propreté</p>
    </>
  );
}
