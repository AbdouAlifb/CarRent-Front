import React, { useEffect, useRef, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Calendar } from 'primereact/calendar';
import { PrimeReactProvider } from 'primereact/api';
import format from 'date-fns/format';
import { cities } from '../../core/data/dest_time/dest_time';
import { useLanguage } from '../../core/context/LanguageContext';
import '../../style/stylesheet/searchNav.css';
import '../../style/stylesheet/activitySearchNav.css';

const ActivitySearchNav: React.FC = () => {
  const { translations } = useLanguage();
  const navigate = useNavigate();
  const location = useLocation();

  const params = new URLSearchParams(location.search);
  const [city, setCity] = useState(params.get('city') || '');
  const [searchValue, setSearchValue] = useState(params.get('city') || '');
  const [date1, setDate1] = useState<Date | null>(
    params.get('date') ? new Date(params.get('date')!) : null
  );
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [focusedField, setFocusedField] = useState<string | null>(null);
  const [cityError, setCityError] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [showMobileModal, setShowMobileModal] = useState(false);
  const [activeField, setActiveField] = useState<string | null>(null);

  const searchRef = useRef<HTMLDivElement>(null);
  const dateRef = useRef<HTMLDivElement>(null);
  const cityInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < 992);
    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setShowSuggestions(false);
      }
      if (dateRef.current && !dateRef.current.contains(e.target as Node)) {
        setShowDatePicker(false);
        setFocusedField(null);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (showMobileModal) document.body.style.overflow = 'hidden';
    else document.body.style.overflow = '';
  }, [showMobileModal]);

  const formatDateForAPI = (d: Date) => format(d, 'yyyy-MM-dd');

  const formatDisplayDate = (d: Date | null) =>
    d ? d.toLocaleDateString('fr-MA', { day: '2-digit', month: '2-digit' }) : '';

  const dateDisplay = date1
    ? formatDisplayDate(date1)
    : (translations?.search?.addDates || 'Ajouter une date');

  const handleCitySelect = (name: string) => {
    setCity(name);
    setSearchValue(name);
    setCityError(false);
    setShowSuggestions(false);
    setActiveField(null);
    if (!isMobile) {
      setTimeout(() => { setShowDatePicker(true); setFocusedField('dates'); }, 0);
    } else {
      setActiveField('dates');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!city.trim()) {
      setCityError(true);
      cityInputRef.current?.focus();
      return;
    }
    const q = new URLSearchParams();
    q.set('city', city);
    if (date1) q.set('date', formatDateForAPI(date1));
    navigate(`/activities?${q.toString()}`);
    setShowMobileModal(false);
  };

  const clearAll = () => {
    setCity('');
    setSearchValue('');
    setDate1(null);
    setCityError(false);
    setShowDatePicker(false);
  };

  /* ── Mobile collapsed pill ─────────────────────────────────────────────── */
  if (isMobile && !showMobileModal) {
    return (
      <div className="act-search-wrapper">
        <div className="search-nav-form">
          <div className="mobile-search-button-container">
            <button
              className="mobile-search-button"
              onClick={() => { setShowMobileModal(true); setActiveField('where'); }}
            >
              <i className="fa fa-search" />
              <span className="act-search-mobile-label">
                {translations?.activities?.searchPlaceholder || 'Rechercher une activité'}
              </span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  /* ── Mobile modal ──────────────────────────────────────────────────────── */
  if (isMobile && showMobileModal) {
    return (
      <div className="mobile-search-modal">
        <div className="mobile-search-modal-content">
          <div className="mobile-search-header">
            <button
              className="modal-close-button"
              onClick={() => setShowMobileModal(false)}
              aria-label="Fermer"
            >
              <i className="fa fa-times" />
            </button>
          </div>
          <form onSubmit={handleSubmit} className="mobile-search-form">
            {/* WHERE */}
            <div className={`mobile-field-container ${activeField === 'where' ? 'active' : ''}`}>
              <div className="mobile-field-header" onClick={() => setActiveField(activeField === 'where' ? null : 'where')}>
                <h3>{translations?.search?.where || 'Où ?'}</h3>
                <div className="mobile-field-value">{city || (translations?.search?.placeholder || 'Destination')}</div>
              </div>
              {activeField === 'where' && (
                <div className="mobile-field-content">
                  <div className="mobile-search-input-container" ref={searchRef}>
                    <input
                      type="text"
                      value={searchValue}
                      onChange={(e) => { setSearchValue(e.target.value); setCity(e.target.value); setShowSuggestions(true); }}
                      onFocus={() => setShowSuggestions(true)}
                      placeholder={translations?.search?.placeholder || 'Destination'}
                      className="mobile-search-input"
                    />
                    {showSuggestions && (
                      <div className="mobile-suggestions-dropdown">
                        <div className="suggestions-header">{translations?.search?.suggested || 'Suggestions'}</div>
                        {cities
                          .filter(c => c.name.toLowerCase().includes(searchValue.toLowerCase()))
                          .map((c, idx) => (
                            <div key={idx} className="suggestion-item" onClick={() => handleCitySelect(c.name)}>
                              <div className="suggestion-icon-wrapper" style={{ backgroundColor: c.color }}>
                                <i className={c.icon} style={{ color: 'white' }} />
                              </div>
                              <div className="suggestion-content">
                                <div className="suggestion-title">{c.name}</div>
                                <div className="suggestion-description">{c.description}</div>
                              </div>
                            </div>
                          ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* DATES */}
            <div className={`mobile-field-container ${activeField === 'dates' ? 'active' : ''}`}>
              <div className="mobile-field-header" onClick={() => setActiveField(activeField === 'dates' ? null : 'dates')}>
                <h3>{translations?.search?.when || 'Quand ?'}</h3>
                <div className="mobile-field-value">{dateDisplay}</div>
              </div>
              {activeField === 'dates' && (
                <div className="mobile-field-content">
                  <PrimeReactProvider>
                    <Calendar
                      value={date1 as any}
                      onChange={(e) => {
                        setDate1(e.value as Date | null);
                        setActiveField(null);
                      }}
                      inline
                      selectionMode="single"
                      numberOfMonths={1}
                      minDate={new Date()}
                      className="airbnb-calendar calendar-compact"
                      touchUI
                      showIcon={false}
                    />
                  </PrimeReactProvider>
                </div>
              )}
            </div>

            <div className="mobile-search-footer">
              <button type="button" className="clear-all-button" onClick={clearAll}>
                {translations?.search?.clearAll || 'Effacer'}
              </button>
              <button type="submit" className="mobile-search-submit" aria-label="Rechercher">
                <i className="fa fa-search" />
                {translations?.search?.searchButton || 'Rechercher'}
              </button>
            </div>
          </form>
        </div>
      </div>
    );
  }

  /* ── Desktop pill bar ──────────────────────────────────────────────────── */
  const urlParams = new URLSearchParams(location.search);
  const isSearchMode = !!(urlParams.get('city') || urlParams.get('date') || urlParams.get('categoryId'));
  const hasActiveFilter = !!(urlParams.get('categoryId'));

  return (
    <div className="act-search-wrapper">
      <div className="act-snav-inner">
        {/* Filter button — left of pill, only in search mode */}
        {isSearchMode && (
          <button
            type="button"
            className={`act-filter-btn${hasActiveFilter ? ' active' : ''}`}
            onClick={() => window.dispatchEvent(new CustomEvent('cardnd:open-activity-filters'))}
          >
            <i className="fas fa-sliders-h" />
            Filtres
          </button>
        )}

        <div className="search-nav-form act-snav-pill">
        <form onSubmit={handleSubmit}>
          <div className={`search-fields-row ${focusedField ? 'has-focus' : ''}`}>

            {/* City */}
            <div
              className={`search-field search-field-city${cityError ? ' city-error' : ''}${focusedField === 'city' ? ' is-focused' : ''}`}
              ref={searchRef}
            >
              <label htmlFor="act-search-city">{translations?.search?.where || 'Où ?'}</label>
              <input
                id="act-search-city"
                ref={cityInputRef}
                type="text"
                value={searchValue}
                onChange={(e) => {
                  setSearchValue(e.target.value);
                  setCity(e.target.value);
                  if (cityError) setCityError(false);
                  setShowSuggestions(true);
                  setShowDatePicker(false);
                }}
                onFocus={() => { setShowSuggestions(true); setFocusedField('city'); }}
                placeholder={translations?.search?.placeholder || 'Destination'}
              />
              {showSuggestions && (
                <div className="suggestions-dropdown">
                  <div className="suggestions-header">{translations?.search?.suggested || 'Suggestions'}</div>
                  {cities
                    .filter(c => c.name.toLowerCase().includes(searchValue.toLowerCase()))
                    .map((c, idx) => (
                      <div key={idx} className="suggestion-item" onClick={() => handleCitySelect(c.name)}>
                        <div className="suggestion-icon-wrapper" style={{ backgroundColor: c.color }}>
                          <i className={c.icon} style={{ color: 'white' }} />
                        </div>
                        <div className="suggestion-content">
                          <div className="suggestion-title">{c.name}</div>
                          <div className="suggestion-description">{c.description}</div>
                        </div>
                      </div>
                    ))}
                </div>
              )}
            </div>

            <div className="field-divider" />

            {/* Date range */}
            <div
              className={`search-field date-range-field act-search-date-field${focusedField === 'dates' ? ' is-focused' : ''}`}
              ref={dateRef}
            >
              <label id="act-label-dates" htmlFor="act-date-input">
                {translations?.search?.when || 'Quand ?'}
              </label>
              <input
                id="act-date-input"
                aria-labelledby="act-label-dates"
                type="text"
                value={dateDisplay}
                onClick={() => { setShowDatePicker(true); setFocusedField('dates'); }}
                readOnly
                className="date-range-input"
                placeholder={translations?.search?.addDates || 'Ajouter des dates'}
              />
              {showDatePicker && (
                <div className="date-range-picker-container">
                  <PrimeReactProvider>
                    <Calendar
                      value={date1 as any}
                      onChange={(e) => {
                        setDate1(e.value as Date | null);
                        setShowDatePicker(false);
                        setFocusedField(null);
                      }}
                      inline
                      selectionMode="single"
                      numberOfMonths={1}
                      minDate={new Date()}
                      className="airbnb-calendar calendar-compact"
                      touchUI={false}
                      showIcon={false}
                    />
                  </PrimeReactProvider>
                </div>
              )}
            </div>

            {/* Search button */}
            <div className="search-field button-field">
              <button className="search-button2" type="submit" aria-label="Rechercher">
                <i className="fa fa-search" aria-hidden="true" />
              </button>
            </div>
          </div>
        </form>
        </div>{/* end act-snav-pill */}
      </div>{/* end act-snav-inner */}
    </div>
  );
};

export default ActivitySearchNav;
