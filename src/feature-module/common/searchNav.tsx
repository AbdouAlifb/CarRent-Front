import React, { useState, useRef, useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { Calendar } from "primereact/calendar";
import Select, { components } from "react-select";
import { toast } from "react-toastify";
import { cities, timeOptions } from "../../core/data/dest_time/dest_time";
import "../../style/stylesheet/searchNav.css";
import { useLanguage } from "../../core/context/LanguageContext";
import { PrimeReactProvider } from "primereact/api";
import format from "date-fns/format";
import isSameDay from "date-fns/isSameDay";
import isAfter from "date-fns/isAfter";
import isBefore from "date-fns/isBefore";
import type { SelectInstance } from "react-select";
interface SearchNavProps {
  toggleSearchVisibility: () => void;
}
const MIDDAY = "12:00";
const OPEN_SEARCH_EVENT = "cardnd:open-search";
const MenuListWithInitialScroll = (props: any) => {
  const listRef = React.useRef<HTMLDivElement | null>(null);

  React.useEffect(() => {
    const container = listRef.current;
    if (!container) return;

    // target label/value to scroll to (custom prop we pass via Select)
    const target = props.selectProps?.menuTargetScrollValue || MIDDAY;

    // find the option node whose text starts with target (e.g., "12:00")
    // react-select renders options as divs; safe to search innerText
    const optionNodes = Array.from(
      container.querySelectorAll('[id*="-option-"]')
    ) as HTMLElement[];

    const targetNode =
      optionNodes.find((el) => el.innerText.trim().startsWith(target)) || null;

    if (targetNode) {
      // scroll so target appears near top
      container.scrollTop = targetNode.offsetTop - 8;
    }
  }, []);

  return <components.MenuList {...props} innerRef={listRef} />;
};

const SearchNav: React.FC<SearchNavProps> = () => {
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
  const initialPickupTime = params.get("pickupTime") || "";
  const initialReturnTime = params.get("returnTime") || "";

  const [city, setCity] = useState(initialCity);
  const [date1, setDate1] = useState<Date | null>(initialDate1);
  const [date2, setDate2] = useState<Date | null>(initialDate2);
  const [range, setRange] = useState<Date[] | null>(
    initialDate1 && initialDate2 ? [initialDate1, initialDate2] : null
  ); // single source of truth for the calendar
  const [pickupTime, setPickupTime] = useState(initialPickupTime);
  const [returnTime, setReturnTime] = useState(initialReturnTime);

  const [searchValue, setSearchValue] = useState(initialCity);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [showMobileModal, setShowMobileModal] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [activeField, setActiveField] = useState<string | null>(null);

  const [showDateRangePicker, setShowDateRangePicker] = useState(false);

  const searchRef = useRef<HTMLDivElement>(null);
  const dateRangeRef = useRef<HTMLDivElement>(null);
  const [isScrolled, setIsScrolled] = useState(false);
  const dateInputRef = useRef<HTMLInputElement>(null);
  const [menuOpenReturn, setMenuOpenReturn] = useState(false);
  const returnSelectRef = useRef<SelectInstance | null>(null);
  // refs
  const pickupSelectRef = useRef<SelectInstance | null>(null);

  // menu open states
  const [menuOpenPickup, setMenuOpenPickup] = useState(false);

  useEffect(() => {
    if (showMobileModal) document.body.style.overflow = "hidden";
    else document.body.style.overflow = "";
  }, [showMobileModal]);

  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 50);
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < 992);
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
      if (
        dateRangeRef.current &&
        !dateRangeRef.current.contains(event.target as Node)
      ) {
        setShowDateRangePicker(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);
  // ...
  // inside useEffect that adds OPEN_SEARCH_EVENT listener
  useEffect(() => {
    const onOpen = () => {
      const hasCity = !!city?.trim();
      const hasDates = !!date1 && !!date2;
      const hasPick = !!pickupTime;
      const hasReturn = !!returnTime;

      // bring bar into view
      document
        .querySelector(".search-nav-container")
        ?.scrollIntoView({ behavior: "smooth", block: "center" });

      if (isMobile) {
        setShowMobileModal(true);

        if (!hasCity) {
          setActiveField("where");
          setShowSuggestions(true);
          return;
        }
        if (!hasDates) {
          setActiveField("pickup"); // calendar first (pickup date)
          setTimeout(
            () => document.getElementById("pickup-date-input")?.click(),
            0
          );
          return;
        }
        if (!hasPick) {
          setActiveField("pickup"); // open pickup time
          setMenuOpenPickup(true);
          setTimeout(() => pickupSelectRef.current?.focus(), 0);
          return;
        }
        if (!hasReturn) {
          setActiveField("return"); // open return time
          setMenuOpenReturn(true);
          setTimeout(() => returnSelectRef.current?.focus(), 0);
          return;
        }
        return; // everything picked → (card will navigate)
      }

      // Desktop
      if (!hasCity) {
        setShowSuggestions(true);
        setShowDateRangePicker(false);
        setTimeout(() => {
          const input = searchRef.current?.querySelector("input") as
            | HTMLInputElement
            | undefined;
          input?.focus();
        }, 0);
        return;
      }

      if (!hasDates) {
        setShowDateRangePicker(true);
        setShowSuggestions(false);
        setTimeout(() => dateInputRef.current?.focus(), 0);
        return;
      }

      if (!hasPick) {
        // open pickup time
        setMenuOpenPickup(true);
        setShowDateRangePicker(false);
        setTimeout(() => pickupSelectRef.current?.focus(), 0);
        return;
      }

      if (!hasReturn) {
        // open return time
        setMenuOpenReturn(true);
        setShowDateRangePicker(false);
        setTimeout(() => returnSelectRef.current?.focus(), 0);
        return;
      }
    };

    window.addEventListener(OPEN_SEARCH_EVENT as any, onOpen as EventListener);
    return () =>
      window.removeEventListener(
        OPEN_SEARCH_EVENT as any,
        onOpen as EventListener
      );
  }, [isMobile, city, date1, date2, pickupTime, returnTime]);

  const formatDateForAPI = (date: Date) => format(date, "yyyy-MM-dd");
  const formatDisplayDate = (d: Date | null) =>
    d
      ? d.toLocaleDateString("en-US", { month: "short", day: "numeric" })
      : translations.search.addDates;
  const formatDisplayTime = (time: string) =>
    time || translations.search.addTime || "une heure";

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!city.trim()) {
      toast.error("Veuillez sélectionner une ville.", {
        position: "top-right",
        autoClose: 3000,
        hideProgressBar: true,
        closeOnClick: true,
        pauseOnHover: true,
        draggable: true,
      });
      return;
    }

    const queryParams = new URLSearchParams();
    queryParams.append("city", city);
    if (date1) queryParams.append("startDate", formatDateForAPI(date1));
    if (date2) queryParams.append("returnDate", formatDateForAPI(date2));
    if (pickupTime) queryParams.append("pickupTime", pickupTime);
    if (returnTime) queryParams.append("returnTime", returnTime);

    navigate(`/listings/listing-grid?${queryParams.toString()}`);
    setShowMobileModal(false);
  };

  const handleCitySelect = (cityName: string) => {
    setCity(cityName);
    setSearchValue(cityName);
    setShowSuggestions(false);
    setActiveField(null);
    if (isMobile) {
      setActiveField("pickup");
    } else {
      // wait for suggestions dropdown to close before opening the picker
      setTimeout(() => {
        setShowDateRangePicker(true);
        dateInputRef.current?.focus();
        dateRangeRef.current?.scrollIntoView({
          behavior: "smooth",
          block: "center",
        });
      }, 0);
    }
  };

  const clearAll = () => {
    setCity("");
    setSearchValue("");
    setDate1(null);
    setDate2(null);
    setRange(null);
    setPickupTime("");
    setReturnTime("");
    setActiveField(null);
    setShowDateRangePicker(false);
  };

  const getAvailableTimeOptions = (selectedDate: Date | null) => {
    if (
      !selectedDate ||
      selectedDate.toDateString() !== new Date().toDateString()
    ) {
      return timeOptions;
    }
    const now = new Date();
    const currentMinutes = now.getHours() * 60 + now.getMinutes();
    const nextSlotMinutes = Math.ceil(currentMinutes / 30) * 30;
    const nextHour = Math.floor(nextSlotMinutes / 60);
    const nextMinute = nextSlotMinutes % 60;

    const cutoffTime = `${nextHour.toString().padStart(2, "0")}:${nextMinute.toString().padStart(2, "0")}`;

    return timeOptions.filter((option) => option.value >= cutoffTime);
  };

  const closeDateRangePicker = () => setShowDateRangePicker(false);

  const handleFieldClick = (fieldName: string) =>
    setActiveField(activeField === fieldName ? null : fieldName);

  const handleDateFieldClick = () => setShowDateRangePicker(true);

  // Airbnb-like day cell for PrimeReact
  // dateTemplate
  const dateTemplate = (dateObj: any) => {
    const current = new Date(dateObj.year, dateObj.month, dateObj.day);
    const start = Array.isArray(range) ? range[0] : null;
    const end = Array.isArray(range) ? range[1] : null;

    const isStart = !!(start && isSameDay(current, start));
    const isEnd = !!(end && isSameDay(current, end));
    const inRange = !!(
      start &&
      end &&
      isAfter(current, start) &&
      isBefore(current, end)
    );

    let cls = "airbnb-day";
    if (isStart) cls += " start";
    if (isEnd) cls += " end";
    if (inRange) cls += " in-range";

    return <span className={cls}>{dateObj.day}</span>;
  };

  /* -------------------- MOBILE (unchanged) -------------------- */
  if (isMobile && !showMobileModal) {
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

  if (isMobile && showMobileModal) {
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
            {/* WHERE */}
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
                      onFocus={() => setShowSuggestions(true)}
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

            {/* PICKUP */}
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
                      <div
                        className="mobile-like-select"
                        onClick={() =>
                          document.getElementById("pickup-date-input")?.click()
                        }
                      >
                        <PrimeReactProvider>
                          <Calendar
                            value={date1}
                            onChange={(e) => {
                              const d = e.value as Date | null;
                              setDate1(d);

                              if (d && date2 && d > date2) {
                                setDate2(null);
                                setReturnTime("");
                              }
                              
                              if (d) {
                                setMenuOpenPickup(true);
                                // ensure menu anchors correctly
                                setTimeout(
                                  () => pickupSelectRef.current?.focus(),
                                  0
                                );
                              }
                            }}
                            placeholder={translations.search.addDates}
                            inputId="pickup-date-input"
                            className="mobile-like-calendar"
                            inputClassName="mobile-like-input"
                            readOnlyInput // no keyboard
                            touchUI // full-screen calendar on mobile
                            showIcon={false} // remove purple trigger
                            appendTo={document.body}
                            minDate={new Date()}
                          />
                        </PrimeReactProvider>

                        {/* optional: show a chevron like react-select */}
                        <i
                          className="far fa-calendar mobile-like-chevron"
                          aria-hidden="true"
                        />
                      </div>
                    </div>
                    <div className="mobile-time-field">
                      <label>{translations.search.pickupTime}</label>
                      <Select
                        options={getAvailableTimeOptions(date1)}
                        value={
                          pickupTime
                            ? timeOptions.find((o) => o.value === pickupTime)
                            : null
                        }
                        placeholder={translations.search.addTime}
                        onChange={(s) => {
                          setPickupTime(s!.value);
                          setMenuOpenPickup(false); // close after selection
                          setMenuOpenReturn(false); // (keep your flow) open Return time next if you like
                          setTimeout(() => returnSelectRef.current?.focus(), 0);
                        }}
                        onMenuClose={() => setMenuOpenPickup(false)}
                        menuIsOpen={menuOpenPickup}
                        openMenuOnFocus
                        isSearchable={false}
                        className="mobile-time-select"
                        styles={{
                          control: (p) => ({
                            ...p,
                            minHeight: "22px",
                            fontSize: "12px",
                          }),
                          singleValue: (p) => ({
                            ...p,
                            color: "#666",
                            fontSize: "14px",
                          }),
                        }}
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* RETURN */}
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
                      <div
                        className="mobile-like-select"
                        onClick={() =>
                          document.getElementById("return-date-input")?.click()
                        }
                      >
                        <PrimeReactProvider>
                          <Calendar
                            value={date2}
                            onChange={(e) => {
                              const d = e.value as Date | null;
                              setDate2(d);
                              if (d) {
                                setMenuOpenReturn(true);
                                setTimeout(
                                  () => returnSelectRef.current?.focus(),
                                  0
                                );
                              }
                            }}
                            placeholder={translations.search.addDates}
                            inputId="return-date-input"
                            className="mobile-like-calendar"
                            inputClassName="mobile-like-input"
                            readOnlyInput // no keyboard
                            touchUI // full-screen calendar on mobile
                            showIcon={false} // no purple trigger
                            appendTo={document.body}
                            minDate={date1 || new Date()}
                          />
                        </PrimeReactProvider>

                        {/* same chevron as Pickup */}
                        <i
                          className="far fa-calendar mobile-like-chevron"
                          aria-hidden="true"
                        />
                      </div>
                    </div>
                    <div className="mobile-time-field">
                      <label>{translations.search.returnTime}</label>
                      <Select
                        options={getAvailableTimeOptions(date2)}
                        value={
                          returnTime
                            ? timeOptions.find((o) => o.value === returnTime)
                            : null
                        }
                        placeholder={translations.search.addTime}
                        onChange={(s) => {
                          setReturnTime(s!.value);
                          setMenuOpenReturn(false); // close after selection
                        }}
                        onMenuClose={() => setMenuOpenReturn(false)}
                        menuIsOpen={menuOpenReturn}
                        openMenuOnFocus
                        isSearchable={false}
                        styles={{
                          control: (p) => ({
                            ...p,
                            minHeight: "22px",
                            fontSize: "12px",
                          }),
                          singleValue: (p) => ({
                            ...p,
                            color: "#666",
                            fontSize: "14px",
                          }),
                        }}
                        className="mobile-time-select"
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
                {translations.search.searchButton}
              </button>
            </div>
          </form>
        </div>
      </div>
    );
  }

  /* -------------------- DESKTOP -------------------- */
  return (
    <>
      <div className={`search-nav-container ${isScrolled ? "shrink" : ""}`}>
        <div className="search-nav-form">
          <form onSubmit={handleSubmit}>
            <div className="search-fields-row">
              {/* Where */}
              <div className="search-field search-field-city" ref={searchRef}>
                <label>{translations.search.where}</label>
                <input
                  type="text"
                  value={searchValue}
                  onChange={(e) => {
                    const val = e.target.value;
                    setSearchValue(val);
                    setCity(val);
                    setShowSuggestions(true);

                    // if (!isMobile && val.trim()) {
                    //   setTimeout(() => {
                    //     setShowDateRangePicker(true);
                    //     dateInputRef.current?.focus();
                    //   }, 0);
                    // }
                    setShowDateRangePicker(false);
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

              {/* Airbnb-like Date Range */}
              <div className="search-field date-range-field" ref={dateRangeRef}>
                <label>{translations.search.when}</label>
                <input
                  type="text"
                  ref={dateInputRef}
                  value={`${formatDisplayDate(date1)} - ${formatDisplayDate(date2)}`}
                  onClick={handleDateFieldClick}
                  placeholder={`${translations.search.addDates} - ${translations.search.addDates}`}
                  readOnly
                  className="date-range-input"
                />

                {showDateRangePicker && (
                  <div className="date-range-picker-container">
                    <PrimeReactProvider>
                      <Calendar
                        value={range}
                        onChange={(e) => {
                          const val = e.value as [Date | null, Date | null];
                          setRange(val);
                          // when both picked, persist & close
                          if (val && val[0] && val[1]) {
                            const [start, end] =
                              val[0] <= val[1] ? val : [val[1], val[0]];
                            setDate1(start);
                            setDate2(end);
                            // setTimeout(() => setShowDateRangePicker(false), 50);
                          }
                        }}
                        inline
                        selectionMode="range"
                        numberOfMonths={2}
                        minDate={new Date()}
                        className="airbnb-calendar calendar-compact"
                        dateTemplate={dateTemplate}
                        touchUI={false}
                        showIcon={false}
                      />
                    </PrimeReactProvider>
                    {date1 && date2 && (
                      <button
                        type="button"
                        className="date-range-next"
                        onClick={() => {
                          setShowDateRangePicker(false);
                          setMenuOpenPickup(true);
                          setTimeout(() => pickupSelectRef.current?.focus(), 0);
                        }}
                        aria-label={translations.search.next}
                      >
                        {translations.search.next}
                      </button>
                    )}

                    {/* <div className="date-range-footer">
                      <button type="button" className="clear-all-button" onClick={clearAll}>
                        {translations.search.clearAll}
                      </button>
                      <button type="button" className="apply-button" onClick={() => setShowDateRangePicker(false)}>
                        OK
                      </button>
                    </div> */}
                  </div>
                )}
              </div>

              <div className="field-divider"></div>

              {/* Pickup Time */}
              <div className="search-field time-field">
                <label>{translations.search.pickupTime}</label>
                <Select
                  options={getAvailableTimeOptions(date1)}
                  ref={pickupSelectRef} // ← add
                  menuIsOpen={menuOpenPickup}
                  value={
                    pickupTime
                      ? timeOptions.find((o) => o.value === pickupTime)
                      : null
                  }
                  placeholder={translations.search.addTime}
                  onChange={(s) => {
                    setPickupTime(s!.value);
                    setMenuOpenPickup(false); // ✅ close after selection
                    setMenuOpenReturn(true); // ✅ open return after
                  }}
                  onMenuOpen={() => {
                    closeDateRangePicker();
                    setMenuOpenPickup(true); // ✅ open when user clicks
                  }}
                  onMenuClose={() => setMenuOpenPickup(false)}
                  components={{
                    DropdownIndicator: () => null,
                    MenuList: MenuListWithInitialScroll,
                  }}
                  menuTargetScrollValue="12:00"
                  theme={(t) => ({
                    ...t,
                    colors: {
                      ...t.colors,
                      primary: "#000000", // selected state (no blue)
                      primary25: "#f2f2f2", // hover state (light grey)
                    },
                  })}
                  styles={{
                    control: (p) => ({
                      ...p,
                      minHeight: "22px",
                      border: "none",
                      background: "transparent",
                      boxShadow: "none",
                      fontSize: "12px",
                      marginTop: "8px",
                    }),
                    valueContainer: (p) => ({
                      ...p,
                      paddingLeft: "0px",
                      paddingRight: "0px",
                    }),
                    singleValue: (p) => ({
                      ...p,
                      color: "#666",
                      fontSize: "14px",
                    }),
                    indicatorSeparator: () => ({ display: "none" }),
                    menuList: (p) => ({ ...p, padding: 6 }),
                    option: (p, state) => ({
                      ...p,
                      borderRadius: 8,
                      // margin: "2px 6px",
                      cursor: "pointer",
                      backgroundColor: state.isSelected
                        ? "#000000" // selected = black bg
                        : state.isFocused
                          ? "#f2f2f2" // hover = light grey
                          : "transparent",
                      color: state.isSelected ? "#ffffff" : "#111111",
                      ":active": {
                        backgroundColor: state.isSelected
                          ? "#000000"
                          : "#e8e8e8",
                      },
                    }),
                  }}
                />
              </div>

              <div className="field-divider"></div>

              {/* Return Time */}
              <div className="search-field time-field">
                <label>{translations.search.returnTime}</label>
                <Select
                  options={getAvailableTimeOptions(date2)}
                  menuIsOpen={menuOpenReturn}
                  value={
                    returnTime
                      ? timeOptions.find((o) => o.value === returnTime)
                      : null
                  }
                  placeholder={translations.search.addTime}
                  onMenuClose={() => setMenuOpenReturn(false)}
                  onChange={(s) => {
                    setReturnTime(s!.value);
                    setMenuOpenReturn(false); // ✅ close after selection
                    returnSelectRef.current?.blur(); // ✅ force close just in case
                  }}
                  onMenuOpen={() => {
                    closeDateRangePicker();
                    setMenuOpenReturn(true); // ✅ open when user clicks
                  }}
                  components={{
                    DropdownIndicator: () => null,
                    MenuList: MenuListWithInitialScroll,
                  }}
                  menuTargetScrollValue="12:00"
                  theme={(t) => ({
                    ...t,
                    colors: {
                      ...t.colors,
                      primary: "#000000", // selected state (no blue)
                      primary25: "#f2f2f2", // hover state (light grey)
                    },
                  })}
                  styles={{
                    control: (p) => ({
                      ...p,
                      minHeight: "22px",
                      border: "none",
                      background: "transparent",
                      boxShadow: "none",
                      fontSize: "12px",
                      marginTop: "8px",
                    }),
                    valueContainer: (p) => ({
                      ...p,
                      paddingLeft: "0px",
                      paddingRight: "0px",
                    }),
                    singleValue: (p) => ({
                      ...p,
                      color: "#666",
                      fontSize: "14px",
                    }),
                    indicatorSeparator: () => ({ display: "none" }),
                    menuList: (p) => ({ ...p, padding: 6 }),
                    option: (p, state) => ({
                      ...p,
                      borderRadius: 8,
                      // margin: "2px 6px",
                      cursor: "pointer",
                      backgroundColor: state.isSelected
                        ? "#000000" // selected = black bg
                        : state.isFocused
                          ? "#f2f2f2" // hover = light grey
                          : "transparent",
                      color: state.isSelected ? "#ffffff" : "#111111",
                      ":active": {
                        backgroundColor: state.isSelected
                          ? "#000000"
                          : "#e8e8e8",
                      },
                    }),
                  }}
                />
              </div>

              {/* Search */}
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
