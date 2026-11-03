import clsx from 'clsx';
import type { ReactNode } from 'react';
import { useMoney } from '@/app/state/preferences';
import { Skeleton } from '@/design-system';
import { ns, useT } from '@/i18n';
import type { PriceLine } from '@/services/domain';
import styles from './PriceLines.module.css';

interface Props {
  /** Server quote lines. Undefined while the quote loads: skeleton rows, never a 0 total. */
  lines: PriceLine[] | undefined;
  total: number | undefined;
  /** A previous quote is shown while a new one loads. */
  stale?: boolean;
  /** The total is an estimate (guest: no server quote yet): labelled «Estimation». */
  estimate?: boolean;
  /**
   * How a line with a unit price reads: vehicles «299 MAD × 4 jours» (`price-first`),
   * experiences «2 × 1 030 MAD» (`quantity-first`), as in the mockup.
   */
  unitOrder?: 'price-first' | 'quantity-first';
  /** Extra rows after the total (e.g. «Aujourd'hui, pré-autorisé»). */
  children?: ReactNode;
  className?: string;
}

/** Quote breakdown (`.lines`): one row per server price line, then the total. */
export function PriceLines({ lines, total, stale, estimate, unitOrder = 'price-first', children, className }: Props) {
  const t = useT(ns.components);
  const tc = useT(ns.common);
  const money = useMoney();
  if (!lines || total === undefined) {
    return (
      <div className={clsx(styles.lines, className)} aria-busy="true" aria-label={t('price.loading')}>
        <div className={styles.row}>
          <Skeleton width="42%" height={17} radius={6} />
          <Skeleton width="22%" height={17} radius={6} />
        </div>
        <div className={clsx(styles.row, styles.total)}>
          <Skeleton width="26%" height={20} radius={6} />
          <Skeleton width="30%" height={20} radius={6} />
        </div>
      </div>
    );
  }
  const label = (l: PriceLine) => {
    if (l.unitPrice === undefined || !l.quantityLabel) return l.label;
    return unitOrder === 'price-first'
      ? `${money(l.unitPrice)} × ${l.quantityLabel}`
      : `${l.quantityLabel} × ${money(l.unitPrice)}`;
  };
  return (
    <div
      className={clsx(styles.lines, stale && styles.stale, className)}
      aria-live="polite"
      aria-busy={stale || undefined}
    >
      {lines.map((l, i) =>
        l.kind === 'discount' ? (
          <div key={`${l.label}-${i}`} className={clsx(styles.row, styles.discount)}>
            <span>{label(l)}</span>
            <span>−{money(l.amount)}</span>
          </div>
        ) : (
          <PriceRow key={`${l.label}-${i}`} label={label(l)} value={l.valueText ?? money(l.amount)} />
        ),
      )}
      <div className={clsx(styles.row, styles.total)}>
        <span>
          {tc('total')}
          {estimate && (
            <small className={styles.estimate} title={t('price.estimateHint')}>
              {t('price.estimate')}
            </small>
          )}
        </span>
        <span>{money(total)}</span>
      </div>
      {children}
    </div>
  );
}

/** One «label … value» row in the same style. */
export function PriceRow({
  label,
  value,
  valueClassName,
}: {
  label: ReactNode;
  value: ReactNode;
  valueClassName?: string;
}) {
  return (
    <div className={styles.row}>
      <span>{label}</span>
      <b className={valueClassName}>{value}</b>
    </div>
  );
}
