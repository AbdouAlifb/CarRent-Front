import clsx from 'clsx';
import { Icon } from '@/design-system';
import { formatDays, formatRange } from '@/lib/format';
import { useOverlays } from '../state/overlays';
import { useVehicleSearch } from '../state/vehicleSearch';
import styles from './SearchPill.module.css';

/** The current vehicle search as a pill; opens the search sheet. Desktop (`.hp`) and mobile (`.hm-pill`). */
export function SearchPill({ mobile = false }: { mobile?: boolean }) {
  const { search, days } = useVehicleSearch();
  const { open } = useOverlays();
  const range = formatRange(search.start, search.end);
  if (mobile) {
    return (
      <button
        type="button"
        className={styles.m}
        onClick={() => open('vehicleSearch')}
        aria-label="Modifier la recherche"
      >
        <Icon name="search" size={17} strokeWidth={2.2} />
        <span className={styles.mText}>
          <b>{search.city}</b>
          <span>
            {range} · {formatDays(days)}
          </span>
        </span>
      </button>
    );
  }
  return (
    <button
      type="button"
      className={styles.hp}
      onClick={() => open('vehicleSearch')}
      aria-label="Modifier la recherche"
    >
      <span>{search.city}</span>
      <span className={clsx(styles.sep, styles.dates)} />
      <span className={styles.dates}>{range}</span>
      <span className={styles.sep} />
      <span className={styles.q}>{formatDays(days)}</span>
      <span className={styles.go}>
        <Icon name="search" size={18} strokeWidth={2.4} />
      </span>
    </button>
  );
}
