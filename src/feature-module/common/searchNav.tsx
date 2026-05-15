import React, { useState, useRef, useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { Calendar } from "primereact/calendar";
import Select, { components } from "react-select";
import { cities, timeOptions } from "../../core/data/dest_time/dest_time";
import "../../style/stylesheet/searchNav.css";
import { useLanguage } from "../../core/context/LanguageContext";
import { PrimeReactProvider } from "primereact/api";
import format from "date-fns/format";
import isSameDay from "date-fns/isSameDay";
import isAfter from "date-fns/isAfter";
import isBefore from "date-fns/isBefore";
import type { SelectInstance } from "react-select";
import { trackStd } from "../../analytics/metaPixel";

  type Transmission = "Manual" | "Automatic";
  type Fuel = "Essence" | "Diesel" | "Hybride" | "Électrique";
  const SEAT_OPTIONS = [2, 4, 5, 7, 9] as const;
  const FUEL_OPTIONS: Fuel[] = ["Essence", "Diesel", "Hybride", "Électrique"];
interface SearchNavProps {
  toggleSearchVisibility?: () => void;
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
  const cityInputRef = useRef<HTMLInputElement>(null);
  const [cityError, setCityError] = useState(false);
  const [menuOpenReturn, setMenuOpenReturn] = useState(false);
  const returnSelectRef = useRef<SelectInstance | null>(null);
  // refs
  const pickupSelectRef = useRef<SelectInstance | null>(null);

  // menu open states
  const [menuOpenPickup, setMenuOpenPickup] = useState(false);
const [focusedField, setFocusedField] = useState<string | null>(null);

  const [advOpen, setAdvOpen] = useState(false);
  const [advSeats, setAdvSeats] = useState<number | null>(null);
  const [advTransmission, setAdvTransmission] = useState<Transmission | null>(null);
  const [advFuel, setAdvFuel] = useState<Fuel[]>([]);
const [advFreeDelivery, setAdvFreeDelivery] = useState(false);
  const advancedRef = useRef<HTMLDivElement>(null);

 // Advanced URL params → initial values
  const initialSeatsParam = params.get("seats");
  const initialAdvSeats = initialSeatsParam ? Number(initialSeatsParam) : null;
  const normalizeTransmission = (v: string | null): Transmission | null => {
    if (!v) return null;
    const s = v.toLowerCase();
    if (s.startsWith("man")) return "Manual";
    if (s.startsWith("auto")) return "Automatic";
   return null;
  };
  const initialAdvTransmission = normalizeTransmission(params.get("transmission"));
  // Map fuel tokens in URL → display chips (FR labels you use in UI)
  const toASCII = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const FUEL_DISPLAY_MAP = new Map<string, Fuel>([
    ["diesel","Diesel"],
    ["essence","Essence"], ["petrol","Essence"], ["gasoline","Essence"],
    ["hybrid","Hybride"], ["hybride","Hybride"],
   ["electric","Électrique"], ["electrique","Électrique"], ["électrique","Électrique"],
  ]);
  const parseFuelDisplayList = (raw: string | null): Fuel[] => {
    if (!raw) return [];
    const out: Fuel[] = [];
    raw.split(",").map(s => s.trim()).filter(Boolean).forEach(tok => {
      const k = toASCII(tok).toLowerCase();
      const mapped = FUEL_DISPLAY_MAP.get(k);
    if (mapped && !out.includes(mapped)) out.push(mapped);
    });
    return out;
  };
 const initialAdvFuel = parseFuelDisplayList(params.get("fuelType"));
const initialAdvFreeDelivery = (() => {
  const q = params.get("freeDelivery");
  return !!(q && ["true","1","yes"].includes(q.toLowerCase()));
})();



  useEffect(() => {
    if (showMobileModal) document.body.style.overflow = "hidden";
    else document.body.style.overflow = "";
  }, [showMobileModal]);

  useEffect(() => {
  setCity(initialCity);
  setSearchValue(initialCity);
  setDate1(initialDate1);
  setDate2(initialDate2);
  setRange(initialDate1 && initialDate2 ? [initialDate1, initialDate2] : null);
  setPickupTime(initialPickupTime);
  setReturnTime(initialReturnTime);
  setAdvSeats(initialAdvSeats);
  setAdvTransmission(initialAdvTransmission);
  setAdvFuel(initialAdvFuel);
  setAdvFreeDelivery(initialAdvFreeDelivery);
}, [location.pathname]);

useEffect(() => {
  const handleScroll = () => {
    const scrolled = window.scrollY > 300;
    setIsScrolled(scrolled);
    
    window.dispatchEvent(
      new CustomEvent("cardnd:search-shrink", { detail: scrolled })
    );
  };
  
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
        setFocusedField(null);
      }
    if (
        advancedRef.current &&
        !advancedRef.current.contains(event.target as Node)
      ) {
        setAdvOpen(false);
        setFocusedField(null);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);
  // ...
  // inside useEffect that adds OPEN_SEARCH_EVENT listener
 useEffect(() => {
    setAdvSeats(initialAdvSeats);
    setAdvTransmission(initialAdvTransmission);
    setAdvFuel(initialAdvFuel);
  setAdvFreeDelivery(initialAdvFreeDelivery);
  }, [location.search]);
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
      setCityError(true);
      cityInputRef.current?.focus();
      return;
    }

    const queryParams = new URLSearchParams();
    queryParams.append("city", city);
    if (date1) queryParams.append("startDate", formatDateForAPI(date1));
    if (date2) queryParams.append("returnDate", formatDateForAPI(date2));
    if (pickupTime) queryParams.append("pickupTime", pickupTime);
    if (returnTime) queryParams.append("returnTime", returnTime);
    if (advSeats) queryParams.append("seats", String(advSeats));
    if (advTransmission) queryParams.append("transmission", advTransmission);
    if (advFuel.length) queryParams.append("fuelType", advFuel.join(","));
    if (advFreeDelivery) queryParams.append("freeDelivery", "true");
    try {
      trackStd("Search", {
        search_string: city,
        content_category: "car",
        start_date: date1 ? formatDateForAPI(date1) : undefined,
        return_date: date2 ? formatDateForAPI(date2) : undefined,
        pickup_time: pickupTime || "12:00",
        return_time: returnTime || "12:00",
      });
     } catch (e) {
    console.error("Meta CAPI error:", e.message);
  }
    navigate(`/listings/listing-grid?${queryParams.toString()}`);
    setShowMobileModal(false);
  };

  const handleCitySelect = (cityName: string) => {
    setCity(cityName);
    setSearchValue(cityName);
    setCityError(false);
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
    clearAdvanced();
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

  // const closeDateRangePicker = () => setShowDateRangePicker(false);

  const handleFieldClick = (fieldName: string) =>
    setActiveField(activeField === fieldName ? null : fieldName);

  const handleDateFieldClick = () => setShowDateRangePicker(true);

 const closeDateRangePicker = () => {
    setShowDateRangePicker(false);
    setFocusedField(null);
  };
  const clearAdvanced = () => {
    setAdvSeats(null);
    setAdvTransmission(null);
    setAdvFuel([]);
    setAdvFreeDelivery(false);
  };

  const renderAdvancedSummary = () => {
    const parts: string[] = [];
    if (advSeats) parts.push(`${advSeats} sièges`);
    if (advTransmission) parts.push(advTransmission);
    if (advFuel.length) parts.push(advFuel.join("+"));
    if (advFreeDelivery) parts.push("Livraison gratuite");
    return parts.join(" · ");
 };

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
      // <div className={`search-nav-container ${isScrolled ? "shrink" : ""}`}>
        <div className={`search-nav-container}`}>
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
              aria-label="Close search"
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
                      <label id="label-pickup-time" htmlFor="pickup-time">{translations.search.pickupTime}</label>
                      <Select
                        inputId="pickup-time"
                        aria-labelledby="label-pickup-time"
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
                        onMenuOpen={() => setMenuOpenPickup(true)}
                        onMenuClose={() => setMenuOpenPickup(false)}
                        onFocus={() => setMenuOpenPickup(true)}
                        onTouchStart={() => setMenuOpenPickup(true)}
                        menuIsOpen={menuOpenPickup}
                        openMenuOnFocus
                        closeMenuOnScroll={false}
                        menuPortalTarget={document.body}
                        menuPosition="fixed"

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
                          menuPortal: (base) => ({ ...base, zIndex: 9999 }),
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
                      <label id="label-return-time" htmlFor="return-time">{translations.search.returnTime}</label>
                      <Select
                        inputId="return-time"
                        aria-labelledby="label-return-time"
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
                        onMenuOpen={() => setMenuOpenReturn(true)}
                        onMenuClose={() => setMenuOpenReturn(false)}
                        onFocus={() => setMenuOpenReturn(true)}
                        onTouchStart={() => setMenuOpenReturn(true)}
                        menuIsOpen={menuOpenReturn}
                        openMenuOnFocus
                        closeMenuOnScroll={false}
                        menuPortalTarget={document.body}
                        menuPosition="fixed"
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
                          menuPortal: (base) => ({ ...base, zIndex: 9999 }),
                        }}
                        className="mobile-time-select"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>
           {/* ADVANCED (optionnel) */}
            <div
              className={`mobile-field-container ${activeField === "advanced" ? "active" : ""}`}
            >
              <div
               className="mobile-field-header"
                onClick={() => handleFieldClick("advanced")}
              >
                <h3>Options (optionnel)</h3>
                <div className="mobile-field-value">
                 {renderAdvancedSummary() || "Optionnel"}
                </div>
              </div>

             {activeField === "advanced" && (
                <div className="mobile-field-content">
                  <div className="adv-section">
                    <div className="adv-title">Livraison</div>
                    <label className="adv-checkbox">
                     
                      <span>Afficher uniquement les agences avec livraison gratuite</span>

                       <input
                        type="checkbox"
                        checked={advFreeDelivery}
                        onChange={(e) => setAdvFreeDelivery(e.target.checked)}
                      />
                    </label>
                  </div>
                  <div className="adv-section">
                   <div className="adv-title">Sièges</div>
                    <div className="chip-row">
                    {SEAT_OPTIONS.map((n) => (
                       <button
                         key={n}
                          type="button"
                          className={`chip ${advSeats === n ? "selected" : ""}`}
                          onClick={() => setAdvSeats(advSeats === n ? null : n)}
                       >
                          {n}
                        </button>
                      ))}
                    </div>
             </div>
                <div className="divider-line" />
                 <div className="adv-section">
                    <div className="adv-title">Boîte</div>
                    <div className="chip-row">
                      {(["Manual", "Automatic"] as Transmission[]).map((t) => (
                       <button
                          key={t}
                          type="button"
                          className={`chip ${advTransmission === t ? "selected" : ""}`}
                         onClick={() => setAdvTransmission(advTransmission === t ? null : t)}
                        >
                          {t}
                        </button>
                     ))}
                    </div>
                  </div>
                <div className="divider-line" />
                  <div className="adv-section">
                    <div className="adv-title">Carburant</div>
                      <div className="chip-row wrap">
                          {FUEL_OPTIONS.map((f) => (
                          <button
                              key={f}
                              type="button"
                            className={`chip ${advFuel.includes(f) ? "selected" : ""}`}
                              onClick={() =>
                            setAdvFuel((prev) =>
                                prev.includes(f) ? prev.filter((x) => x !== f) : [...prev, f]
                                )
                              }
                          >
                            {f}
                            </button>
                          ))}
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
              <button type="submit"  className="mobile-search-submit" aria-label="Search">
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
             <div className={`search-fields-row ${focusedField ? "has-focus" : ""}`}>
              {/* Where */}
            <div
                className={`search-field search-field-city ${focusedField==="city" ? "is-focused" : ""}${cityError ? " city-error" : ""}`}
                ref={searchRef}
              >
                <label htmlFor="search-city">{translations.search.where}</label>
                <input
                 id="search-city"
                  ref={cityInputRef}
                  type="text"
                  value={searchValue}
                  onChange={(e) => {
                    const val = e.target.value;
                    setSearchValue(val);
                    setCity(val);
                    if (cityError) setCityError(false);
                    setShowSuggestions(true);

                    // if (!isMobile && val.trim()) {
                    //   setTimeout(() => {
                    //     setShowDateRangePicker(true);
                    //     dateInputRef.current?.focus();
                    //   }, 0);
                    // }
                    setShowDateRangePicker(false);
                  }}
                    onFocus={() => { setShowSuggestions(true); setFocusedField("city"); }}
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
              {/* <div className="search-field date-range-field" ref={dateRangeRef}> */}
              <div
                className={`search-field date-range-field ${focusedField==="dates" ? "is-focused" : ""}`}
                ref={dateRangeRef}
              >
                <label id="label-dates" htmlFor="date-range-input">{translations.search.when}</label>
                <input
                 id="date-range-input"
                 aria-labelledby="label-dates"
                  type="text"
                  ref={dateInputRef}
                  value={`${formatDisplayDate(date1)} - ${formatDisplayDate(date2)}`}
                  // onClick={handleDateFieldClick}
                  onClick={() => { handleDateFieldClick(); setFocusedField("dates"); }}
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
                          // setShowDateRangePicker(false);
                          closeDateRangePicker();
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
              <div className={`search-field time-field ${focusedField==="pickupTime" ? "is-focused" : ""}`}>
                <label id="label-pickup-time" htmlFor="pickup-time">{translations.search.pickupTime}</label>
                <Select
                  inputId="pickup-time"
                  aria-labelledby="label-pickup-time"
                  options={getAvailableTimeOptions(date1)}
                  ref={pickupSelectRef} // ← add
                  menuIsOpen={menuOpenPickup}
                  value={
                    pickupTime
                      ? timeOptions.find((o) => o.value === pickupTime)
                      : null
                  }
                  placeholder={translations.search.addTime2}
                  onChange={(s) => {
                    setPickupTime(s!.value);
                    setMenuOpenPickup(false); // ✅ close after selection
                    setMenuOpenReturn(true); // ✅ open return after
                  }}
                  onMenuOpen={() => {
                    closeDateRangePicker();
                    setMenuOpenPickup(true); // ✅ open when user clicks
                     setFocusedField("pickupTime");
                  }}
                   onMenuClose={() => { setMenuOpenPickup(false); setFocusedField(null); }}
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
                      color: "#333",
                      fontSize: "14px",
                    }),
                    placeholder: (p) => ({
                      ...p,
                      fontSize: "14px", 
                      color: "#333",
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
              <div className={`search-field time-field ${focusedField==="returnTime" ? "is-focused" : ""}`}>
                <label id="label-mobile-ret" htmlFor="mobile-return-time">{translations.search.returnTime}</label>
                <Select
                  inputId="mobile-return-time"
                  aria-labelledby="label-mobile-ret"
                  options={getAvailableTimeOptions(date2)}
                  menuIsOpen={menuOpenReturn}
                  value={
                    returnTime
                      ? timeOptions.find((o) => o.value === returnTime)
                      : null
                  }
                  placeholder={translations.search.addTime2}
                  onMenuClose={() => setMenuOpenReturn(false)}
                  onChange={(s) => {
                    setReturnTime(s!.value);
                    setMenuOpenReturn(false); // ✅ close after selection
                    returnSelectRef.current?.blur(); // ✅ force close just in case
                  }}
                  onMenuOpen={() => {
                    closeDateRangePicker();
                    setMenuOpenReturn(true); // ✅ open when user clicks
                    setFocusedField("returnTime");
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
                      color: "#333",
                      fontSize: "14px",
                    }),
                    placeholder: (p) => ({
                      ...p,
                      fontSize: "14px", 
                      color: "#333",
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

              {/* Advanced (optionnel) */}
            <div
                className={`search-field advanced-field ${focusedField==="advanced" ? "is-focused" : ""}`}
                ref={advancedRef}
              >
                <label>{translations.search?.advanced ?? "Options (optionnel)"}</label>
                <input
                  type="text"
                  className="advanced-input"
                  placeholder="Optionnel"
                  value={renderAdvancedSummary()}
                 onClick={() => { setAdvOpen((v) => !v); setFocusedField("advanced"); }}
                 readOnly
                />
                {advOpen && (
                  <div className="advanced-popover" role="dialog" aria-label="Options avancées">
                    {/* Seats */}
 <div className="adv-section">
   <div className="adv-title">Livraison</div>
    <label className="adv-checkbox" htmlFor="adv-delivery">
      
      <span>Afficher uniquement les agences avec livraison gratuite</span>

        <input
        id="adv-delivery"
        type="checkbox"
        checked={advFreeDelivery}
        style={{
          marginLeft : 20 ,
        }}
        onChange={(e) => setAdvFreeDelivery(e.target.checked)}
      /> 
    </label>
  </div>
                    <div className="divider-line" />
                    <div className="adv-section">
                      <div className="adv-title">Sièges</div>
                      <div className="chip-row">
                        {SEAT_OPTIONS.map((n) => (
                          <button
                           key={n}
                            type="button"
                            className={`chip ${advSeats === n ? "selected" : ""}`}
                            onClick={() => setAdvSeats(advSeats === n ? null : n)}
                         >
                            {n}
                          </button>
                        ))}
                      </div>
                   </div>
                    <div className="divider-line" />

                    {/* Transmission */}
                    <div className="adv-section">
                      <div className="adv-title">Boîte</div>
                     <div className="chip-row">
                        {(["Manual", "Automatic"] as Transmission[]).map((t) => (
                          <button
                            key={t}
                            type="button"
                            className={`chip ${advTransmission === t ? "selected" : ""}`}
                            onClick={() => setAdvTransmission(advTransmission === t ? null : t)}
                         >
                            {t}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="divider-line" />
                    {/* Fuel */}
                   <div className="adv-section">
                      <div className="adv-title">Carburant</div>
                      <div className="chip-row wrap">
                        {FUEL_OPTIONS.map((f) => (
                          <button
                            key={f}
                            type="button"
                            className={`chip ${advFuel.includes(f) ? "selected" : ""}`}
                           onClick={() =>
                              setAdvFuel((prev) =>
                                prev.includes(f) ? prev.filter((x) => x !== f) : [...prev, f]
                            )
                            }
                          >
                            {f}
                         </button>
                        ))}
                      </div>
                    </div>
                 

                   <div className="adv-footer">
                      <button type="button" className="clear-all-button" onClick={clearAdvanced}>
                        Réinitialiser
                     </button>
                      {/* <button type="button" className="btn btn-secondary" onClick={() => setAdvOpen(false)}>
                      Ok
                      </button> */}
                    </div>
                 </div>
                )}
              </div>

              {/* Search */}
              <div className="search-field button-field">
                <button className="search-button2" type="submit" aria-label="Search">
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