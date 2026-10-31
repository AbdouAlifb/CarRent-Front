import clsx from 'clsx';
import type { UseFormRegisterReturn } from 'react-hook-form';
import { Icon, OptionCard, Pill, TextField } from '@/design-system';
import { formatDayShort } from '@/lib/format';
import type { Vehicle, VehicleSearch } from '@/services/domain';
import { CheckoutSection } from '../CheckoutSection';
import styles from './TripSection.module.css';

interface Props {
  vehicle: Vehicle;
  search: VehicleSearch;
  city: string;
  onDelivery: (delivery: boolean) => void;
  onEditDates: () => void;
  address: UseFormRegisterReturn<'address'>;
  addressError?: string;
}

/** «1 Votre trajet»: pickup or delivery (with the address), then the dates. */
export function TripSection({ vehicle, search, city, onDelivery, onEditDates, address, addressError }: Props) {
  return (
    <CheckoutSection n={1} title="Votre trajet">
      <div className={styles.g2} role="radiogroup" aria-label="Récupération ou livraison">
        <OptionCard selected={!search.delivery} onClick={() => onDelivery(false)}>
          <span className={styles.optText}>
            <b>Récupération</b>
            <span className="t-small t-muted">Récupérez le véhicule à l'agence</span>
          </span>
          <Pill tone="mint">Incluse</Pill>
        </OptionCard>
        <OptionCard selected={search.delivery} onClick={() => onDelivery(true)}>
          <span className={styles.optText}>
            <b>Livraison</b>
            <span className="t-small t-muted">Nous livrons le véhicule à l'adresse</span>
          </span>
          <Pill tone={vehicle.freeDelivery ? 'lime' : 'warn'}>
            {vehicle.freeDelivery ? 'Gratuite' : 'Selon l’adresse'}
          </Pill>
        </OptionCard>
      </div>

      {search.delivery && (
        <>
          <TextField
            className={styles.address}
            label="Adresse de livraison"
            placeholder="Ex. Riad Dar Zitoun, Derb Sidi Bouloukat, Médina"
            autoComplete="street-address"
            error={addressError}
            {...address}
          />
          <p className={clsx('t-small t-muted', styles.hint)}>
            Incluez la rue, le numéro et un point de repère. La livraison est limitée à {city}.
          </p>
        </>
      )}

      <div className={styles.when}>
        <div className={styles.whenDates}>
          <div>
            <span className={clsx('t-mono', styles.whenLbl)}>DÉPART</span>
            <b>
              {formatDayShort(search.start)} · {search.pickupTime}
            </b>
          </div>
          <span className="t-muted">
            <Icon name="arrowRight" size={18} strokeWidth={2} />
          </span>
          <div>
            <span className={clsx('t-mono', styles.whenLbl)}>RETOUR</span>
            <b>
              {formatDayShort(search.end)} · {search.returnTime}
            </b>
          </div>
        </div>
        <button type="button" className={styles.link} onClick={onEditDates}>
          Modifier
        </button>
      </div>
    </CheckoutSection>
  );
}
