import clsx from 'clsx';
import { Link } from 'react-router';
import { useFormat } from '@/app/state/preferences';
import { useVehicleSearch } from '@/app/state/vehicleSearch';
import { useSearchLinks } from '@/features/vehicles/searchLinks';
import { Pill } from '@/design-system';
import { ns, useT } from '@/i18n';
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

/** Vehicle card (`.vc`): cut-out on a neutral tile, tag, favourite, then specs, deposit and price for the search period as plain text. */
export function VehicleCard({ vehicle: v, inRail = false, className }: Props) {
  const t = useT(ns.components);
  const f = useFormat();
  const money = f.money;
  const { days } = useVehicleSearch();
  const links = useSearchLinks();
  const ppd = dailyPrice(v, days);
  const total = money(ppd * days);
  return (
    <article className={clsx(styles.vc, 'm-lift', inRail && styles.rail, className)}>
      {/* A real link (crawlable, Decision 108), stretched over the card; its canonical URL until the search is settled (Decision 133). */}
      <Link
        to={links.vehicle(v.id)}
        className={styles.hit}
        aria-label={t('vehicle.open', { name: v.name, total, days: f.days(days) })}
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
          {/* A vehicle without a category (live data) starts with its gearbox, not with a separator. */}
          <div className={styles.meta}>{[v.category, v.transmission, v.fuel].filter(Boolean).join(' · ')}</div>
        </div>
        <div className={styles.facts}>
          <span>{t.rich('vehicle.deposit', { amount: money(v.deposit) })}</span>
          {v.freeDelivery && <span className={styles.free}>{t('vehicle.freeDelivery')}</span>}
        </div>
        <div className={styles.price}>
          <b>{total}</b>
          {t.rich('vehicle.perDay', { price: money(ppd), days: f.days(days) })}
        </div>
      </div>
    </article>
  );
}
