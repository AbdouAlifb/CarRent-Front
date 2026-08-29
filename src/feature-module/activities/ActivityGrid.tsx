import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import axios from 'axios';
import axiosInstance from '../../core/services/axiosInstance';
import BASE_URL from '../../config';
import { useAuth } from '../../core/context/AuthContext';
import ActivityCard from './ActivityCard';
import ActivityAuthModal from './ActivityAuthModal';
// import ActivitySearchNav from './ActivitySearchNav'; // [HERO MODE]
import CityActivityRow from './CityActivityRow';
import ActivityCategoryStrip from './ActivityCategoryStrip';
import { ACTIVITY_CATEGORIES_VISIBLE } from '../../core/featureFlags';
import VehicleCrossSellRow from './VehicleCrossSellRow';
import OnlinePaymentAnnouncementModal from '../common/OnlinePaymentAnnouncementModal';
import { ActivityGridSEO } from './ActivitySEO';
import { ActivityCategory } from './types';
import ActivityFilterModal, {
  LocalFilters,
  DEFAULT_FILTERS,
  applyLocalFilters,
} from './ActivityFilterModal';
// import HeroBanner from '../common/HeroBanner'; // [HERO MODE]
import { Activity } from './types';
import { useLanguage } from '../../core/context/LanguageContext';
import './activities.css';
import './activityFilterModal.css';

const CITY_ORDER = ['Marrakech', 'Casablanca', 'Rabat', 'Agadir', 'Fès', 'Tanger', 'Essaouira', 'Chefchaouen'];

const ActivityGrid: React.FC = () => {
  const { translations } = useLanguage();
  const t = translations?.activities || {};
  const location = useLocation();
  const navigate = useNavigate();

  const urlParams = new URLSearchParams(location.search);
  const cityParam = urlParams.get('city') || '';
  const dateParam = urlParams.get('date') || '';
  const categoryIdParam = urlParams.get('categoryId') || '';
  const isSearchMode = !!(cityParam || dateParam || categoryIdParam);

  const { isAuthenticated } = useAuth();
  const [activities, setActivities] = useState<Activity[]>([]);
  const [loading, setLoading] = useState(true);
  const [showFilters, setShowFilters] = useState(false);
  const [localFilters, setLocalFilters] = useState<LocalFilters>({ ...DEFAULT_FILTERS });
  const [activityWishlistIds, setActivityWishlistIds] = useState<string[]>([]);
  const [authOpen, setAuthOpen] = useState(false);
  const [showActivitiesAnnouncement, setShowActivitiesAnnouncement] = useState(false);
  const pendingActionRef = useRef<(() => void) | null>(null);

  // Mirror the vehicle landing announcement, with an independent visit count.
  // It appears after 1.5s on the first three Activities page loads per browser.
  useEffect(() => {
    const storageKey = 'cardnd_activities_popup_count';
    const seenCount = parseInt(localStorage.getItem(storageKey) || '0', 10);
    if (seenCount >= 3) return;

    const timer = window.setTimeout(() => {
      setShowActivitiesAnnouncement(true);
      localStorage.setItem(storageKey, String(seenCount + 1));
    }, 1500);

    return () => window.clearTimeout(timer);
  }, []);

  // Reset local filters when search params change (new search = fresh filters)
  useEffect(() => {
    setLocalFilters({ ...DEFAULT_FILTERS });
  }, [cityParam, categoryIdParam, dateParam]);

  useEffect(() => {
    if (!isAuthenticated) { setActivityWishlistIds([]); return; }
    axiosInstance.get('/api/activity-wishlist')
      .then(r => setActivityWishlistIds((r.data || []).map((a: any) => a._id)))
      .catch(() => { /* ignore — wishlist is non-critical */ });
  }, [isAuthenticated]);

  const toggleWishlist = async (activityId: string) => {
    const isIn = activityWishlistIds.includes(activityId);
    try {
      if (isIn) {
        await axiosInstance.delete(`/api/activity-wishlist/${activityId}`);
        setActivityWishlistIds(prev => prev.filter(id => id !== activityId));
      } else {
        await axiosInstance.post(`/api/activity-wishlist/${activityId}`);
        setActivityWishlistIds(prev => [...prev, activityId]);
      }
    } catch { /* ignore — optimistic update */ }
  };

  const handleWishlistClick = (activityId: string) => {
    // Favoriting requires an account — open the in-page auth modal (no guest),
    // then resume the toggle once logged in.
    if (!isAuthenticated) {
      pendingActionRef.current = () => toggleWishlist(activityId);
      setAuthOpen(true);
      return;
    }
    toggleWishlist(activityId);
  };

  const onAuthSuccess = () => {
    setAuthOpen(false);
    const fn = pendingActionRef.current;
    pendingActionRef.current = null;
    fn?.();
  };

  // Listen for filter button click dispatched from ActivitySearchNav
  useEffect(() => {
    const handler = () => setShowFilters(true);
    window.addEventListener('cardnd:open-activity-filters', handler);
    return () => window.removeEventListener('cardnd:open-activity-filters', handler);
  }, []);

  // [HERO MODE — commented out: body class that hides the header search bar while hero is visible]
  // useEffect(() => {
  //   if (!isSearchMode) {
  //     document.body.classList.add('has-act-hero');
  //   } else {
  //     document.body.classList.remove('has-act-hero');
  //   }
  //   return () => {
  //     document.body.classList.remove('has-act-hero');
  //   };
  // }, [isSearchMode]);

  useEffect(() => {
    const ctrl = new AbortController();
    setLoading(true);
    const params: Record<string, string> = {};
    if (cityParam) params.city = cityParam;
    if (categoryIdParam) params.categoryId = categoryIdParam;
    axios
      .get(`${BASE_URL}/api/client/activities`, { params, signal: ctrl.signal } as any)
      .then(r => setActivities(Array.isArray(r.data) ? r.data : []))
      .catch(e => { if (e.name !== 'CanceledError') console.error(e); })
      .finally(() => setLoading(false));
    return () => ctrl.abort();
  }, [cityParam, categoryIdParam]);

  // Search mode: flat list filtered by date, then local filters
  const searchResults = useMemo(() => {
    if (!isSearchMode) return [];
    let list = [...activities];
    if (dateParam) {
      const selectedDay = new Date(dateParam).getDay();
      list = list.filter(a => {
        const pattern = a.scheduleTemplate?.weeklyPattern;
        if (!pattern || pattern.length === 0) return true;
        return pattern.some(p => p.dayOfWeek === selectedDay);
      });
    }
    return list.sort((a, b) => (b.ratingStats?.avg || 0) - (a.ratingStats?.avg || 0));
  }, [activities, isSearchMode, dateParam]);

  // Apply local (non-URL) filters on top of date-filtered results
  const filteredResults = useMemo(
    () => applyLocalFilters(searchResults, localFilters),
    [searchResults, localFilters],
  );

  // Browse mode: activities grouped by city, sorted by CITY_ORDER
  const cityRows = useMemo(() => {
    if (isSearchMode) return [];
    const map = new Map<string, Activity[]>();
    activities.forEach(a => {
      const key = a.city;
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(a);
    });
    const ordered: Array<{ city: string; items: Activity[] }> = [];
    CITY_ORDER.forEach(c => {
      if (map.has(c)) { ordered.push({ city: c, items: map.get(c)! }); map.delete(c); }
    });
    map.forEach((items, city) => ordered.push({ city, items }));
    return ordered;
  }, [activities, isSearchMode]);

  const empty = isSearchMode ? filteredResults.length === 0 : cityRows.length === 0;

  /**
   * One city in the catalogue → a wrapped grid of large cards instead of a
   * horizontal scroller. A single row of small cards under a « Voir plus » arrow
   * reads as a slice of a bigger catalogue that does not exist yet.
   *
   * Derived, never configured: the day a second city publishes an activity this
   * is false again and the page returns to per-city rows on its own. There is no
   * flag to unset and nothing to remember at launch.
   */
  const soleCityRow = cityRows.length === 1 ? cityRows[0] : null;

  // Derive category name from populated activities for SEO title
  const categoryName = useMemo(() => {
    if (!categoryIdParam || activities.length === 0) return '';
    const cat = activities[0]?.categoryId;
    return typeof cat === 'object' && cat !== null ? (cat as ActivityCategory).name : '';
  }, [activities, categoryIdParam]);


  const handleFilterApply = (newCategoryId: string, filters: LocalFilters) => {
    setLocalFilters(filters);
    setShowFilters(false);
    // Category change → update URL so API re-fetches
    const q = new URLSearchParams(location.search);
    if (newCategoryId) q.set('categoryId', newCategoryId);
    else q.delete('categoryId');
    navigate(`/activities?${q.toString()}`);
  };

  return (
    <>
      <ActivityGridSEO
        city={cityParam || undefined}
        categoryName={categoryName || undefined}
        activities={isSearchMode ? filteredResults : activities}
      />

      {/* [HERO MODE — commented out: hero banner with search bar overlaid, restore to go back]
      {!isSearchMode && (
        <HeroBanner
          bannerImage="assets/banner/banner-hero-3.jpeg"
          alt="Activités au Maroc"
          searchSlot={<ActivitySearchNav />}
        />
      )}
      */}
      <div className="activity-page">

        {loading ? (
          <div className="activity-page__empty">{t.loading || 'Chargement...'}</div>
        ) : empty ? (
          <div className="activity-page__empty">
            <div style={{ fontSize: 18, fontWeight: 700, color: '#0f172a', marginBottom: 6 }}>
              {t.emptyTitle || 'Aucune activité trouvée'}
            </div>
            <div>{t.emptySubtitle || "Essayez d'élargir vos filtres."}</div>
          </div>
        ) : isSearchMode ? (
          <>
            <div className="activity-page__search-grid">
              {filteredResults.map(a => (
                <ActivityCard
                  key={a._id}
                  activity={a}
                  size="large"
                  isWishlisted={activityWishlistIds.includes(a._id)}
                  onWishlistClick={handleWishlistClick}
                />
              ))}
            </div>
            <VehicleCrossSellRow city={cityParam} />
          </>
        ) : (
          <>
            {ACTIVITY_CATEGORIES_VISIBLE && <ActivityCategoryStrip activities={activities} />}
            {soleCityRow ? (
              <section className="activity-page__city-block">
                <Link
                  to={`/activities?city=${encodeURIComponent(soleCityRow.city)}`}
                  className="activity-page__city-heading-link"
                >
                  <h2 className="activity-page__city-heading">
                    Expériences à {soleCityRow.city}
                    <span><i className="fas fa-chevron-right" /></span>
                  </h2>
                </Link>

                <div className="activity-page__city-grid">
                  {soleCityRow.items.map(a => (
                    <ActivityCard
                      key={a._id}
                      activity={a}
                      size="large"
                      showCity={false}
                      isWishlisted={activityWishlistIds.includes(a._id)}
                      onWishlistClick={handleWishlistClick}
                    />
                  ))}
                </div>
              </section>
            ) : (
              cityRows.map(({ city, items }) => (
                <CityActivityRow
                  key={city}
                  city={city}
                  activities={items}
                  wishlistIds={activityWishlistIds}
                  onWishlistClick={handleWishlistClick}
                />
              ))
            )}
            <VehicleCrossSellRow />
          </>
        )}
      </div>

      <ActivityFilterModal
        isOpen={showFilters}
        onClose={() => setShowFilters(false)}
        initialCategoryId={categoryIdParam}
        localFilters={localFilters}
        onApply={handleFilterApply}
        activities={searchResults}
      />

      <ActivityAuthModal
        show={authOpen}
        onHide={() => { setAuthOpen(false); pendingActionRef.current = null; }}
        onSuccess={onAuthSuccess}
      />

      <OnlinePaymentAnnouncementModal
        show={showActivitiesAnnouncement}
        onClose={() => setShowActivitiesAnnouncement(false)}
        variant="activities"
      />
    </>
  );
};

export default ActivityGrid;
