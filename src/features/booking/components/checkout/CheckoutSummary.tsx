import clsx from 'clsx';
import { useFormat, useMoney, usePreferences } from '@/app/state/preferences';
import { Alert, Button, Skeleton } from '@/design-system';
import { ns, useT } from '@/i18n';
import type { Quote, Vehicle } from '@/services/domain';
import { PriceLines, PriceRow } from '@/components/pricing/PriceLines';
import { messages } from '../../i18n';
import { Panel } from '../CheckoutSection';
import { todayCharge } from './charge';
import styles from './CheckoutSummary.module.css';

interface Props {
  vehicle: Vehicle;
  city: string;
  quote: Quote | undefined;
  quoteError: boolean;
  onRetry: () => void;
}

/** Sticky summary (`.co-sum .cs`): vehicle, quote lines, today vs at the agency, deposit reminder. */
export function CheckoutSummary({ vehicle: v, city, quote, quoteError, onRetry }: Props) {
  const money = useMoney();
  const f = useFormat();
  const { currency } = usePreferences();
  const t = useT(messages);
  const tc = useT(ns.common);
  const tk = useT(ns.components);
  return (
    <Panel>
      <div className={styles.car}>
        <span className={styles.th}>
          <img src={v.image} alt={v.name} />
        </span>
        <div className={styles.carText}>
          <b className={clsx('t-display', styles.name)}>
            {v.name}
            {v.year ? ` ${v.year}` : ''}
          </b>
          <span className="t-small t-muted">
            {t.rich('specs', { city, transmission: v.transmission, fuel: v.fuel, count: v.seats })}
          </span>
        </div>
      </div>
      {quote ? (
        <PriceLines lines={quote.lines} total={quote.total} estimate={quote.isEstimate}>
          <PriceRow label={t('summary.today')} value={todayCharge(quote, currency, f)} />
          <PriceRow label={t('summary.atAgency')} value={money(quote.payAtPickup)} />
        </PriceLines>
      ) : quoteError ? (
        <Alert tone="error">
          {t('summary.priceError')}{' '}
          <Button size="sm" variant="ghost" onClick={onRetry}>
            {tc('retry')}
          </Button>
        </Alert>
      ) : (
        <div className={styles.sk} aria-busy="true" aria-label={tk('price.loading')}>
          <Skeleton height={17} />
          <Skeleton height={17} />
          <Skeleton height={34} />
          <Skeleton height={17} />
          <Skeleton height={17} />
        </div>
      )}
      <Alert tone="warn" icon="idCard" className={styles.deposit}>
        {t.rich('summary.deposit', { amount: money(v.deposit) })}
      </Alert>
    </Panel>
  );
}
