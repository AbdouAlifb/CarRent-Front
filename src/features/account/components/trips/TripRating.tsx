import clsx from 'clsx';
import { Icon } from '@/design-system';
import { ns, useT } from '@/i18n';
import type { Trip } from '@/services/domain';
import { messages } from '../../i18n';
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
  const t = useT(messages);
  const tc = useT(ns.common);
  return (
    <>
      <p className={styles.title} aria-live="polite">
        {value ? t('rating.thanks', { value }) : kind === 'vehicle' ? t('rating.vehicle') : t('rating.experience')}
      </p>
      <div className={styles.stars} role="group" aria-label={t('rating.overall')}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            className={clsx(styles.star, n <= value && styles.on)}
            aria-label={tc('stars.option', { value: n })}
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
          .map((c) => t(c.label))
          .join(' · ')}
      </p>
    </>
  );
}
