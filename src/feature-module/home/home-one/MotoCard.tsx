import React from "react";
import { Link, useLocation } from "react-router-dom";
import { all_routes } from "../../router/all_routes";
import ImageWithBasePath from "../../../core/data/img/ImageWithBasePath";
import BASE_URL from "../../../config";
import "../../../style/scss/components/CarCards.scss";
import { useLanguage } from "../../../core/context/LanguageContext";

interface PricingTier {
  days: number;
  pricePerDay: number;
}

interface Moto {
  _id: string;
  name: string;
  category?: string;
  pricePerDay: number;
  bikeType?: string;
  engineCC?: number;
  fuelType: string;
  gearType?: string;
  averageRating?: number;
  totalReviews?: number;
  images?: string[] | null;
  discount?: boolean;
  brand?: string;
  subBrand?: string | any;
  registrationYear?: number | string;
  deposit?: number;
  pricePerDayDiscounted?: number;
  discountMeta?: { pct: number; type?: string; fromDays?: number; basePricePerDay?: number };
  pricingTiers?: PricingTier[];
  deliveryEnabled?: boolean;
  freeDelivery: boolean;
  city: string;
  vehicleType?: string;
}

interface MotoCardProps {
  moto: Moto;
  isWishlisted: boolean;
  onWishlistClick: () => void;
}

const MotoCard: React.FC<MotoCardProps> = ({
  moto,
  isWishlisted,
  onWishlistClick,
}) => {
  const { translations } = useLanguage();
  const fmtMAD = (n: number) =>
    Number(n).toLocaleString(undefined, { maximumFractionDigits: 0 });

  const SHOW_DISCOUNT_BANNER = true;

  const hasDiscount = !!moto.discountMeta?.pct && moto.pricePerDayDiscounted != null;
  const showBanner = SHOW_DISCOUNT_BANNER && hasDiscount;

  // Best multi-day deal from pricingTiers (lowest pricePerDay where days > 1)
  const bestTierDeal = moto.pricingTiers && moto.pricingTiers.length > 0
    ? moto.pricingTiers
        .filter(t => t.days > 1)
        .reduce<PricingTier | null>((best, t) =>
          !best || t.pricePerDay < best.pricePerDay ? t : best, null)
    : null;

  const getImageSrc = (): string => {
    if (moto.images && moto.images.length > 0) {
      return `${BASE_URL}/api${moto.images[0]}`;
    }
    // For bikes, try subbrand images
    if (typeof moto.subBrand === 'object' && moto.subBrand?.images && moto.subBrand.images.length > 0) {
      return `${BASE_URL}/api${moto.subBrand.images[0]}`;
    }
    return "assets/img/cars/voiture_3.jpg";
  };

  const routes = all_routes;
  const { search } = useLocation();

  return (
    <div className="card-item">
      <div className={`card ${showBanner ? "has-deal" : ""}`}>
        {showBanner && (
          <div className={`card__deal-banner ${hasDiscount ? "is-discount" : "is-best"}`}>
            <span>
              {hasDiscount
                ? `${moto.discountMeta?.fromDays || 7}+ ${translations.home.CarCard.dealLabel}`
                : translations.home.CarCard.bestDeal}
            </span>
          </div>
        )}

        <div className="card__header">
          <div className="card__brand-info">
            <h3 className="card__brand">
              {typeof moto.brand === 'object' && (moto.brand as any)?.name ? (moto.brand as any).name : moto.brand}
            </h3>
            <p className="card__category">
              {`${(typeof moto.subBrand === 'object' && moto.subBrand?.name) ? moto.subBrand.name : (moto.subBrand || '')} • ${moto.engineCC}cc`}
            </p>
          </div>
          <button
            className={`card__wishlist-btn ${isWishlisted ? "selected" : ""}`}
            onClick={onWishlistClick}
            title={isWishlisted ? "Remove from wishlist" : "Add to wishlist"}
            aria-label="wishlist"
          >
            <i className={`fas fa-heart ${isWishlisted ? "filled" : ""}`} />
          </button>
        </div>

        <div className="card__image-container">
          <Link to={`${routes.listingDetails}/${moto._id}${search}`}>
            <ImageWithBasePath
              src={getImageSrc()}
              className="carimage"
              alt={moto.name}
              width={384}
              height={256}
            />
          </Link>
        </div>

        <div className="card__pricing-v2">
          {moto.pricePerDayDiscounted ? (
            <div className="price-panel">
              <div className="card__pricing-v2 compact">
                <div className="price-inline">
                  <span className="price-new">
                    {fmtMAD(moto.pricePerDayDiscounted)} <span className="unit">MAD/{translations.home.CarCard.day}</span>
                  </span>
                  {moto.discountMeta?.pct ? (
                    <>
                      <span className="price-old">{fmtMAD(moto.discountMeta.basePricePerDay ?? moto.pricePerDay)}</span>
                      <span className="pct">-{moto.discountMeta.pct}%</span>
                    </>
                  ) : null}
                </div>
              </div>
            </div>
          ) : (
            <div className="price-row-flat">
              <span className="price-new">{fmtMAD(moto.pricePerDay)}</span>
              <span className="price-currency">MAD</span>
              <span className="price-period">/{translations.home.CarCard.day}</span>
            </div>
          )}
        </div>

        {/* Best multi-day deal badge */}
        {bestTierDeal && (
          <div style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 4,
            background: '#f0f9f4',
            border: '1px solid #c3e6d2',
            borderRadius: 9999,
            padding: '3px 10px',
            fontSize: 12,
            fontWeight: 600,
            color: '#065a2b',
            marginBottom: 8,
          }}>
            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
            </svg>
            {fmtMAD(bestTierDeal.pricePerDay)} MAD/j · dès {bestTierDeal.days} jours
          </div>
        )}

        {/* Moto Features: Bike Type, Fuel Type, Engine CC */}
        <div className="card__specs">
          <div className="card__spec">
            <i className="fas fa-motorcycle"></i>
            <span>{moto.bikeType || "Bike"}</span>
          </div>
          <div className="card__spec">
            <i className="fas fa-gas-pump"></i>
            <span>{moto.fuelType === "essence" ? "Essence" : moto.fuelType === "electric" ? "Elec" : "Fuel"}</span>
          </div>
          <div className="card__spec">
            <i className="fas fa-gauge"></i>
            <span>{moto.engineCC}cc</span>
          </div>
          {moto.gearType && (
            <div className="card__spec">
              <i className="fas fa-gears"></i>
              <span>{moto.gearType === "automatic" ? "Auto" : "Manuelle"}</span>
            </div>
          )}
        </div>

        <div className="delivery-row">
          <span>{moto.city}</span>
        </div>
      </div>

      <div className="minDay-row">
        <span style={{
          display: 'flex',
          alignItems: 'center',
          gap: '4px',
          marginLeft: '8px',
          fontSize: '12px'
        }}>
          <i className="fas fa-star" style={{ color: '#666', fontSize: '8px' }} />
          <span style={{ fontWeight: 600, color: '#666' }}>
            {moto.averageRating && (moto.totalReviews ?? 0) > 0 ? moto.averageRating.toFixed(1) : '5.0'}
          </span>
        </span>
      </div>
    </div>
  );
};

export default MotoCard;
