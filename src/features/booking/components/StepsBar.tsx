import clsx from 'clsx';
import { Fragment } from 'react';
import { useT } from '@/i18n';
import { messages } from '../i18n';
import styles from './StepsBar.module.css';

const STEPS = ['steps.vehicle', 'steps.checkout', 'steps.confirmation'] as const;

/** Booking progress (`.stepsbar`), desktop only. `current` is 0-based. */
export function StepsBar({ current }: { current: number }) {
  const t = useT(messages);
  return (
    <ol className={styles.stepsbar} aria-label={t('steps.label')}>
      {STEPS.map((key, i) => (
        <Fragment key={key}>
          {i > 0 && <li className={styles.bar} aria-hidden="true" />}
          <li
            className={clsx(styles.k, i < current && styles.done, i === current && styles.now)}
            aria-current={i === current ? 'step' : undefined}
          >
            <i aria-hidden="true">{i < current ? '✓' : i + 1}</i>
            {t(key)}
          </li>
        </Fragment>
      ))}
    </ol>
  );
}
