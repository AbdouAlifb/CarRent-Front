import clsx from 'clsx';
import { Icon } from '@/design-system';
import styles from './ConfirmationStatus.module.css';

/** The radar pulse while agencies are asked, a lime check once one confirms (`.radar`). */
export function Radar({ confirmed }: { confirmed: boolean }) {
  return (
    <div className={clsx(styles.radar, confirmed && styles.ok)} aria-hidden="true">
      <i />
      <i />
      <i />
      <span className={styles.core}>
        {confirmed ? (
          <Icon name="check" size={30} strokeWidth={3} />
        ) : (
          <Icon name="search" size={28} strokeWidth={2.4} />
        )}
      </span>
    </div>
  );
}

export interface TimelineStep {
  state: 'done' | 'now' | 'todo';
  title: string;
  sub: string;
}

/** Vertical timeline (`.tline`). */
export function Timeline({ steps }: { steps: TimelineStep[] }) {
  return (
    <ol className={styles.tline}>
      {steps.map((s, i) => (
        <li
          key={s.title}
          className={clsx(styles.item, s.state === 'done' && styles.done, s.state === 'now' && styles.now)}
          aria-current={s.state === 'now' ? 'step' : undefined}
        >
          <span className={styles.k} aria-hidden="true">
            {s.state === 'done' ? '✓' : i + 1}
          </span>
          <div>
            <b>{s.title}</b>
            <span>{s.sub}</span>
          </div>
        </li>
      ))}
    </ol>
  );
}
