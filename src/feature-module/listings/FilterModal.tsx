import React, { useState } from "react";
import "../../style/scss/components/FilterModal.scss";
import { useLanguage } from "../../core/context/LanguageContext";

interface FilterModalProps {
  isOpen: boolean;
  onClose: () => void;
  onApplyFilters: (filters: FilterState) => void;
  onClearAll: () => void;
  categories: { id: string; name: string }[];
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
}) => {
  const [filters, setFilters] = useState<FilterState>({
    vehicleTypes: [],
    transmission: "both",
    priceRange: {
      min: 0,
      max: 27000,
    },
    fuelType: [],
    vehicleCategories: [],
    seats: 2,
  });

  const { translations } = useLanguage();
  const transmissionTypes = [
    { id: "both", label: translations.home.FiltersModal.transmissionTypes.both },
    { id: "automatic", label: translations.home.FiltersModal.transmissionTypes.automatic },
    { id: "manual", label: translations.home.FiltersModal.transmissionTypes.manual },
  ];

  const fuelTypes = [
    { id: "Gasoline", label: translations.home.FiltersModal.fuelTypes.gasoline },
    { id: "Diesel", label: translations.home.FiltersModal.fuelTypes.diesel },
    { id: "Hybrid", label: translations.home.FiltersModal.fuelTypes.hybrid },
    { id: "Electric", label: translations.home.FiltersModal.fuelTypes.electric },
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
        max: 27000,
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
            <p className="price-subtitle">{translations.home.FiltersModal.priceNote}</p>

            <div className="price-range-container">
              <div className="price-range-visual">
                <div className="price-histogram">
                  <div className="histogram-bars">
                    {Array.from({ length: 20 }, (_, i) => (
                      <div
                        key={i}
                        className="histogram-bar"
                        style={{ height: `${Math.random() * 100}%` }}
                      />
                    ))}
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
                    max="50000"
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
                    max="50000"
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
