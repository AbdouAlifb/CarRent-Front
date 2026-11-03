import clsx from 'clsx';
import { parseISO } from 'date-fns';
import { useFormat } from '@/app/state/preferences';
import { Skeleton } from '@/design-system';
import { useT } from '@/i18n';
import type { ExperienceDay } from '@/services/domain';
import { messages } from '../i18n';
import { STRIP_DAYS } from '../selection';
import styles from './DayStrip.module.css';

interface Props {
  days: ExperienceDay[] | undefined;
  selected: string | null;
  onSelect: (date: string) => void;
}

/** Day status: «Complet», «Peu de pl.» (every departure has 3 seats or fewer), «Dispo». */
const status = (d: ExperienceDay) => (!d.available ? 'full' : d.low ? 'low' : 'open');

/** Five-day date strip (`.days5`): full days are disabled, days with few places are flagged. */
export function DayStrip({ days, selected, onSelect }: Props) {
  const t = useT(messages);
  const f = useFormat();
  if (!days) {
    return (
      <div className={styles.days} aria-busy="true" aria-label={t('days.loading')}>
        {Array.from({ length: STRIP_DAYS }, (_, i) => (
          <Skeleton key={i} height={70} radius={16} />
        ))}
      </div>
    );
  }
  return (
    <div className={styles.days} role="group" aria-label={t('days.label')}>
      {days.map((d) => {
        const on = d.date === selected;
        const s = status(d);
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
            aria-label={t(`day.${s}Label`, { day: f.dayLong(d.date) })}
            disabled={!d.available}
            onClick={() => onSelect(d.date)}
          >
            <small>{f.weekdayShort(d.date)}</small>
            <b>{parseISO(d.date).getDate()}</b>
            <span>{t(`day.${s}`)}</span>
          </button>
        );
      })}
    </div>
  );
}
