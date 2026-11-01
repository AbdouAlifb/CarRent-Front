import clsx from 'clsx';
import { Icon } from '@/design-system';
import type { Trip } from '@/services/domain';
import { criteriaFor } from './tripActions';
import styles from './TripRating.module.css';

interface TripRatingProps {
  /** 0 until the trip is rated. */
  value: number;
  kind: Trip['kind'];
  /** Opens the rating sheet with this many stars on every criterion. */
  onRate: (stars: number) => void;
  /** True once rated (read-only). */
  disabled: boolean;
}

/** «Comment s’est passée votre location ?» with five stars and the rated criteria. */
export function TripRating({ value, kind, onRate, disabled }: TripRatingProps) {
  const noun = kind === 'vehicle' ? 'location' : 'expérience';
  return (
    <>
      <p className={styles.title} aria-live="polite">
        {value ? `Merci ! Vous avez donné ${value}/5.` : `Comment s’est passée votre ${noun} ?`}
      </p>
      <div className={styles.stars} role="group" aria-label="Note globale">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            className={clsx(styles.star, n <= value && styles.on)}
            aria-label={`${n} sur 5`}
            aria-pressed={n === value}
            aria-haspopup="dialog"
            disabled={disabled}
            onClick={() => onRate(n)}
          >
            <Icon name="star" size={28} strokeWidth={1.5} />
          </button>
        ))}
      </div>
      <p className={styles.criteria}>
        {criteriaFor(kind)
          .map((c) => c.label)
          .join(' · ')}
      </p>
    </>
  );
}
