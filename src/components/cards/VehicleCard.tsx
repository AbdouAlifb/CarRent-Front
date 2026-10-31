import clsx from 'clsx';
import { useNavigate } from 'react-router';
import { vehicleUrl } from '@/app/paths';
import { useMoney } from '@/app/state/preferences';
import { useVehicleSearch } from '@/app/state/vehicleSearch';
import { Icon, Pill } from '@/design-system';
import { formatDays } from '@/lib/format';
import type { VehicleSummary } from '@/services/domain';
import { FavouriteButton } from '../favourites/FavouriteButton';
import { dailyPrice } from './dailyPrice';
import styles from './VehicleCard.module.css';

interface Props {
  vehicle: VehicleSummary;
  /** In a horizontal rail (fixed 300 px width). */
  inRail?: boolean;
  className?: string;
}

/** Vehicle card (`.vc`): cut-out on a soft stage, tag, favourite, specs, deposit and price for the search period. */
export function VehicleCard({ vehicle: v, inRail = false, className }: Props) {
  const navigate = useNavigate();
  const money = useMoney();
  const { search, days } = useVehicleSearch();
  const ppd = dailyPrice(v, days);
  const total = money(ppd * days);
  return (
    <article className={clsx(styles.vc, 'm-lift', inRail && styles.rail, className)}>
      <button
        type="button"
        className={styles.hit}
        aria-label={`Voir ${v.name}, ${total} pour ${formatDays(days)}`}
        onClick={() => navigate(vehicleUrl(v.id, search))}
      />
      {v.tag && (
        <Pill tone={v.tag.tone} className={styles.tag}>
          {v.tag.label}
        </Pill>
      )}
      <FavouriteButton id={v.id} name={v.name} />
      <div className={styles.stage}>
        <img className="m-lift-car" src={v.image} alt={v.name} loading="lazy" />
      </div>
      <div className={styles.body}>
        <div>
          <h3 className={clsx('t-display', styles.name)}>{v.name}</h3>
          <div className={styles.meta}>
            {v.category} · {v.transmission} · {v.fuel}
          </div>
        </div>
        <div className={styles.pills}>
          <Pill tone="mint">Caution {money(v.deposit)}</Pill>
          {v.freeDelivery && <Pill tone="lime">Livraison gratuite</Pill>}
        </div>
        <div className={styles.price}>
          <div>
            <b className="t-display">{total}</b>
            <small>
              {money(ppd)} / jour · {formatDays(days)}
            </small>
          </div>
          <span className={styles.see}>
            Voir
            <Icon name="arrowRight" size={16} strokeWidth={2.2} />
          </span>
        </div>
      </div>
    </article>
  );
}
