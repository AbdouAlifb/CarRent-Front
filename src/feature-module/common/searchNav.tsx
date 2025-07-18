import React, { useState, useRef, useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { Calendar } from "primereact/calendar";
import Select from "react-select";
import { toast } from "react-toastify";
import { cities, timeOptions } from "../../core/data/dest_time/dest_time";
import "../../style/stylesheet/searchNav.css";
import { useLanguage } from "../../core/context/LanguageContext";

interface SearchNavProps {
  isVisible: boolean;
  toggleSearchVisibility: () => void;
}

const SearchNav: React.FC<SearchNavProps> = ({ isVisible }) => {
  const { translations } = useLanguage();
  const navigate = useNavigate();
  const location = useLocation();
  const params = new URLSearchParams(location.search);
  const initialCity = params.get("city") || "";
  const initialDate1 = params.get("startDate")
    ? new Date(params.get("startDate")!)
    : null;
  const initialDate2 = params.get("returnDate")
    ? new Date(params.get("returnDate")!)
    : null;
  const initialPickupTime = params.get("pickupTime") || "12:00";
  const initialReturnTime = params.get("returnTime") || "12:00";

  const [city, setCity] = useState(initialCity);
  const [date1, setDate1] = useState<Date | null>(initialDate1);
  const [date2, setDate2] = useState<Date | null>(initialDate2);
  const [pickupTime, setPickupTime] = useState(initialPickupTime);
  const [returnTime, setReturnTime] = useState(initialReturnTime);
  const [searchValue, setSearchValue] = useState(initialCity);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [showMobileModal, setShowMobileModal] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [activeField, setActiveField] = useState<string | null>(null);

  const searchRef = useRef<HTMLDivElement>(null);

  const [isScrolled, setIsScrolled] = useState(false);

  useEffect(() => {
    if (showMobileModal) {
      document.body.style.overflow = "hidden"; 
    } else {
      document.body.style.overflow = "";
    }
  }, [showMobileModal]);

  useEffect(() => {
    const handleScroll = () => {
      if (window.scrollY > 50) {
        setIsScrolled(true);
      } else {
        setIsScrolled(false);
      }
    };
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    const handleResize = () => {
      setIsMobile(window.innerWidth < 992);
    };

    handleResize();
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        searchRef.current &&
        !searchRef.current.contains(event.target as Node)
      ) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!city) {
      toast(translations.search.selectCity);
      return;
    }

    const queryParams = new URLSearchParams();
    queryParams.append("city", city);

    if (date1) {
      queryParams.append("startDate", formatDateForAPI(date1));
    }
    if (date2) {
      queryParams.append("returnDate", formatDateForAPI(date2));
    }
    if (pickupTime) {
      queryParams.append("pickupTime", pickupTime);
    }
    if (returnTime) {
      queryParams.append("returnTime", returnTime);
    }

    navigate(`/listings/listing-grid?${queryParams.toString()}`);
    setShowMobileModal(false);
  };

  const formatDateForAPI = (date: Date) => {
    return date.toISOString().split("T")[0];
  };

  const handleCitySelect = (cityName: string) => {
    setCity(cityName);
    setSearchValue(cityName);
    setShowSuggestions(false);
    setActiveField(null);
  };

  const clearAll = () => {
    setCity("");
    setSearchValue("");
    setDate1(null);
    setDate2(null);
    setPickupTime("12:00");
    setReturnTime("12:00");
    setActiveField(null);
  };

  const handleFieldClick = (fieldName: string) => {
    setActiveField(activeField === fieldName ? null : fieldName);
  };

  const formatDisplayDate = (date: Date | null) => {
    if (!date) return translations.search.addDates;
    return date.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
    });
  };

  const formatDisplayTime = (time: string) => {
    return time || "12:00";
  };

  if (!isVisible) {
    return null;
  }

  // Mobile button view
  if (isMobile && !showMobileModal && isVisible) {
    return (
      <div className={`search-nav-container ${isScrolled ? "shrink" : ""}`}>
        <div className="search-nav-form">
          <div className="mobile-search-button-container">
            <button
              className="mobile-search-button"
              onClick={() => {
                setShowMobileModal(true);
                setActiveField("where");
              }}
            >
              <i className="fa fa-search" />
              <span>{translations.search.startSearch}</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Mobile modal view
  if (isMobile && showMobileModal && isVisible) {
    return (
      <div className="mobile-search-modal">
        <div className="mobile-search-modal-content">
          <div className="mobile-search-header">
            <button
              className="modal-close-button"
              onClick={() => setShowMobileModal(false)}
            >
              <i className="fa fa-times" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="mobile-search-form">
            {/* Where Field */}
            <div
              className={`mobile-field-container ${activeField === "where" ? "active" : ""}`}
            >
              <div
                className="mobile-field-header"
                onClick={() => handleFieldClick("where")}
              >
                <h3>{translations.search.where}</h3>
                <div className="mobile-field-value">
                  {city || translations.search.placeholder}
                </div>
              </div>

              {activeField === "where" && (
                <div className="mobile-field-content">
                  <div
                    className="mobile-search-input-container"
                    ref={searchRef}
                  >
                    <input
                      type="text"
                      value={searchValue}
                      onChange={(e) => {
                        setSearchValue(e.target.value);
                        setCity(e.target.value);
                        setShowSuggestions(true);
                      }}
                      onFocus={() => {
                        setShowSuggestions(true);
                      }}
                      placeholder={translations.search.placeholder}
                      className="mobile-search-input"
                    />
                    {showSuggestions && (
                      <div className="mobile-suggestions-dropdown">
                        <div className="suggestions-header">
                          {translations.search.suggested}
                        </div>
                        {cities
                          .filter((c) =>
                            c.name
                              .toLowerCase()
                              .includes(searchValue.toLowerCase())
                          )
                          .map((c, idx) => (
                            <div
                              key={idx}
                              className="suggestion-item"
                              onClick={() => handleCitySelect(c.name)}
                            >
                              <div
                                className="suggestion-icon-wrapper"
                                style={{ backgroundColor: c.color }}
                              >
                                <i
                                  className={c.icon}
                                  style={{ color: "white" }}
                                ></i>
                              </div>
                              <div className="suggestion-content">
                                <div className="suggestion-title">{c.name}</div>
                                <div className="suggestion-description">
                                  {c.description}
                                </div>
                              </div>
                            </div>
                          ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Pickup Field */}
            <div
              className={`mobile-field-container ${activeField === "pickup" ? "active" : ""}`}
            >
              <div
                className="mobile-field-header"
                onClick={() => handleFieldClick("pickup")}
              >
                <h3>{translations.search.pickup}</h3>
                <div className="mobile-field-value">
                  {formatDisplayDate(date1)} · {formatDisplayTime(pickupTime)}
                </div>
              </div>

              {activeField === "pickup" && (
                <div className="mobile-field-content">
                  <div className="mobile-date-time-row">
                    <div className="mobile-date-field">
                      <label>{translations.search.pickupDate}</label>
                      <Calendar
                        value={date1}
                        onChange={(e) => setDate1(e.value as Date)}
                        placeholder={translations.search.addDates}
                        className="mobile-calendar-input"
                        minDate={new Date()}
                        showIcon={false}
                      />
                    </div>
                    <div className="mobile-time-field">
                      <label>{translations.search.pickupTime}</label>
                      <Select
                        options={timeOptions}
                        value={timeOptions.find(
                          (option) => option.value === pickupTime
                        )}
                        onChange={(selected) => setPickupTime(selected!.value)}
                        className="mobile-time-select"
                        styles={{
                          option: (provided, state) => ({
                            ...provided,
                            backgroundColor: state.isSelected
                              ? "#333"
                              : state.isFocused
                                ? "#f0f0f0"
                                : "#fff",
                            color: state.isSelected ? "#fff" : "#333",
                          }),
                          control: (provided) => ({
                            ...provided,
                            borderRadius: "20px",
                            border: "1px solid #e5e5e5",
                            minHeight: "50px",
                            padding: "0 8px",
                            boxShadow: "none",
                            "&:hover": {
                              borderColor: "#ccc",
                            },
                          }),
                          menu: (provided) => ({
                            ...provided,
                            borderRadius: "20px",
                          }),
                        }}
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Return Field */}
            <div
              className={`mobile-field-container ${activeField === "return" ? "active" : ""}`}
            >
              <div
                className="mobile-field-header"
                onClick={() => handleFieldClick("return")}
              >
                <h3>{translations.search.return}</h3>
                <div className="mobile-field-value">
                  {formatDisplayDate(date2)} · {formatDisplayTime(returnTime)}
                </div>
              </div>

              {activeField === "return" && (
                <div className="mobile-field-content">
                  <div className="mobile-date-time-row">
                    <div className="mobile-date-field">
                      <label>{translations.search.returnDate}</label>
                      <Calendar
                        value={date2}
                        onChange={(e) => setDate2(e.value as Date)}
                        placeholder={translations.search.addDates}
                        className="mobile-calendar-input"
                        minDate={date1 || new Date()}
                        showIcon={false}
                      />
                    </div>
                    <div className="mobile-time-field">
                      <label>{translations.search.returnTime}</label>
                      <Select
                        options={timeOptions}
                        value={timeOptions.find(
                          (option) => option.value === returnTime
                        )}
                        onChange={(selected) => setReturnTime(selected!.value)}
                        className="mobile-time-select"
                        styles={{
                          option: (provided, state) => ({
                            ...provided,
                            backgroundColor: state.isSelected
                              ? "#333"
                              : state.isFocused
                                ? "#f0f0f0"
                                : "#fff",
                            color: state.isSelected ? "#fff" : "#333",
                          }),
                          control: (provided) => ({
                            ...provided,
                            borderRadius: "20px",
                            border: "1px solid #e5e5e5",
                            minHeight: "50px",
                            padding: "0 8px",
                            boxShadow: "none",
                            "&:hover": {
                              borderColor: "#ccc",
                            },
                          }),
                          menu: (provided) => ({
                            ...provided,
                            borderRadius: "20px",
                          }),
                        }}
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="mobile-search-footer">
              <button
                type="button"
                className="clear-all-button"
                onClick={clearAll}
              >
                {translations.search.clearAll}
              </button>
              <button type="submit" className="mobile-search-submit">
                <i className="fa fa-search" />
                {translations.search.searchButton }
              </button>
            </div>
          </form>
        </div>
      </div>
    );
  }

  // Desktop view (original)
  return (
    <>
      <div className={`search-nav-container ${isScrolled ? "shrink" : ""}`}>
        <div className="search-nav-form">
          <form onSubmit={handleSubmit}>
            <div className="search-fields-row">
              {/* Where Field */}
              <div
                className="search-field search-field-city"
                ref={searchRef}
              >
                <label>{translations.search.where}</label>
                <input
                  type="text"
                  value={searchValue}
                  onChange={(e) => {
                    setSearchValue(e.target.value);
                    setCity(e.target.value);
                  }}
                  onFocus={() => setShowSuggestions(true)}
                  placeholder={translations.search.placeholder}
                />
                {showSuggestions && (
                  <div className="suggestions-dropdown">
                    <div className="suggestions-header">
                      {translations.search.suggested}
                    </div>
                    {cities
                      .filter((c) =>
                        c.name.toLowerCase().includes(searchValue.toLowerCase())
                      )
                      .map((c, idx) => (
                        <div
                          key={idx}
                          className="suggestion-item"
                          onClick={() => handleCitySelect(c.name)}
                        >
                          <div
                            className="suggestion-icon-wrapper"
                            style={{ backgroundColor: c.color }}
                          >
                            <i
                              className={c.icon}
                              style={{ color: "white" }}
                            ></i>
                          </div>
                          <div className="suggestion-content">
                            <div className="suggestion-title">{c.name}</div>
                            <div className="suggestion-description">
                              {c.description}
                            </div>
                          </div>
                        </div>
                      ))}
                  </div>
                )}
              </div>

              <div className="field-divider"></div>

              {/* Pickup Date Field */}
              <div className="search-field">
                <label>{translations.search.pickupDate}</label>
                <Calendar
                  value={date1}
                  onChange={(e) => setDate1(e.value as Date)}
                  placeholder={translations.search.addDates}
                  className="calendar-input"
                  minDate={new Date()}
                  showIcon={false}
                />
              </div>

              <div className="field-divider"></div>

              {/* Pickup Time Field */}
              <div className="search-field time-field">
                <label>{translations.search.pickupTime}</label>
                <Select
                  options={timeOptions}
                  value={timeOptions.find(
                    (option) => option.value === pickupTime
                  )}
                  onChange={(selected) => setPickupTime(selected!.value)}
                  placeholder={translations.search.selectTime}
                  components={{ DropdownIndicator: () => null }}
                  styles={{
                    control: (provided) => ({
                      ...provided,
                      minHeight: "22px",
                      border: "none",
                      background: "transparent",
                      boxShadow: "none",
                      cursor: "pointer",
                      fontSize: "12px",
                      paddingLeft: "0px",
                      marginTop: "8px",
                    }),
                    valueContainer: (provided) => ({
                      ...provided,
                      paddingLeft: "0px",
                      paddingRight: "0px",
                    }),
                    singleValue: (provided) => ({
                      ...provided,
                      marginLeft: "0px",
                      paddingLeft: "0px",
                      color: "#666",
                      fontSize: "14px",
                    }),
                    input: (provided) => ({
                      ...provided,
                      margin: "0px",
                      padding: "0px",
                    }),
                    indicatorsContainer: (provided) => ({
                      ...provided,
                      padding: "0px",
                    }),
                    indicatorSeparator: () => ({
                      display: "none",
                    }),
                    menu: (provided) => ({
                      ...provided,
                      maxHeight: "400px",
                      width: "110px",
                      marginTop: "10px",
                      borderRadius: "24px",
                      overflow: "auto",
                      marginLeft: "-25px",
                      zIndex: 100,
                    }),
                    option: (provided, state) => ({
                      ...provided,
                      fontSize: "11px",
                      backgroundColor: state.isFocused ? "#f0f0f0" : "white",
                      color: "#333",
                      fontWeight: "normal",
                      cursor: "pointer",
                    }),
                    menuList: (provided) => ({
                      ...provided,
                      "::-webkit-scrollbar": {
                        width: "6px",
                      },
                      "::-webkit-scrollbar-thumb": {
                        backgroundColor: "rgba(0,0,0,0.3)",
                        borderRadius: "6px",
                      },
                      "::-webkit-scrollbar-thumb:hover": {
                        backgroundColor: "rgba(0,0,0,0.5)",
                      },
                    }),
                  }}
                />
              </div>
              <div className="field-divider"></div>

              {/* Return Date Field */}
              <div className="search-field">
                <label>{translations.search.returnDate}</label>
                <Calendar
                  value={date2}
                  onChange={(e) => setDate2(e.value as Date)}
                  placeholder={translations.search.addDates }
                  className="calendar-input"
                  minDate={date1 || new Date()}
                  showIcon={false}
                />
              </div>

              <div className="field-divider"></div>

              {/* Return Time Field */}
              <div className="search-field time-field">
                <label>{translations.search.returnTime}</label>
                <Select
                  options={timeOptions}
                  value={timeOptions.find(
                    (option) => option.value === returnTime
                  )}
                  onChange={(selected) => setReturnTime(selected!.value)}
                  placeholder={translations.search.selectTime}
                  components={{ DropdownIndicator: () => null }}
                  styles={{
                    control: (provided) => ({
                      ...provided,
                      minHeight: "22px",
                      border: "none",
                      background: "transparent",
                      boxShadow: "none",
                      cursor: "pointer",
                      fontSize: "12px",
                      paddingLeft: "0px",
                      marginTop: "8px",
                    }),
                    valueContainer: (provided) => ({
                      ...provided,
                      paddingLeft: "0px",
                      paddingRight: "0px",
                    }),
                    singleValue: (provided) => ({
                      ...provided,
                      marginLeft: "0px",
                      paddingLeft: "0px",
                      color: "#666",
                      fontSize: "14px",
                    }),
                    input: (provided) => ({
                      ...provided,
                      margin: "0px",
                      padding: "0px",
                    }),
                    indicatorsContainer: (provided) => ({
                      ...provided,
                      padding: "0px",
                    }),
                    indicatorSeparator: () => ({
                      display: "none",
                    }),
                    menu: (provided) => ({
                      ...provided,
                      maxHeight: "400px",
                      width: "110px",
                      marginTop: "10px",
                      borderRadius: "24px",
                      overflow: "auto",
                      marginLeft: "-25px",
                      zIndex: 100,
                    }),
                    option: (provided, state) => ({
                      ...provided,
                      fontSize: "11px",
                      backgroundColor: state.isFocused ? "#f0f0f0" : "white",
                      color: "#333",
                      fontWeight: "normal",
                      cursor: "pointer",
                    }),
                    menuList: (provided) => ({
                      ...provided,
                      "::-webkit-scrollbar": {
                        width: "6px",
                      },
                      "::-webkit-scrollbar-thumb": {
                        backgroundColor: "rgba(0,0,0,0.3)",
                        borderRadius: "6px",
                      },
                      "::-webkit-scrollbar-thumb:hover": {
                        backgroundColor: "rgba(0,0,0,0.5)",
                      },
                    }),
                  }}
                />
              </div>

              {/* Search Button */}
              <div className="search-field button-field">
                <button className="search-button2" type="submit">
                  <i className="fa fa-search" aria-hidden="true" />
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>
    </>
  );
};

export default SearchNav;