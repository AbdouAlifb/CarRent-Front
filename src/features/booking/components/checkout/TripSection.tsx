import clsx from 'clsx';
import type { UseFormRegisterReturn } from 'react-hook-form';
import { useFormat } from '@/app/state/preferences';
import { Icon, OptionCard, Pill, TextField } from '@/design-system';
import { ns, useT } from '@/i18n';
import type { Vehicle, VehicleSearch } from '@/services/domain';
import { messages } from '../../i18n';
import { CheckoutSection } from '../CheckoutSection';
import styles from './TripSection.module.css';

interface Props {
  vehicle: Vehicle;
  search: VehicleSearch;
  city: string;
  /** Fee of the delivery quote in MAD (0 = free), undefined until it is known (PR-09). */
  deliveryFee?: number;
  onDelivery: (delivery: boolean) => void;
  onEditDates: () => void;
  address: UseFormRegisterReturn<'address'>;
  addressError?: string;
}

/** «1 Votre trajet»: pickup or delivery (with the address), then the dates. */
export function TripSection({
  vehicle,
  search,
  city,
  deliveryFee,
  onDelivery,
  onEditDates,
  address,
  addressError,
}: Props) {
  const t = useT(messages);
  const tc = useT(ns.common);
  const f = useFormat();
  return (
    <CheckoutSection n={1} title={t('trip.title')}>
      <div className={styles.g2} role="radiogroup" aria-label={t('trip.mode')}>
        <OptionCard selected={!search.delivery} onClick={() => onDelivery(false)}>
          <span className={styles.optText}>
            <b>{t('trip.pickup')}</b>
            <span className="t-small t-muted">{t('trip.pickupText')}</span>
          </span>
          <Pill tone="mint">{t('trip.included')}</Pill>
        </OptionCard>
        <OptionCard selected={search.delivery} onClick={() => onDelivery(true)}>
          <span className={styles.optText}>
            <b>{t('trip.delivery')}</b>
            <span className="t-small t-muted">{t('trip.deliveryText')}</span>
          </span>
          {/* PR-09: the quoted fee; the neutral label only until the delivery quote is known. */}
          {deliveryFee === undefined ? (
            <Pill tone={vehicle.freeDelivery ? 'lime' : 'warn'}>
              {vehicle.freeDelivery ? t('trip.free') : t('trip.byAddress')}
            </Pill>
          ) : deliveryFee > 0 ? (
            <Pill tone="warn">{t.rich('trip.deliveryFee', { amount: f.money(deliveryFee) })}</Pill>
          ) : (
            // A free fee reads as the summary line does: «Gratuite» under free delivery, else «Incluse».
            <Pill tone={vehicle.freeDelivery ? 'lime' : 'mint'}>
              {vehicle.freeDelivery ? t('trip.free') : t('trip.included')}
            </Pill>
          )}
        </OptionCard>
      </div>

      {search.delivery && (
        <>
          <TextField
            className={styles.address}
            label={t('trip.address')}
            placeholder={t('trip.addressPlaceholder')}
            autoComplete="street-address"
            error={addressError}
            {...address}
          />
          <p className={clsx('t-small t-muted', styles.hint)}>{t.rich('trip.addressHint', { city })}</p>
        </>
      )}

      <div className={styles.when}>
        <div className={styles.whenDates}>
          <div>
            <span className={clsx('t-mono', styles.whenLbl)}>{t('when.pickup')}</span>
            <b>
              {f.dayShort(search.start)} · {search.pickupTime}
            </b>
          </div>
          <span className="t-muted">
            <Icon name="arrowRight" size={18} strokeWidth={2} />
          </span>
          <div>
            <span className={clsx('t-mono', styles.whenLbl)}>{t('when.return')}</span>
            <b>
              {f.dayShort(search.end)} · {search.returnTime}
            </b>
          </div>
        </div>
        <button type="button" className={styles.link} onClick={onEditDates}>
          {tc('edit')}
        </button>
      </div>
    </CheckoutSection>
  );
}
