import clsx from 'clsx';
import { useNavigate } from 'react-router';
import { paths } from '@/app/paths';
import { useFormat } from '@/app/state/preferences';
import { Icon, Pill } from '@/design-system';
import { ns, useT } from '@/i18n';
import type { ExperienceSummary } from '@/services/domain';
import { FavouriteButton } from '../favourites/FavouriteButton';
import styles from './ExperienceCard.module.css';

interface Props {
  experience: ExperienceSummary;
  className?: string;
}

/**
 * Experience card (`.ec`): photo with category, title, duration · group · difficulty, from-price, and the
 * favourite heart (P6) beside the card button (never nested in it). Links to the canonical public URL when
 * the experience has one.
 */
export function ExperienceCard({ experience: e, className }: Props) {
  const navigate = useNavigate();
  const t = useT(ns.components);
  const f = useFormat();
  const money = f.money;
  const unit = e.priceUnit === 'vehicle' ? t('experience.perVehicle') : t('experience.perPerson');
  // API-ACT-1: the clients' rating when there is one; no price line when the server prices nothing.
  const r = e.rating;
  const rated = r ? { rating: f.number(r.average, 1), count: r.count } : null;
  const price = e.fromPrice === null ? null : money(e.fromPrice);
  const label =
    price === null
      ? rated
        ? t('experience.openNoPriceRated', { title: e.title, ...rated })
        : t('experience.openNoPrice', { title: e.title })
      : rated
        ? t('experience.openRated', { title: e.title, price, unit, ...rated })
        : t('experience.open', { title: e.title, price, unit });
  return (
    <div className={clsx(styles.item, 'm-lift', className)}>
      <button
        type="button"
        className={styles.ec}
        onClick={() => navigate(e.path ?? paths.experience(e.id))}
        aria-label={label}
      >
        <span className={styles.photo}>
          <img className="m-lift-photo" src={e.image} alt={e.imageAlt} loading="lazy" />
          {e.category && (
            <Pill tone="white" className={styles.cat}>
              {e.category}
            </Pill>
          )}
        </span>
        <span className={styles.body}>
          <span className={clsx('t-display', styles.title)}>{e.title}</span>
          <span className={styles.meta}>
            <span>
              <Icon name="clock" size={14} strokeWidth={2} />
              {e.duration}
            </span>
            <span>
              <Icon name="users" size={14} strokeWidth={2} />
              {e.groupLabel}
            </span>
            {e.difficulty && (
              <span>
                <Icon name="bolt" size={14} strokeWidth={2} />
                {e.difficulty}
              </span>
            )}
            {rated && (
              <span className={styles.rating}>
                <Icon name="star" size={14} strokeWidth={2} />
                {t('experience.rating', rated)}
              </span>
            )}
          </span>
          {price !== null && (
            <span className={styles.price}>
              {t('experience.from')} {e.compareAt ? <s className={styles.strike}>{money(e.compareAt)}</s> : null}{' '}
              <b className="t-display">{price}</b> {unit}
            </span>
          )}
        </span>
      </button>
      <FavouriteButton id={e.id} name={e.title} />
    </div>
  );
}
