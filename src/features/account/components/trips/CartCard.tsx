import { resumeCartUrl } from '@/app/paths';
import { useFormat } from '@/app/state/preferences';
import { Alert, Button, ButtonLink, Pill, useToast } from '@/design-system';
import { ns, useT } from '@/i18n';
import { today, toISODate } from '@/lib/clock';
import type { Cart } from '@/services/domain';
import { useRemoveCart } from '@/services/queries';
import { messages } from '../../i18n';
import { isExpiredCart } from './tripActions';
import { TripLayout, TripLine, TripTitle } from './TripLayout';

/**
 * An unpaid booking («Paiement à finaliser»). «Reprendre» opens the checkout's payment resume
 * (`/pages/booking-detail/<vehicle>?resume=<reservation>`, built by the booking feature); «Retirer» hides it from
 * the history (the platform keeps it). A cart whose start day has passed can only be removed (AV-07).
 */
export function CartCard({ cart }: { cart: Cart }) {
  const t = useT(messages);
  const tc = useT(ns.common);
  const f = useFormat();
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
              {t('cart.resume')}
            </ButtonLink>
          )}
          <Button
            variant="ghost"
            size="sm"
            loading={remove.isPending}
            onClick={() => remove.mutate(cart.id, { onSuccess: () => toast.show(t('cart.removed')) })}
          >
            {tc('remove')}
          </Button>
        </>
      }
    >
      <Pill tone={expired ? 'sand' : 'warn'}>{expired ? t('cart.expired') : t('cart.toPay')}</Pill>
      <TripTitle>{cart.title}</TripTitle>
      <TripLine>
        {f.range(cart.start, cart.end)} · {f.money(cart.total)}
      </TripLine>
      <TripLine>
        {expired ? t('cart.expiredText') : t('cart.pendingText')}
      </TripLine>
      {remove.isError && <Alert tone="error">{remove.error.message || t('cart.removeError')}</Alert>}
    </TripLayout>
  );
}
