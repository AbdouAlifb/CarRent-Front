import clsx from 'clsx';
import { useMoney } from '@/app/state/preferences';
import { Alert, Button, Skeleton } from '@/design-system';
import type { Quote, Vehicle } from '@/services/domain';
import { PriceLines, PriceRow } from '@/components/pricing/PriceLines';
import { Panel } from '../CheckoutSection';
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
            {city} · {v.transmission} · {v.fuel} · {v.seats} places
          </span>
        </div>
      </div>
      {quote ? (
        <PriceLines lines={quote.lines} total={quote.total} estimate={quote.isEstimate}>
          <PriceRow label="Aujourd'hui (pré-autorisé)" value={money(quote.payOnline)} />
          <PriceRow label="À l'agence, en espèces" value={money(quote.payAtPickup)} />
        </PriceLines>
      ) : quoteError ? (
        <Alert tone="error">
          Le prix n’a pas pu être calculé.{' '}
          <Button size="sm" variant="ghost" onClick={onRetry}>
            Réessayer
          </Button>
        </Alert>
      ) : (
        <div className={styles.sk} aria-busy="true" aria-label="Calcul du prix">
          <Skeleton height={17} />
          <Skeleton height={17} />
          <Skeleton height={34} />
          <Skeleton height={17} />
          <Skeleton height={17} />
        </div>
      )}
      <Alert tone="warn" icon="idCard" className={styles.deposit}>
        Caution de {money(v.deposit)} gérée par l'agence à la prise en charge (empreinte bancaire ou espèces).
        Munissez-vous de votre permis et d'une pièce d'identité.
      </Alert>
    </Panel>
  );
}
