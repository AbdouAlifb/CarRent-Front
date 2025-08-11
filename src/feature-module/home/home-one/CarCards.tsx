import React from "react";
import { Link, useLocation } from "react-router-dom";
import { all_routes } from "../../router/all_routes";
import ImageWithBasePath from "../../../core/data/img/ImageWithBasePath";
import BASE_URL from "../../../config";
import "../../../style/scss/components/CarCards.scss";
import { useLanguage } from "../../../core/context/LanguageContext";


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
}

interface CarCardsProps {
  cars: Car[];
  wishlist: string[];
  // onRentNow: (carId: string) => void;
  onWishlistClick: (carId: string) => void;
}

const CarCards: React.FC<CarCardsProps> = ({
  cars,
  wishlist,
  // onRentNow,
  onWishlistClick,
}) => {
    const { translations } = useLanguage();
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
          {cars.map((car) => (
            <div key={car._id} className="card" data-aos="fade-up">
              {/* Header */}
              <div className="card__header">
                <div className="card__brand-info">
                  <h3 className="card__brand">{car.brand}</h3>
                  <p className="card__category">{car.subBrand}</p>
                </div>
              </div>

              {/* Image */}
              <div className="card__image-container">
                <Link to={`${routes.listingDetails}/${car._id}${search}`}>
                  <ImageWithBasePath
                    src={
                      car.images && car.images.length > 0
                        ? `${BASE_URL}/api/uploads/${car.images[0]}`
                        : "assets/img/cars/voiture_3.jpg"
                    }
                    className="carimage"
                    alt={car.name}
                  />
                </Link>
              </div>

              <div className="card__discount-price">
                {/* Discount */}
                {/* {car.discount && ( */}
                <div className="card__discount">
                  <span className="card__discount-badge">-20%</span>
                  <span className="card__discount-text">
                    {`${car.pricePerDay} MAD /`}{translations.home.CarCard.day}
                  </span>
                </div>
                {/* )} */}

                {/* Price */}
                <div className="card__price">
                  <span className="card__amount">
                    {/* {car.discount
                    ?  */}
                    {(car.pricePerDay * 0.8).toFixed(2)} MAD
                    {/* : `${car.pricePerDay} MAD`} */}
                  </span>
                  <span className="card__period">/{translations.home.CarCard.day}</span>
                </div>
              </div>
                <p style={{ fontSize: '0.75rem', margin: 0 /* ≈14 px, tweak as needed */ }}>
                {translations.home.CarCard.Deposit} : {car.deposit} Mad</p>

              {/* Specifications */}
              <div className="card__specs">
                <div className="card__spec">
                  <img src="/assets/img/icons/car-parts-06.svg" alt="Seats" />
                  <span>{car.seats}</span>
                </div>
                <div className="card__spec">
                  <img
                    src="/assets/img/icons/car-parts-01.svg"
                    alt="Transmission"
                  />
                  <span>{car.transmission === "Manual" ? "M" : "A"}</span>
                </div>
                <div className="card__spec">
                  <img src="/assets/img/icons/car-parts-03.svg" alt="Fuel" />
                  <span>
                    {car.fuelType === "Gasoline"
                      ? "P"
                      : car.fuelType === "Diesel"
                        ? "D"
                        : car.fuelType === "Hybrid"
                          ? "H"
                          : "E"}
                  </span>
                </div>
              </div>

              {/* Reserve Button */}
              {/* <div className="card__button-wrapper">
                <button
                  className="card__reserve-btn"
                  onClick={() => onRentNow(car._id)}
                >
                  Reserve This Car
                </button>
              </div> */}

              {/* Footer */}
              <div className="card__footer">
                <div className="card__total">
                  {/* {car.discount && ( */}
                  <span className="card__original-total">
                    MAD{(car.pricePerDay * 3).toFixed(2)}
                  </span>
                  {/* )} */}
                  <span
                    className={
                      //   car.discount
                      // ?
                      "card__discounted-total"
                      // : "card__total-amount"
                    }
                  >
                    MAD
                    {
                      // car.discount
                      //   ?
                      (car.pricePerDay * 0.8 * 3).toFixed(0)
                      //   : car.pricePerDay * 3
                    }
                  </span>
                  <span className="card__total-period"> {translations.home.CarCard.for} 3 {translations.home.CarCard.day}s</span>
                </div>
                <div className="card__rating">
                  <i className="fas fa-star"></i>
                  <span>
                    {car.averageRating || "4.67"}({car.totalReviews || "155"})
                  </span>
                </div>
              </div>

              {/* Wishlist Button */}
              <button
                className={`card__wishlist-btn ${wishlist.includes(car._id) ? "selected" : ""}`}
                onClick={() => onWishlistClick(car._id)}
                title={wishlist.includes(car._id) ? "Remove from wishlist" : "Add to wishlist"}
              >
                <i className={`fas fa-heart ${wishlist.includes(car._id) ? "filled" : ""}`} />
              </button>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default CarCards;
