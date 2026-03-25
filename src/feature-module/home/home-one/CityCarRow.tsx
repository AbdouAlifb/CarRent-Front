import React, { useRef, useState, useEffect } from "react";
import CarCards from "./CarCards";
import "../../../style/stylesheet/CityCarRow.css";
import { useLanguage } from "../../../core/context/LanguageContext";
import { Link } from "react-router-dom";


interface Car {
  _id: string;
  brand: string;
  subBrand: string;
  transmission: string;
  fuelType: string;
  seats: number;
  pricePerDay: number;
  pricePerDayDiscounted?: number;
  images: string[];
  city: string;
  category?: string;
  registrationYear?: number;
  name?: string;
  discount?: boolean;
  deposit?: number;
  discountMeta?: {
    pct: number;
    type?: string;
    fromDays?: number;
    basePricePerDay?: number
  };
  deliveryEnabled?: boolean;
  freeDelivery?: boolean;
  averageRating?: number;
  totalReviews?: number;
  agencyMinDays?: number;
}

interface Bike {
  _id: string;
  brand: string;
  model?: string;
  engineCC: number;
  pricePerDay: number;
  images: string[];
  city: string;
  bikeType?: string;
}



interface CityCarRowProps {
  city: string;
  cars: Car[];
  bikes?: Bike[];
  wishlist: string[];
  onWishlistClick: (carId: string) => void;
  vehicleType?: 'cars' | 'bikes';
}

const CityCarRow: React.FC<CityCarRowProps> = ({
  city,
  cars,
  bikes = [],
  wishlist,
  onWishlistClick,
  vehicleType = 'cars',
}) => {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [showLeftArrow, setShowLeftArrow] = useState(false);
  const [showRightArrow, setShowRightArrow] = useState(true);
  const { translations } = useLanguage();

  // Combine cars and bikes for display
  const allVehicles = [...cars, ...bikes];

  const checkScrollPosition = () => {
    if (!scrollRef.current) return;
    const { scrollLeft, scrollWidth, clientWidth } = scrollRef.current;
    setShowLeftArrow(scrollLeft > 0);
    setShowRightArrow(scrollLeft < scrollWidth - clientWidth - 10);
  };

  const scroll = (direction: "left" | "right") => {
    if (!scrollRef.current) return;
    const scrollAmount = direction === "left" ? -400 : 400;
    scrollRef.current.scrollBy({ left: scrollAmount, behavior: "smooth" });
    setTimeout(checkScrollPosition, 300);
  };

  useEffect(() => {
    checkScrollPosition();
    const ref = scrollRef.current;
    if (ref) {
      ref.addEventListener("scroll", checkScrollPosition);
      window.addEventListener("resize", checkScrollPosition);
      return () => {
        ref.removeEventListener("scroll", checkScrollPosition);
        window.removeEventListener("resize", checkScrollPosition);
      };
    }
  }, [allVehicles]);

  if (!allVehicles || allVehicles.length === 0) {
    return null;
  }

useEffect(() => {
  const updateArrowVisibility = () => {
    if (window.innerWidth <= 768) {
      setShowLeftArrow(false);
      setShowRightArrow(false);
      return;
    }
    checkScrollPosition();
  };

  updateArrowVisibility();
  const ref = scrollRef.current;
  if (ref) {
    ref.addEventListener("scroll", checkScrollPosition);
    window.addEventListener("resize", updateArrowVisibility);
    return () => {
      ref.removeEventListener("scroll", checkScrollPosition);
      window.removeEventListener("resize", updateArrowVisibility);
    };
  }
}, [cars]);


return (
  <div className="city-car-section">
    <div className="city-container">
        <Link to={`/listings/listing-grid?city=${encodeURIComponent(city)}`} className="city-title-link">
          <h2 className="city-title">
            {vehicleType === 'bikes' ? translations.home.MotosIn : translations.home.CarsIn}{city} <span><i className="fas fa-chevron-right"></i></span>
          </h2>
        </Link>      
      <div className="city-cars-wrapper">
        <button
          className="scroll-arrow scroll-arrow-left"
          onClick={() => scroll("left")}
          aria-label="Scroll left"
          disabled={!showLeftArrow}
          style={{ display: window.innerWidth <= 768 ? 'none' : 'flex' }}
        >
          <i className="fas fa-chevron-left"></i>
        </button>

        <div className="city-cars-scroll" ref={scrollRef}>
          <CarCards
            cars={allVehicles as any}
            wishlist={wishlist}
            onWishlistClick={onWishlistClick}
          />
        </div>

        <button
          className="scroll-arrow scroll-arrow-right"
          onClick={() => scroll("right")}
          aria-label="Scroll right"
          disabled={!showRightArrow}
          style={{ display: window.innerWidth <= 768 ? 'none' : 'flex' }}
        >
          <i className="fas fa-chevron-right"></i>
        </button>
      </div>
    </div>
  </div>
);
};

export default CityCarRow;