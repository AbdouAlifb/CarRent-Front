import React, { useState, useRef, useCallback } from "react";
import "../../style/scss/components/FilterModal.scss";
import { useLanguage } from "../../core/context/LanguageContext";

interface FilterModalProps {
  isOpen: boolean;
  onClose: () => void;
  onApplyFilters: (filters: FilterState) => void;
  onClearAll: () => void;
  categories: { id: string; name: string }[];
  cars: any[];
}

interface FilterState {
  vehicleTypes: string[];
  transmission: string;
  priceRange: {
    min: number;
    max: number;
  };
  fuelType: string[];
  vehicleCategories: string[];
  seats: number;
}

const FilterModal: React.FC<FilterModalProps> = ({
  isOpen,
  onClose,
  onApplyFilters,
  onClearAll,
  categories,
  cars,
}) => {
  const [filters, setFilters] = useState<FilterState>({
    vehicleTypes: [],
    transmission: "both",
    priceRange: {
      min: 0,
      max: 5000,
    },
    fuelType: [],
    vehicleCategories: [],
    seats: 2,
  });

  const { translations } = useLanguage();
  const sliderRef = useRef<HTMLDivElement>(null);
  const isDragging = useRef({ min: false, max: false });
  const transmissionTypes = [
    {
      id: "both",
      label: translations.home.FiltersModal.transmissionTypes.both,
    },
    {
      id: "automatic",
      label: translations.home.FiltersModal.transmissionTypes.automatic,
    },
    {
      id: "manual",
      label: translations.home.FiltersModal.transmissionTypes.manual,
    },
  ];

  const fuelTypes = [
    {
      id: "Gasoline",
      label: translations.home.FiltersModal.fuelTypes.gasoline,
    },
    { id: "Diesel", label: translations.home.FiltersModal.fuelTypes.diesel },
    { id: "Hybrid", label: translations.home.FiltersModal.fuelTypes.hybrid },
    {
      id: "Electric",
      label: translations.home.FiltersModal.fuelTypes.electric,
    },
  ];

  const handleTransmissionChange = (transmissionId: string) => {
    setFilters((prev) => ({
      ...prev,
      transmission: transmissionId,
    }));
  };

  const handlePriceRangeChange = (field: "min" | "max", value: number) => {
    setFilters((prev) => ({
      ...prev,
      priceRange: {
        ...prev.priceRange,
        [field]: value,
      },
    }));
  };

  const handleFuelTypeChange = (fuelId: string) => {
    setFilters((prev) => ({
      ...prev,
      fuelType: prev.fuelType.includes(fuelId)
        ? prev.fuelType.filter((f) => f !== fuelId)
        : [...prev.fuelType, fuelId],
    }));
  };

  const handleVehicleCategoryChange = (categoryId: string) => {
    setFilters((prev) => ({
      ...prev,
      vehicleCategories: prev.vehicleCategories.includes(categoryId)
        ? prev.vehicleCategories.filter((c) => c !== categoryId)
        : [...prev.vehicleCategories, categoryId],
    }));
  };

  const handleSeatsChange = (value: number) => {
    const seatValues = [2, 4, 5, 7, 9];
    const seatCount = seatValues[value];
    setFilters((prev) => ({
      ...prev,
      seats: seatCount,
    }));
  };

  const handleClearAll = () => {
    setFilters({
      vehicleTypes: [],
      transmission: "both",
      priceRange: {
        min: 0,
        max: 5000,
      },
      fuelType: [],
      vehicleCategories: [],
      seats: 2,
    });
    onClearAll();
  };

  const handleApplyFilters = () => {
    console.log("Applying filters:", filters);
    onApplyFilters(filters);
    onClose();
  };


  const getPositionFromValue = (value: number) => {
    const minPrice = 0;
    const maxPrice = 5000;
    return ((value - minPrice) / (maxPrice - minPrice)) * 100;
  };

  const getValueFromPosition = (position: number) => {
    const minPrice = 0;
    const maxPrice = 5000;
    return Math.round(minPrice + (position / 100) * (maxPrice - minPrice));
  };

  const handleMouseDown = (type: "min" | "max") => (e: React.MouseEvent) => {
    e.preventDefault();
    isDragging.current[type] = true;
    document.addEventListener("mousemove", handleMouseMove);
    document.addEventListener("mouseup", handleMouseUp);
  };

  const handleMouseMove = useCallback(
    (e: MouseEvent) => {
      if (
        !sliderRef.current ||
        (!isDragging.current.min && !isDragging.current.max)
      )
        return;

      const rect = sliderRef.current.getBoundingClientRect();
      const position = Math.max(
        0,
        Math.min(100, ((e.clientX - rect.left) / rect.width) * 100)
      );
      const value = getValueFromPosition(position);

      if (isDragging.current.min) {
        const newMin = Math.min(value, filters.priceRange.max - 100);
        handlePriceRangeChange("min", newMin);
      }

      if (isDragging.current.max) {
        const newMax = Math.max(value, filters.priceRange.min + 100);
        handlePriceRangeChange("max", newMax);
      }
    },
    [filters.priceRange]
  );

  const handleMouseUp = useCallback(() => {
    isDragging.current = { min: false, max: false };
    document.removeEventListener("mousemove", handleMouseMove);
    document.removeEventListener("mouseup", handleMouseUp);
  }, [handleMouseMove]);

  const handleTouchStart = (type: "min" | "max") => (e: React.TouchEvent) => {
    e.preventDefault();
    isDragging.current[type] = true;
    document.addEventListener("touchmove", handleTouchMove, { passive: false });
    document.addEventListener("touchend", handleTouchEnd);
  };

  const handleTouchMove = useCallback(
    (e: TouchEvent) => {
      e.preventDefault();
      if (
        !sliderRef.current ||
        (!isDragging.current.min && !isDragging.current.max)
      )
        return;

      const touch = e.touches[0];
      const rect = sliderRef.current.getBoundingClientRect();
      const position = Math.max(
        0,
        Math.min(100, ((touch.clientX - rect.left) / rect.width) * 100)
      );
      const value = getValueFromPosition(position);

      if (isDragging.current.min) {
        const newMin = Math.min(value, filters.priceRange.max - 100);
        handlePriceRangeChange("min", newMin);
      }

      if (isDragging.current.max) {
        const newMax = Math.max(value, filters.priceRange.min + 100);
        handlePriceRangeChange("max", newMax);
      }
    },
    [filters.priceRange]
  );

  const handleTouchEnd = useCallback(() => {
    isDragging.current = { min: false, max: false };
    document.removeEventListener("touchmove", handleTouchMove);
    document.removeEventListener("touchend", handleTouchEnd);
  }, [handleTouchMove]);

  const minPosition = getPositionFromValue(filters.priceRange.min);
  const maxPosition = getPositionFromValue(filters.priceRange.max);

  const calculateHistogram = () => {
    const minPrice = 0;
    const maxPrice = 5000;
    const binCount = 50;
    const binSize = 100;
    const bins = new Array(binCount).fill(0);

    cars.forEach((car) => {
      const price = car.price || car.pricePerDay || 0;
      if (price >= minPrice && price <= maxPrice) {
        const binIndex = Math.min(
          Math.floor((price - minPrice) / binSize),
          binCount - 1
        );
        bins[binIndex]++;
      }
    });

    const maxCount = Math.max(...bins, 1);
    return bins.map((count) => Math.max((count / maxCount) * 100, 5));
  };

  if (!isOpen) return null;

  return (
    <div className="filter-modal-overlay" onClick={onClose}>
      <div className="filter-modal" onClick={(e) => e.stopPropagation()}>
        <div className="filter-modal-header">
          <h3>{translations.home.Filters}</h3>
          <button className="close-btn" onClick={onClose}>
            <i className="bx bx-x"></i>
          </button>
        </div>

        <div className="filter-modal-content">
          {/* Vehicle Categories */}
          <div className="filter-section">
            <h4>{translations.home.FiltersModal.categories}</h4>
            <div className="vehicle-categories-grid">
              {categories.map((category) => (
                <button
                  key={category.name}
                  className={`category-btn ${filters.vehicleCategories.includes(category.name) ? "active" : ""}`}
                  onClick={() => handleVehicleCategoryChange(category.name)}
                >
                  {category.name}
                </button>
              ))}
            </div>
          </div>

          {/* Transmission */}
          <div className="filter-section">
            <h4>{translations.home.FiltersModal.transmission}</h4>
            <div className="transmission-section">
              <div className="transmission-options">
                {transmissionTypes.map((transmission, index) => (
                  <button
                    key={transmission.id}
                    className={`transmission-btn ${
                      filters.transmission === transmission.id ? "active" : ""
                    } ${index !== 0 ? "with-divider" : ""}`}
                    onClick={() => handleTransmissionChange(transmission.id)}
                  >
                    {transmission.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Price Range */}
          <div className="filter-section">
            <h4>{translations.home.FiltersModal.price}</h4>
            <p className="price-subtitle">
              {translations.home.FiltersModal.priceNote}
            </p>

            <div className="price-range-container">
              <div className="price-range-visual">
                <div className="price-histogram" ref={sliderRef}>
                  <div className="histogram-bars">
                    {calculateHistogram().map((height, i) => (
                      <div
                        key={i}
                        className="histogram-bar"
                        style={{ height: `${height}%` }}
                      />
                    ))}
                  </div>

                  {/* Slider Track */}
                  <div className="slider-track">
                    {/* Selected Range */}
                    <div
                      className="selected-range"
                      style={{
                        left: `${minPosition}%`,
                        width: `${maxPosition - minPosition}%`,
                      }}
                    />

                    {/* Min Handle */}
                    <div
                      className="slider-handle min-handle"
                      style={{ left: `${minPosition}%` }}
                      onMouseDown={handleMouseDown("min")}
                      onTouchStart={handleTouchStart("min")}
                    />

                    {/* Max Handle */}
                    <div
                      className="slider-handle max-handle"
                      style={{ left: `${maxPosition}%` }}
                      onMouseDown={handleMouseDown("max")}
                      onTouchStart={handleTouchStart("max")}
                    />
                  </div>
                </div>
              </div>

              <div className="price-inputs">
                <div className="price-input-group">
                  <label>Minimum</label>
                  <input
                    type="number"
                    value={filters.priceRange.min}
                    onChange={(e) =>
                      handlePriceRangeChange("min", parseInt(e.target.value))
                    }
                    min="0"
                    max="5000"
                  />
                </div>
                <div className="price-input-group">
                  <label>Maximum</label>
                  <input
                    type="number"
                    value={filters.priceRange.max}
                    onChange={(e) =>
                      handlePriceRangeChange("max", parseInt(e.target.value))
                    }
                    min="0"
                    max="5000"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Fuel Type */}
          <div className="filter-section">
            <h4>{translations.home.FiltersModal.Fuel}</h4>
            <div className="fuel-type-grid">
              {fuelTypes.map((fuel) => (
                <button
                  key={fuel.id}
                  className={`fuel-btn ${filters.fuelType.includes(fuel.id) ? "active" : ""}`}
                  onClick={() => handleFuelTypeChange(fuel.id)}
                >
                  {fuel.label}
                </button>
              ))}
            </div>
          </div>

          {/* Seats */}
          <div className="filter-section">
            <h4>{translations.home.FiltersModal.Seats}</h4>
            <div className="seats-range-container">
              <div className="seats-labels">
                <span className="seat-label">2</span>
                <span className="seat-label">4</span>
                <span className="seat-label">5</span>
                <span className="seat-label">7</span>
                <span className="seat-label">9</span>
              </div>
              <div className="seats-slider-wrapper">
                <input
                  type="range"
                  min="0"
                  max="4"
                  step="1"
                  value={[2, 4, 5, 7, 9].indexOf(filters.seats)}
                  onChange={(e) => handleSeatsChange(parseInt(e.target.value))}
                  className="seats-slider"
                />
              </div>
            </div>
          </div>
        </div>

        <div className="filter-modal-footer">
          <button className="clear-all-btn" onClick={handleClearAll}>
            {translations.home.FiltersModal.Clear}
          </button>
          <button className="apply-filters-btn" onClick={handleApplyFilters}>
            {translations.home.FiltersModal.Show}
          </button>
        </div>
      </div>
    </div>
  );
};

export default FilterModal;
