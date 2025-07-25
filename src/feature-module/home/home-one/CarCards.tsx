import React from "react";
import { Link } from "react-router-dom";
import { all_routes } from "../../router/all_routes";
import ImageWithBasePath from "../../../core/data/img/ImageWithBasePath";
import BASE_URL from "../../../config";
import "../../../style/scss/components/CarCards.scss";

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
  onRentNow: (carId: string) => void;
  onWishlistClick: (carId: string) => void;
}

const CarCards: React.FC<CarCardsProps> = ({
  cars,
  wishlist,
  onRentNow,
  onWishlistClick,
}) => {
  const routes = all_routes;

  if (!cars || cars.length === 0) {
    return (
      <section className="car-cards-section">
        <div className="container">
          <div className="no-results">
            <p>No cars available for the selected criteria.</p>
            <p>Please adjust your search parameters.</p>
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
                  <h3 className="card__brand">{car.name}</h3>
                  <p className="card__category">{car.category}</p>
                </div>
              </div>

              {/* Image */}
              <div className="card__image-container">
                <Link to={`${routes.listingDetails}/${car._id}`}>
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
                    {`${car.pricePerDay} MAD /day`}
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
                  <span className="card__period">/day</span>
                </div>
              </div>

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
              <div className="card__button-wrapper">
                <button
                  className="card__reserve-btn"
                  onClick={() => onRentNow(car._id)}
                >
                  Reserve This Car
                </button>
              </div>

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
                  <span className="card__total-period"> for 3 days</span>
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
                className={`fav-icon ${wishlist.includes(car._id) ? "selected" : ""}`}
                onClick={() => onWishlistClick(car._id)}
                style={{
                  position: "absolute",
                  top: "12px",
                  right: "12px",
                  background: "white",
                  border: "none",
                  borderRadius: "50%",
                  width: "28px",
                  height: "28px",
                  alignItems: "center",
                  justifyContent: "center",
                  boxShadow: "0 2px 8px rgba(0,0,0,0.1)",
                  cursor: "pointer",
                  zIndex: 2,
                }}
              >
                <i className="feather icon-heart" />
              </button>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default CarCards;
