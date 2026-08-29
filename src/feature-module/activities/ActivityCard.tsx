import React from 'react';
import { Link } from 'react-router-dom';
import { Activity } from './types';
import { activityImageAlt, resolveActivityImg } from './activityImgUtils';
import { useCurrency } from '../../core/context/CurrencyContext';
import { activityOptions, compareAtFor, discountBadge, fromPrice, hasPacks, isGroupPack } from './activityPricing';
import { activityDetailPath } from './activityRouteUtils';

interface Props {
  activity: Activity;
  size?: 'default' | 'large';
  /**
   * The « MARRAKECH, MARRAKECH-SAFI » line above the title. Off when the whole
   * surface is already one city — repeating it on every card is noise there.
   */
  showCity?: boolean;
  isWishlisted?: boolean;
  onWishlistClick?: (id: string, e: React.MouseEvent) => void;
}

const ActivityCard: React.FC<Props> = ({ activity, size = 'default', showCity = true, isWishlisted = false, onWishlistClick }) => {
  const { fmtPrice } = useCurrency();
  const coverImage = activity.images?.find(i => i.order === 0) || activity.images?.[0];
  const cover = resolveActivityImg(coverImage?.url);
  // Pack-aware "from" price (cheapest per-person across packs); legacy flat fallback.
  const price = fromPrice(activity);
  // "/ groupe" when every bookable path is a flat group price (privatisation-only).
  const opts = activityOptions(activity);
  const priceUnit =
    (opts.length > 0 && opts.every(isGroupPack)) ||
    (!hasPacks(activity) && activity.pricingModel === 'per_group')
      ? 'groupe' : 'pers.';
  const oldPrice = compareAtFor(activity, price);
  const badge = discountBadge(activity);
  const rating = activity.ratingStats?.avg || 0;
  const ratingCount = activity.ratingStats?.total || 0;

  return (
    <Link
      to={activityDetailPath(activity)}
      className={`act-card-link${size === 'large' ? ' act-card-link--large' : ''}`}
    >
      <article className="act-card">
        <div className="act-card__img-wrap">
          {cover ? (
            <img src={cover} alt={activityImageAlt(activity, coverImage)} loading="lazy" className="act-card__img" />
          ) : (
            <div className="act-card__img-placeholder" />
          )}
          {onWishlistClick && (
            <button
              className={`act-card__wishlist-btn${isWishlisted ? ' act-card__wishlist-btn--filled' : ''}`}
              onClick={(e) => { e.preventDefault(); e.stopPropagation(); onWishlistClick(activity._id, e); }}
              aria-label={isWishlisted ? 'Retirer des favoris' : 'Ajouter aux favoris'}
            >
              <i className={isWishlisted ? 'fa-solid fa-heart' : 'fa-regular fa-heart'} />
            </button>
          )}
        </div>
        <div className="act-card__body">
          {showCity && (
            <p className="act-card__city">{activity.city}{activity.region ? `, ${activity.region}` : ''}</p>
          )}
          <h3 className="act-card__title">{activity.title}</h3>
          <p className="act-card__meta-row">
            <span>
              À partir de{' '}
              {oldPrice && <span className="act-card__old-price">{fmtPrice(oldPrice)}</span>}
              {fmtPrice(price)} / {priceUnit}
              {badge && <span className="act-card__disc-badge">{badge}</span>}
            </span>
            {ratingCount > 0 && (
              <span className="act-card__rating"> · ★ {rating.toFixed(2)}</span>
            )}
          </p>
        </div>
      </article>
    </Link>
  );
};

export default ActivityCard;
