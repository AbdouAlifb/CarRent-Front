import React from "react";
import { Link, useLocation } from "react-router-dom";
import { all_routes } from "../../router/all_routes";
import ImageWithBasePath from "../../../core/data/img/ImageWithBasePath";
import BASE_URL from "../../../config";
import "../../../style/scss/components/CarCards.scss";
import { useLanguage } from "../../../core/context/LanguageContext";

// const OPEN_SEARCH_EVENT = "cardnd:open-search";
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
  registrationYear?: number | string;
  deposit?: number;
   pricePerDayDiscounted?: number;
  discountMeta?: { pct: number; type?: string; fromDays?: number; basePricePerDay?: number };
  deliveryEnabled?: boolean;
  freeDelivery : boolean;
  city : string;
}

interface CarCardsProps {
  cars: Car[];
  wishlist: string[];
  // onRentNow: (carId: string) => void;
  onWishlistClick: (carId: string) => void;
}
export const CarCardsSkeleton: React.FC<{ count?: number }> = ({ count = 8 }) => {
  
  return (
    <section className="car-cards-section">
      <div className="container">
        <div className="car-cards-grid">
          {Array.from({ length: count }).map((_, i) => (
            <div key={i} className="card card--skeleton" aria-hidden="true">
              <div className="card__header">
                <div className="sk sk-text sk-text--lg" />
                <div className="sk sk-text sk-text--sm" />
              </div>
              <div className="card__image-container sk sk-rect" />
              <div className="card__discount-price">
                <div className="sk sk-pill" />
                <div className="sk sk-price" />
              </div>
              <div className="card__specs">
                <div className="sk sk-dot" />
                <div className="sk sk-dot" />
                <div className="sk sk-dot" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

const CarCards: React.FC<CarCardsProps> = ({
  cars,
  wishlist,
  // onRentNow,
  onWishlistClick,
}) => {
    const { translations } = useLanguage();
    const fmtMAD = (n: number) =>
      Number(n).toLocaleString(undefined, { maximumFractionDigits: 0 });
    // How many "best deal" tags to show
    const TOP_BEST = 10;
    const SHOW_DISCOUNT_BANNER = true; 
    const SHOW_BEST_BANNER = false; 
    // Effective per-day price (use discounted if present)
    const unitPrice = (c: Car) =>
      Number(c.pricePerDayDiscounted ?? c.pricePerDay ?? Number.POSITIVE_INFINITY);

    // Pick the TOP_BEST cheapest ids from *current list*
    const bestDealIds = React.useMemo(() => {
      const sorted = [...cars].sort((a, b) => {
        const av = unitPrice(a), bv = unitPrice(b);
        if (av === bv) return String(a._id).localeCompare(String(b._id)); // stable tie-break
        return av - bv;
      });
      return new Set(sorted.slice(0, Math.min(TOP_BEST, sorted.length)).map((x) => x._id));
    }, [cars]);

    const routes = all_routes;
    const { search } = useLocation();

  if (!cars || cars.length === 0) {
    return (
      <section className="car-cards-section">
        <div className="container">
          <div className="no-results">
            <p>{translations.home.CarCard.noResults.pOne}</p>
            <p>{translations.home.CarCard.noResults.pTwo}</p>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="car-cards-section">
      <div className="container">
        <div className="car-cards-grid">
    {cars.map((car) => {
  const hasDiscount = !!car.discountMeta?.pct && car.pricePerDayDiscounted != null;
  const isBestDeal = SHOW_BEST_BANNER && !hasDiscount && bestDealIds.has(car._id);
  const hasBanner = (SHOW_DISCOUNT_BANNER && hasDiscount) || isBestDeal;

  return (
    <div key={car._id} className="card-item">
      <div className={`card ${hasBanner ? "has-deal" : ""}`}>
        {hasBanner && (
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
            <h3 className="card__brand">{car.brand}</h3>
            <p className="card__category">{car.subBrand} {car.registrationYear}</p>
          </div>
          <button
            className={`card__wishlist-btn ${wishlist.includes(car._id) ? "selected" : ""}`}
            onClick={() => onWishlistClick(car._id)}
            title={wishlist.includes(car._id) ? "Remove from wishlist" : "Add to wishlist"}
            aria-label="wishlist"
          >
            <i className={`fas fa-heart ${wishlist.includes(car._id) ? "filled" : ""}`} />
          </button>
        </div>

        <div className="card__image-container">
          <Link to={`${routes.listingDetails}/${car._id}${search}`}>
            <ImageWithBasePath
              src={
                car.images && car.images.length > 0
                  ? `${BASE_URL}/api${car.images[0]}`
                  : "assets/img/cars/voiture_3.jpg"
              }
              className="carimage"
              alt={car.name}
              loading="lazy"
              decoding="async"
              width={384} 
              height={256} 
              fetchpriority="low"
            />
          </Link>
        </div>

        <div className="card__pricing-v2">
          {car.pricePerDayDiscounted ? (
            <div className="price-panel">
              <div className="card__pricing-v2 compact">
                <div className="price-inline">
                  <span className="price-new">
                    {fmtMAD(car.pricePerDayDiscounted)} <span className="unit">MAD/{translations.home.CarCard.day}</span>
                  </span>
                  {car.discountMeta?.pct ? (
                    <>
                      <span className="price-old">{fmtMAD(car.discountMeta.basePricePerDay ?? car.pricePerDay)}</span>
                      <span className="pct">-{car.discountMeta.pct}%</span>
                    </>
                  ) : null}
                </div>
              </div>
            </div>
          ) : (
            <div className="price-row-flat">
              <span className="price-new">{fmtMAD(Math.ceil(car.pricePerDay))}</span>
              <span className="price-currency">MAD</span>
              <span className="price-period">/{translations.home.CarCard.day}</span>
            </div>
          )}
        </div>

        {/* <p style={{ fontSize: '0.80rem', marginLeft: "3px" }}>
          {translations.home.CarCard.Deposit} : {car.deposit} Mad
        </p> */}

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

            <div className={`delivery-row`}>
                <span>
                  {car.city}
                </span>
              </div>

        {/* REMOVED: old in-card delivery-badge */}
      </div>

      {/* NEW: delivery status UNDER the card */}
            {/* {(car.freeDelivery || car.deliveryEnabled) && (
              <div className={`delivery-row ${car.freeDelivery ? "is-free" : "is-available"}`}>
                <i className="bx bx-package" aria-hidden="true" />
                <span>
                  {car.freeDelivery
                    ? (translations.home.CarCard.freeDelivery || " Free Delivery")
                    : (translations.home.CarCard.deliveryAvailable || " Delivery available")}
                </span>
              </div>
            )} */}

          <div className={`minDay-row`}>
            {/* <span>
              {(() => {
                const minDays = (car as any).agencyMinDays ?? 1;
                const unitPrice = car.pricePerDayDiscounted ?? car.pricePerDay;
                const totalForMin = unitPrice * minDays;

                return `MAD${fmtMAD(totalForMin)} ${translations.home.CarCard.for || "for"} ${minDays} ${
                  minDays === 1 
                    ? translations.home.CarCard.day 
                    : translations.home.CarCard.day+"s" || "days"
                }`;
              })()}
            </span> */}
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
                  {/* <span style={{ color: '#666', fontSize: '11px' }}>
                    ({car.totalReviews || 0})
                  </span> */}
                </span>
          </div>
            
          </div>
        );
      })}

        </div>
      </div>
<style>{`
/* Card basics */
.card{ position:relative; overflow:hidden; border-radius:12px; }

/* 1) FULL-BLEED BANNER (flush to rounded corners) */
.card__deal-banner{
  position:absolute; top:0; left:0; right:0; height:32px;
  color:#fff; display:flex; align-items:center; gap:8px;
  padding:0 12px; border-top-left-radius:inherit; border-top-right-radius:inherit;
  z-index:1; font-size:12px; font-weight:700;
  
}
.card__deal-banner.is-discount{ background:#065A2B;justify-content:center;  } /* green */
.card__deal-banner.is-best{ background:#000;
justify-content:center; }     /* red */
.card__deal-banner .bx{ font-size:14px; }

/* keep space if any banner is present */
.card.has-deal .card__header{ padding-top:20px; }

.card__deal-banner .bx{ font-size:14px; }

/* create space so header doesn’t sit under the absolute banner */
.card.has-deal .card__header{ padding-top:20px; } /* 32px + breathing */

/* 2) HEADER ROW WITH WISHLIST ON THE RIGHT */
.card__header{
  display:flex; align-items:baseline; justify-content:space-between;
  padding:0px 5px 6px;
}

/* Wishlist inside header (no absolute) */
.card__wishlist-btn{
  position:static;
  border:0; background:#fff; border-radius:999px;
  width:34px; height:34px;
  display:grid; place-items:center;
  box-shadow:0 2px 8px rgba(0,0,0,.12);
  cursor:pointer;
}
.card__wishlist-btn .fas.fa-heart{ font-size:16px; color:#9CA3AF; }
.card__wishlist-btn .fas.fa-heart.filled{ color:#e11d48; }

/* Brand typography keeps same styles as you had */
.card__brand{ margin:0; font-size:16px; font-weight:700; line-height:1.2; }
.card__category{ margin:2px 0 0; font-size:12px; color:#6b7280; }

/* one grid item containing the card and the row underneath */
.card-item{
  display: flex;
  flex-direction: column;
}

/* delivery line shown under the card */
.delivery-row{
  display: flex;
  align-items: center;
  justify-content: center;
  // margin-Top  :  -20px ; 
  font-size: 12px;
  font-weight: 600;
  color: #065f46;
}

.minDay-row{
  display: flex;
  align-items: center;
  justify-content: center;
  margin-Top  :  -20px ; 
  font-size: 12px;
  font-weight: 500;
  flex-wrap: wrap;
  gap: 2px
}


.delivery-row.is-available{

  color: #374151;
}

.delivery-row .bx{
  font-size: 14px;
}

/* Mobile tighten */
@media (max-width:480px){
  .card__deal-banner{ height:30px; font-size:11px; }
  .card.has-deal .card__header{ padding-top:36px; }
  .card__wishlist-btn{ width:30px; height:30px; }
}

.card__pricing-v2.compact{
  margin:6px 0 0 0;
}

.price-inline{
  display:flex;
  align-items:baseline;
  gap:8px;
  flex-wrap:nowrap;
  white-space:nowrap;
}

.price-new{
  font-weight:700;
  font-size:18px;
  line-height:1;
  color:#0f172a;
}

.unit{
  font-weight:600;
  font-size:11px;
  opacity:.85;
  margin-left:4px;
}

.price-old{
  text-decoration:line-through;
  color:#9ca3af;
  font-weight:600;
  font-size:12px;
  line-height:1;
}

.pct{
  font-weight:700;
  font-size:11px;
  color:#0a7a3c;
  background:#e8f6ee;
  border:1px solid #daf0e4;
  padding:2px 6px;
  border-radius:999px;
  line-height:1;
}

.price-hint{
  margin-top:4px;
  font-size:11px;
  color:#6b7280;
}

/* smaller on mobile */
@media (max-width:480px){
  .price-new{ font-size:16px; }
  .price-old{ font-size:11px; }
  .pct{ font-size:10px; padding:2px 5px; }
}

/* wrapper keeps things from stretching the card */
.card__pricing-v2{ margin:8px 2px 0 2px; }

/* flat row when no discount */
.price-row-flat{ display:flex; align-items:baseline; gap:8px; flex-wrap:wrap; }

/* tinted panel layout */
.price-panel{
  background:#f4fbf6;               /* very light green */
  border:1px solid #dff3e7;
  border-radius:12px;
  padding:8px 10px;
  display:grid;
  gap:8px;
}

/* top row: left pill, empty right spacer (keeps structure tidy) */
.panel-top{ display:flex; align-items:center; justify-content:space-between; }
.discount-pill{
  display:inline-flex; align-items:center; justify-content:center;
  height:22px; padding:0 10px; border-radius:10px;
  background:#0a7a3c; color:#fff; font-size:12px;
}

/* main row: new price left, old price right */
.panel-main{
  display:flex; align-items:baseline; justify-content:space-between; gap:10px;
}
.main-left{ display:flex; align-items:baseline; gap:8px; flex-wrap:wrap; min-width:0; }

/* typography */
.price-new{ font-weight:500; font-size:18px; color:#0f172a; line-height:1; }
.price-old{
  text-decoration:line-through; color:#9ca3af; font-weight:600; font-size:13px; line-height:1;
}
.price-currency{ font-weight:700; font-size:11px; color:#111; opacity:.85; }
.price-period{ font-weight:600; font-size:11px; color:#6b7280; }

/* responsive tightening */
@media (max-width:480px){
  .price-new{ font-size:16px; }
  .price-old{ font-size:12px; }
  .discount-pill{ height:20px; font-size:11px; padding:0 8px; }
  .price-panel{ padding:8px; }
}
  .card__deal-banner span{
  flex: 1 1 auto;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  text-align: center;
}
@media (max-width: 420px){
  .card__deal-banner{ height:28px; font-size:10.5px; padding:0 8px; }
  .card.has-deal .card__header{ padding-top:32px; } /* keep header clear of banner */
}
/* super-narrow devices: drop the icon to gain space */
@media (max-width: 340px){
  .card__deal-banner .bx{ display:none; }
}

/* 2) Price row: let it wrap; if tight, push -% to the next line cleanly */
@media (max-width: 420px){
  .price-inline{
    flex-wrap: wrap;       /* was nowrap */
    white-space: normal;   /* allow wrapping inside */
    column-gap: 6px;
    row-gap: 2px;
  }
  .price-inline .price-old{ order: 2; } /* old price before % */
  .price-inline .pct{
    order: 3;
    margin-left: 0;        /* no forced spacing that causes overflow */
    flex: 0 0 auto;
  }
  .price-inline .unit{ font-size: 10px; }
  .price-new{ font-size: 16px; }        /* tighten a bit */
  .price-old{ font-size: 11px; }
}
  .delivery-badge{
  display: flex;
  align-items: center;
  justify-content: center; 
  gap: 6px;
  padding: 4px 10px;
  margin: 10px auto 0;   
  background: #f0fdf4;
  border: 1px solid #86efac;
  border-radius: 6px;
  font-size: 12px;
  font-weight: 600;
  color: #065f46;
  width: fit-content;
}
.delivery-badge .bx{
  font-size: 14px;
}
`}</style>




    </section>
  );
};

export default CarCards;
