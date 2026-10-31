import { Alert, Button, Pill, Sheet, Skeleton, useToast } from '@/design-system';
import { formatDayShort } from '@/lib/format';
import type { Trip } from '@/services/domain';
import { useCancelTrip, useRefundPolicy } from '@/services/queries';
import styles from './CancelTripSheet.module.css';

interface CancelTripSheetProps {
  trip: Trip;
  open: boolean;
  onClose: () => void;
}

/** Asks for confirmation before cancelling, with the refund terms from the policy service. */
export function CancelTripSheet({ trip, open, onClose }: CancelTripSheetProps) {
  const cancel = useCancelTrip();
  const policy = useRefundPolicy(trip.start, trip.pickupTime);
  const toast = useToast();

  const confirm = () =>
    cancel.mutate(trip.id, {
      onSuccess: () => {
        onClose();
        toast.show('Réservation annulée.');
      },
    });

  return (
    <Sheet
      open={open}
      onClose={onClose}
      size="sm"
      eyebrow={trip.ref}
      title="Annuler cette réservation ?"
      footer={
        <>
          <Button variant="ghost" size="sm" onClick={onClose}>
            Garder ma réservation
          </Button>
          <Button size="sm" loading={cancel.isPending} onClick={confirm}>
            Annuler la réservation
          </Button>
        </>
      }
    >
      <div className={styles.body}>
        <p className={styles.lead}>
          {trip.title} · {formatDayShort(trip.start)} · {trip.pickupTime} → {formatDayShort(trip.end)} ·{' '}
          {trip.returnTime}
        </p>
        <span className="t-label">Conditions d’annulation</span>
        {policy.isPending ? (
          <Skeleton height={44} radius={14} />
        ) : policy.isError ? (
          <Alert tone="warn">Les conditions d’annulation n’ont pas pu être chargées.</Alert>
        ) : (
          <ul className={styles.tiers}>
            {policy.data.map((tier) => (
              <li key={tier.when}>
                <span>{tier.when}</span>
                <Pill tone={tier.tone}>{tier.outcome}</Pill>
              </li>
            ))}
          </ul>
        )}
        {cancel.isError && <Alert tone="error">{cancel.error.message}</Alert>}
      </div>
    </Sheet>
  );
}
