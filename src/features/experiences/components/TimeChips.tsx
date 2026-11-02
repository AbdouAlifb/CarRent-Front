import { Chip, ChipGroup } from '@/design-system';
import { useT } from '@/i18n';
import { messages } from '../i18n';
import styles from './TimeChips.module.css';

interface Props {
  times: string[];
  selected: string | undefined;
  onSelect: (time: string) => void;
}

/** Departure times of the chosen day (the server's slots); shown when the day has more than one. */
export function TimeChips({ times, selected, onSelect }: Props) {
  const t = useT(messages);
  if (times.length < 2) return null;
  return (
    <div className={styles.times}>
      <span className="t-label">{t('times.label')}</span>
      <ChipGroup wrap role="group" aria-label={t('times.label')}>
        {times.map((time) => (
          <Chip
            key={time}
            selected={time === selected}
            className={styles.chip}
            onClick={() => onSelect(time)}
          >
            {time}
          </Chip>
        ))}
      </ChipGroup>
    </div>
  );
}
