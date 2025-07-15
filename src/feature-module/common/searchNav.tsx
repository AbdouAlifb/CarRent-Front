import React, { useState, useRef, useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { Calendar } from "primereact/calendar";
import Select from "react-select";
import { toast } from "react-toastify";
import { cities, timeOptions } from "../../core/data/dest_time/dest_time";
import "../../style/stylesheet/searchNav.css";

interface SearchNavProps {
  isVisible: boolean;
  toggleSearchVisibility: () => void;
}

const SearchNav: React.FC<SearchNavProps> = ({ isVisible }) => {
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

  const searchRef = useRef<HTMLDivElement>(null);

  const [isScrolled, setIsScrolled] = useState(false);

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
      toast("Please select a city.");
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
  };

  const formatDateForAPI = (date: Date) => {
    return date.toISOString().split("T")[0];
  };

  if (!isVisible) {
    return null;
  }

  return (
    <>
      <div className={`search-nav-container ${isScrolled ? "shrink" : ""}`}>
        <div className="search-nav-form">
          <form onSubmit={handleSubmit}>
            <div className="search-fields-row">
              {/* Where Field */}
              <div
                className="search-field"
                style={{ position: "relative" }}
                ref={searchRef}
              >
                <label>Where</label>
                <input
                  type="text"
                  value={searchValue}
                  onChange={(e) => {
                    setSearchValue(e.target.value);
                    setCity(e.target.value);
                  }}
                  onFocus={() => setShowSuggestions(true)}
                  placeholder="Search destinations"
                />
                {showSuggestions && (
                  <div className="suggestions-dropdown">
                    <div className="suggestions-header">
                      Suggested destinations
                    </div>
                    {cities
                      .filter((c) =>
                        c.name.toLowerCase().includes(searchValue.toLowerCase())
                      )
                      .map((c, idx) => (
                        <div
                          key={idx}
                          className="suggestion-item"
                          onClick={() => {
                            setCity(c.name);
                            setSearchValue(c.name);
                            setShowSuggestions(false);
                          }}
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
                <label>Pickup Date</label>
                <Calendar
                  value={date1}
                  onChange={(e) => setDate1(e.value as Date)}
                  placeholder="Add dates"
                  className="calendar-input"
                  minDate={new Date()}
                  showIcon={false}
                />
              </div>

              <div className="field-divider"></div>

              {/* Pickup Time Field */}
              <div className="search-field time-field">
                <label>Time</label>
                <Select
                  options={timeOptions}
                  value={timeOptions.find(
                    (option) => option.value === pickupTime
                  )}
                  onChange={(selected) => setPickupTime(selected!.value)}
                  placeholder="Select time"
                  components={{ DropdownIndicator: () => null }}
                  styles={{
                    control: (provided) => ({
                      ...provided,
                      minHeight: "22px",
                      border: "none",
                      background: "transparent",
                      boxShadow: "none",
                      cursor: "pointer",
                      fontSize: "11px",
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
                <label>Return Date</label>
                <Calendar
                  value={date2}
                  onChange={(e) => setDate2(e.value as Date)}
                  placeholder="Add dates"
                  className="calendar-input"
                  minDate={date1 || new Date()}
                  showIcon={false}
                />
              </div>

              <div className="field-divider"></div>

              {/* Return Time Field */}
              <div className="search-field time-field">
                <label>Time</label>
                <Select
                  options={timeOptions}
                  value={timeOptions.find(
                    (option) => option.value === pickupTime
                  )}
                  onChange={(selected) => setReturnTime(selected!.value)}
                  placeholder="Select time"
                  components={{ DropdownIndicator: () => null }}
                  styles={{
                    control: (provided) => ({
                      ...provided,
                      minHeight: "22px",
                      border: "none",
                      background: "transparent",
                      boxShadow: "none",
                      cursor: "pointer",
                      fontSize: "11px",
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
