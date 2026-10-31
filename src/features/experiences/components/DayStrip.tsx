import clsx from 'clsx';
import { format, parseISO } from 'date-fns';
import { fr } from 'date-fns/locale';
import { Skeleton } from '@/design-system';
import { formatDayLong } from '@/lib/format';
import type { ExperienceDay } from '@/services/domain';
import { STRIP_DAYS } from '../selection';
import styles from './DayStrip.module.css';

interface Props {
  days: ExperienceDay[] | undefined;
  selected: string | null;
  onSelect: (date: string) => void;
}

const status = (d: ExperienceDay) => (!d.available ? 'Complet' : d.low ? 'Peu de pl.' : 'Dispo');
const statusLong = (d: ExperienceDay) => (!d.available ? 'complet' : d.low ? 'dernières places' : 'disponible');

/** Five-day date strip (`.days5`): full days are disabled, days with few places are flagged. */
export function DayStrip({ days, selected, onSelect }: Props) {
  if (!days) {
    return (
      <div className={styles.days} aria-busy="true" aria-label="Chargement des dates">
        {Array.from({ length: STRIP_DAYS }, (_, i) => (
          <Skeleton key={i} height={70} radius={16} />
        ))}
      </div>
    );
  }
  return (
    <div className={styles.days} role="group" aria-label="Date">
      {days.map((d) => {
        const on = d.date === selected;
        const date = parseISO(d.date);
        return (
          <button
            key={d.date}
            type="button"
            className={clsx(
              styles.dd,
              on && styles.on,
              !d.available && styles.full,
              d.available && d.low && styles.low,
            )}
            aria-pressed={on}
            aria-label={`${formatDayLong(d.date)}, ${statusLong(d)}`}
            disabled={!d.available}
            onClick={() => onSelect(d.date)}
          >
            <small>{format(date, 'EEE', { locale: fr })}</small>
            <b>{format(date, 'd')}</b>
            <span>{status(d)}</span>
          </button>
        );
      })}
    </div>
  );
}
