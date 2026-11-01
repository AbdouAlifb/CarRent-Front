import { Chip, ChipGroup } from '@/design-system';
import styles from './TimeChips.module.css';

interface Props {
  times: string[];
  selected: string | undefined;
  onSelect: (time: string) => void;
}

/** Departure times of the chosen day (the server's slots); shown when the day has more than one. */
export function TimeChips({ times, selected, onSelect }: Props) {
  if (times.length < 2) return null;
  return (
    <div className={styles.times}>
      <span className="t-label">Heure de départ</span>
      <ChipGroup wrap role="group" aria-label="Heure de départ">
        {times.map((t) => (
          <Chip
            key={t}
            selected={t === selected}
            className={styles.chip}
            onClick={() => onSelect(t)}
          >
            {t}
          </Chip>
        ))}
      </ChipGroup>
    </div>
  );
}
