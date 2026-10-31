import clsx from 'clsx';
import { useMoney } from '@/app/state/preferences';
import { Skeleton } from '@/design-system';
import type { ExperienceQuote, PriceLine } from '@/services/domain';
import styles from './PriceLines.module.css';

/** Label of a quote line: «2 × 1 030 MAD» when the line has a unit price, else its label. */
function lineLabel(l: PriceLine, money: (n: number) => string): string {
  return l.unitPrice !== undefined && l.quantityLabel ? `${l.quantityLabel} × ${money(l.unitPrice)}` : l.label;
}

function lineValue(l: PriceLine, money: (n: number) => string): string {
  if (l.valueText) return l.valueText;
  return l.kind === 'discount' ? `−${money(l.amount)}` : money(l.amount);
}

interface Props {
  /** The server quote. Undefined while it loads: skeleton rows, never a 0 total. */
  quote: ExperienceQuote | undefined;
  /** The quote shown is the previous one while a new one loads. */
  stale?: boolean;
  className?: string;
}

/** Price breakdown and total (`.lines`), from the server quote only. */
export function PriceLines({ quote, stale, className }: Props) {
  const money = useMoney();
  if (!quote) {
    return (
      <div className={clsx(styles.lines, className)} aria-busy="true" aria-label="Calcul du prix">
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
  return (
    <div className={clsx(styles.lines, stale && styles.stale, className)} aria-live="polite" aria-busy={stale || undefined}>
      {quote.lines.map((l, i) => (
        <div key={`${l.label}-${i}`} className={clsx(styles.row, l.kind === 'discount' && styles.discount)}>
          <span>{lineLabel(l, money)}</span>
          <b>{lineValue(l, money)}</b>
        </div>
      ))}
      <div className={clsx(styles.row, styles.total)}>
        <span>Total</span>
        <span>{money(quote.total)}</span>
      </div>
    </div>
  );
}
