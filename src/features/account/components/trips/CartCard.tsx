import { useNavigate } from 'react-router';
import { vehicleUrl } from '@/app/paths';
import { useMoney } from '@/app/state/preferences';
import { useVehicleSearch } from '@/app/state/vehicleSearch';
import { Button, Pill, useToast } from '@/design-system';
import { formatRange } from '@/lib/format';
import type { Cart } from '@/services/domain';
import { useRemoveCart } from '@/services/queries';
import { TripLayout, TripLine, TripTitle } from './TripLayout';

/** An unpaid booking («Paiement à finaliser»): resume it on the vehicle page, or remove it. */
export function CartCard({ cart }: { cart: Cart }) {
  const money = useMoney();
  const toast = useToast();
  const navigate = useNavigate();
  const { search } = useVehicleSearch();
  const remove = useRemoveCart();

  const resume = () => {
    navigate(vehicleUrl(cart.vehicleId, { ...search, start: cart.start, end: cart.end }));
    toast.show('Reprenez où vous en étiez : vérifiez vos dates.');
  };

  return (
    <TripLayout
      image={cart.image}
      alt={cart.title}
      look="cutout"
      actions={
        <>
          <Button size="sm" onClick={resume}>
            Reprendre
          </Button>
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
      <Pill tone="warn">Paiement à finaliser</Pill>
      <TripTitle>{cart.title}</TripTitle>
      <TripLine>
        {formatRange(cart.start, cart.end)} · {money(cart.total)}
      </TripLine>
      <TripLine>Tant que le paiement n’est pas effectué, la demande n’est pas envoyée aux agences.</TripLine>
    </TripLayout>
  );
}
