import { resumeCartUrl } from '@/app/paths';
import { useMoney } from '@/app/state/preferences';
import { Alert, Button, ButtonLink, Pill, useToast } from '@/design-system';
import { today, toISODate } from '@/lib/clock';
import { formatRange } from '@/lib/format';
import type { Cart } from '@/services/domain';
import { useRemoveCart } from '@/services/queries';
import { isExpiredCart } from './tripActions';
import { TripLayout, TripLine, TripTitle } from './TripLayout';

/**
 * An unpaid booking («Paiement à finaliser»). «Reprendre» opens the checkout's payment resume
 * (`/pages/booking-detail/<vehicle>?resume=<reservation>`, built by the booking feature); «Retirer» hides it from
 * the history (the platform keeps it). A cart whose start day has passed can only be removed (AV-07).
 */
export function CartCard({ cart }: { cart: Cart }) {
  const money = useMoney();
  const toast = useToast();
  const remove = useRemoveCart();
  const expired = isExpiredCart(cart.start, toISODate(today()));

  return (
    <TripLayout
      image={cart.image}
      alt={cart.title}
      look="cutout"
      actions={
        <>
          {!expired && (
            <ButtonLink size="sm" to={resumeCartUrl(cart.vehicleId, cart.id)}>
              Reprendre
            </ButtonLink>
          )}
          <Button
            variant="ghost"
            size="sm"
            loading={remove.isPending}
            onClick={() => remove.mutate(cart.id, { onSuccess: () => toast.show('Réservation retirée.') })}
          >
            Retirer
          </Button>
        </>
      }
    >
      <Pill tone={expired ? 'sand' : 'warn'}>{expired ? 'Dates passées' : 'Paiement à finaliser'}</Pill>
      <TripTitle>{cart.title}</TripTitle>
      <TripLine>
        {formatRange(cart.start, cart.end)} · {money(cart.total)}
      </TripLine>
      <TripLine>
        {expired
          ? 'Les dates de cette réservation sont passées : elle ne peut plus être payée.'
          : 'Tant que le paiement n’est pas effectué, la demande n’est pas envoyée aux agences.'}
      </TripLine>
      {remove.isError && <Alert tone="error">{remove.error.message || 'La réservation n’a pas pu être retirée.'}</Alert>}
    </TripLayout>
  );
}
