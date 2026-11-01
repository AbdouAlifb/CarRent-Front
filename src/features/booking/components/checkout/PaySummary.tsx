import clsx from 'clsx';
import type { Vehicle } from '@/services/domain';
import styles from './CheckoutSummary.module.css';

/** The vehicle and the stay at the top of the card step sheet. */
export function PaySummary({ vehicle: v, line }: { vehicle: Pick<Vehicle, 'name' | 'image' | 'year'>; line: string }) {
  return (
    <div className={clsx(styles.car, styles.payCar)}>
      <span className={styles.th}>
        <img src={v.image} alt="" />
      </span>
      <div className={styles.carText}>
        <b className={clsx('t-display', styles.name)}>
          {v.name}
          {v.year ? ` ${v.year}` : ''}
        </b>
        <span className="t-small t-muted">{line}</span>
      </div>
    </div>
  );
}
