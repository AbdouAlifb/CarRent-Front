import clsx from 'clsx';
import type { ReactNode } from 'react';
import { useMoney } from '@/app/state/preferences';
import type { PriceLine } from '@/services/domain';
import styles from './PriceLines.module.css';

interface Props {
  lines: PriceLine[];
  total: number;
  /** Extra rows after the total (e.g. «Aujourd'hui (pré-autorisé)»). */
  children?: ReactNode;
  className?: string;
}

/** Quote breakdown (`.lines`): one row per server price line, then the total. */
export function PriceLines({ lines, total, children, className }: Props) {
  const money = useMoney();
  return (
    <div className={clsx(styles.lines, className)}>
      {lines.map((l, i) => {
        const label = l.unitPrice !== undefined && l.quantityLabel ? `${money(l.unitPrice)} × ${l.quantityLabel}` : l.label;
        if (l.kind === 'discount') {
          return (
            <div key={i} className={clsx(styles.row, styles.disc)}>
              <span>{label}</span>
              <span>−{money(l.amount)}</span>
            </div>
          );
        }
        return <PriceRow key={i} label={label} value={l.valueText ?? money(l.amount)} />;
      })}
      <div className={clsx(styles.row, styles.tot)}>
        <span>Total</span>
        <span>{money(total)}</span>
      </div>
      {children}
    </div>
  );
}

/** One «label … value» row in the same style. */
export function PriceRow({ label, value, valueClassName }: { label: ReactNode; value: ReactNode; valueClassName?: string }) {
  return (
    <div className={styles.row}>
      <span>{label}</span>
      <b className={valueClassName}>{value}</b>
    </div>
  );
}
