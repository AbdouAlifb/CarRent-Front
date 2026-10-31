import clsx from 'clsx';
import { Fragment } from 'react';
import styles from './StepsBar.module.css';

const STEPS = ['Véhicule', 'Réservation & paiement', 'Confirmation'];

/** Booking progress (`.stepsbar`), desktop only. `current` is 0-based. */
export function StepsBar({ current }: { current: number }) {
  return (
    <ol className={styles.stepsbar} aria-label="Étapes de la réservation">
      {STEPS.map((label, i) => (
        <Fragment key={label}>
          {i > 0 && <li className={styles.bar} aria-hidden="true" />}
          <li
            className={clsx(styles.k, i < current && styles.done, i === current && styles.now)}
            aria-current={i === current ? 'step' : undefined}
          >
            <i aria-hidden="true">{i < current ? '✓' : i + 1}</i>
            {label}
          </li>
        </Fragment>
      ))}
    </ol>
  );
}
