import clsx from 'clsx';
import { ns, useLocale, useT } from '@/i18n';
import { formatNumber } from '@/lib/format';
import { Icon } from '../Icon/Icon';
import styles from './Stars.module.css';

export interface StarsProps {
  value: number;
  /** When set, the stars are buttons (rating input). */
  onChange?: (value: number) => void;
  label?: string;
  className?: string;
}

/** Five stars, display or input (`.stars`). */
export function Stars({ value, onChange, label: labelProp, className }: StarsProps) {
  const t = useT(ns.common);
  const locale = useLocale();
  const label = labelProp ?? t('stars.label');
  if (!onChange) {
    return (
      <span
        className={clsx(styles.stars, styles.display, className)}
        role="img"
        aria-label={t('stars.value', { label, value: formatNumber(value, 1, locale) })}
      >
        {[1, 2, 3, 4, 5].map((n) => (
          <span key={n} className={clsx(styles.star, n <= Math.round(value) && styles.on)}>
            <Icon name="star" size={16} strokeWidth={1.6} />
          </span>
        ))}
      </span>
    );
  }
  return (
    <div className={clsx(styles.stars, className)} role="radiogroup" aria-label={label}>
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          role="radio"
          aria-checked={value === n}
          aria-label={t('stars.option', { value: n })}
          className={clsx(styles.btn, n <= value && styles.on)}
          onClick={() => onChange(n)}
        >
          <Icon name="star" size={28} strokeWidth={1.5} />
        </button>
      ))}
    </div>
  );
}
