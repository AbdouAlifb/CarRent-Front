import React from "react";
import { Link, useLocation } from "react-router-dom";
import { all_routes } from "../../router/all_routes";
import ImageWithBasePath from "../../../core/data/img/ImageWithBasePath";
import BASE_URL from "../../../config";
import "../../../style/scss/components/CarCards.scss";
import { useLanguage } from "../../../core/context/LanguageContext";
import { useCurrency } from "../../../core/context/CurrencyContext";

interface Car {
  _id: string;
  name: string;
  category?: string;
  pricePerDay: number;
  seats: number;
  transmission: string;
  fuelType: string;
  averageRating?: number;
  totalReviews?: number;
  images?: string[] | null;
  discount?: boolean;
  brand?: string;
  subBrand?: string;
  deposit?: number;
  pricePerDayDiscounted?: number;
  discountMeta?: { pct: number; type?: string; fromDays?: number; basePricePerDay?: number };
  deliveryEnabled?: boolean;
  freeDelivery: boolean;
  city: string;
  // Park phase 2 (backend flag `badgeFreshness`): present and true only when an
  // agency behind this model+city confirmed today that it has stock. Absent
  // otherwise — never false — so the card renders exactly as before without it.
  availabilityConfirmedToday?: boolean;
}

interface CarCardProps {
  car: Car;
  isWishlisted: boolean;
  onWishlistClick: () => void;
  isBestDeal: boolean;
}

const CarCard: React.FC<CarCardProps> = ({
  car,
  isWishlisted,
  onWishlistClick,
  isBestDeal,
}) => {
  const { translations } = useLanguage();
  const { fmtPrice } = useCurrency();

  const SHOW_DISCOUNT_BANNER = true;
  const SHOW_BEST_BANNER = false;

  const hasDiscount = !!car.discountMeta?.pct && car.pricePerDayDiscounted != null;
  const showBanner = (SHOW_DISCOUNT_BANNER && hasDiscount) || (SHOW_BEST_BANNER && isBestDeal);

  const getImageSrc = (): string => {
    if (car.images && car.images.length > 0) {
      return `${BASE_URL}/api${car.images[0]}`;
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
                ? `${car.discountMeta?.fromDays || 7}+ ${translations.home.CarCard.dealLabel}`
                : translations.home.CarCard.bestDeal}
            </span>
          </div>
        )}

        <div className="card__header">
          <div className="card__brand-info">
            <h3 className="card__brand">
              {typeof car.brand === 'object' && car.brand?.name ? car.brand.name : car.brand}
            </h3>
            <p className="card__category">
              {car.subBrand || ''}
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
          <Link to={`${routes.listingDetails}/${car._id}${search}`}>
            <ImageWithBasePath
              src={getImageSrc()}
              className="carimage"
              alt={car.name}
              width={384}
              height={256}
            />
          </Link>
        </div>

        <div className="card__pricing-v2">
          {car.pricePerDayDiscounted ? (
            <div className="price-panel">
              <div className="card__pricing-v2 compact">
                <div className="price-inline">
                  <span className="price-new">
                    {fmtPrice(car.pricePerDayDiscounted)} <span className="unit">/{translations.home.CarCard.day}</span>
                  </span>
                  {car.discountMeta?.pct ? (
                    <>
                      <span className="price-old">{fmtPrice(car.discountMeta.basePricePerDay ?? car.pricePerDay)}</span>
                      <span className="pct">-{car.discountMeta.pct}%</span>
                    </>
                  ) : null}
                </div>
              </div>
            </div>
          ) : (
            <div className="price-row-flat">
              <span className="price-new">{fmtPrice(Math.ceil(car.pricePerDay))}</span>
              <span className="price-period">/{translations.home.CarCard.day}</span>
            </div>
          )}
        </div>

        {/* Car Features: Seats, Transmission, Fuel Type */}
        <div className="card__specs">
          <div className="card__spec">
            <i className="bx bx-user"></i>
            <span>{car.seats}</span>
          </div>
          <div className="card__spec">
            <img src="/assets/img/icons/car-parts-01.svg" alt="Transmission" />
            <span>{car.transmission === "Manual" ? "M" : "A"}</span>
          </div>
          <div className="card__spec">
            <img src="/assets/img/icons/car-parts-03.svg" alt="Fuel" />
            <span>
              {car.fuelType === "Gasoline" ? "P" :
               car.fuelType === "Diesel"   ? "D" :
               car.fuelType === "Hybrid"   ? "H" : "E"}
            </span>
          </div>
        </div>

        <div className="delivery-row">
          <span>{car.city}</span>
          {car.availabilityConfirmedToday && (
            <span className="card__confirmed-today">
              <span className="dot" aria-hidden="true" />
              {translations.home.CarCard.confirmedToday}
            </span>
          )}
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
            {car.averageRating && car.totalReviews > 0 ? car.averageRating.toFixed(1) : '5.0'}
          </span>
        </span>
      </div>
    </div>
  );
};

export default CarCard;
