import React, { useEffect, useState, useRef ,useMemo ,useLayoutEffect} from "react";
import { Link } from "react-router-dom";
import Seo from "../../../seo/Seo";
import AOS from "aos";
import "aos/dist/aos.css";
import { all_routes } from "../../router/all_routes";
import Footer from "../../common/footer";
import Header from "../../common/header";
import  { CarCardsSkeleton } from "./CarCards";
import BASE_URL from "../../../config";
import { toast, ToastContainer } from "react-toastify";
import axios from "axios";
import { useAuth } from "../../../core/context/AuthContext";
import "react-toastify/dist/ReactToastify.css";
import { useNavigate } from "react-router-dom";
import axiosInstance from "../../../core/services/axiosInstance";
import "react-toastify/dist/ReactToastify.css";
// import { Helmet } from "react-helmet";
import "../../../style/stylesheet/CategoryChips.css";
import { useLanguage } from "../../../core/context/LanguageContext";
import JsonLd from "../../../seo/JsonLd";
import RatingModal from "../../common/RatingModal";
import { useCompletedReservationCheck } from "../../../hooks/useCompletedReservationCheck";
import MarketingConsentModal from "../../common/MarketingConsentModal";
import OnlinePaymentAnnouncementModal from "../../common/OnlinePaymentAnnouncementModal";
import HeroBanner from "../HeroBanner";
import { useScrollBanner } from "../../../hooks/useScrollBanner";
import CityCarRow from "./CityCarRow";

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
  agencyId?: string;
  deposit?: number;
  vehicleType?: 'car';
}

interface Bike {
  _id: string;
  brand: string;
  model?: string;
  engineCC: number;
  permitRequired: string;
  fuelType: string;
  pricePerDay: number;
  pricePerDayDiscounted?: number;
  images: string[];
  city: string;
  agencyId?: string;
  deposit?: number;
  vehicleType: 'bike';
}

interface CityWithCars {
  _id: string;
  cars: Car[];
}

const HomeOne = () => {
  const routes = all_routes;
  const { translations } = useLanguage();
  const lang =translations.lang;
  const [sortBy, setSortBy] = useState<"createdAt" | "pricePerDay" | "deposit">("createdAt");
  const [order, setOrder] = useState<"asc" | "desc">("desc");

  const { isAuthenticated , client,refreshClientData  } = useAuth(); // Access authentication status
  const navigate = useNavigate(); // For programmatic navigation

  const [citiesWithCars, setCitiesWithCars] = useState<CityWithCars[]>([]);
  const [bikes, setBikes] = useState<Bike[]>([]);
  const [wishlistCars, setWishlistCars] = useState([]);

  const [wishlist, setWishlist] = useState([]);
  console.log(wishlistCars);

  const [, setIsSticky] = useState(false); // État pour fixer ou relâcher la barre
  const searchBarRef = useRef(null); // Référence pour la barre de recherche
  const initialOffset = useRef(0); // Stocke la position initiale

  const [, setIsMobile] = useState(false);
  const [loading, setLoading] = useState<boolean>(true);           // ← NEW
  const abortRef = useRef<AbortController | null>(null);  



  const isScrolled = useScrollBanner(420);

  useEffect(() => {
  document.body.classList.add('has-hero-banner');
  
  if (isScrolled) {
    document.body.classList.add('search-scrolled');
  } else {
    document.body.classList.remove('search-scrolled');
  }

  return () => {
    document.body.classList.remove('has-hero-banner');
    document.body.classList.remove('search-scrolled');
  };
}, [isScrolled]);


// Show marketing consent modal
const [showMarketingModal, setShowMarketingModal] = useState(false);
useEffect(() => {
  if (!isAuthenticated || !client) return;
  const hasSeenModal = sessionStorage.getItem('marketing_modal_shown');
  if (hasSeenModal) return;

  const needsConsent = client.marketingConsent !== true;
  
  if (needsConsent) {
    const timer = setTimeout(() => {
      setShowMarketingModal(true);
    }, 4000);

    return () => clearTimeout(timer);
  }
}, [isAuthenticated, client]);

console.log('showMarketingModal state:', showMarketingModal);

// Online payment announcement popup — shows once per page load, for the first 3 page loads on this browser, then never again
const [showPaymentAnnouncement, setShowPaymentAnnouncement] = useState(false);
useEffect(() => {
  const seenCount = parseInt(localStorage.getItem('cardnd_payment_popup_count') || '0', 10);
  if (seenCount >= 3) return;

  const timer = setTimeout(() => {
    setShowPaymentAnnouncement(true);
    localStorage.setItem('cardnd_payment_popup_count', String(seenCount + 1));
  }, 1500);

  return () => clearTimeout(timer);
}, []);


  // Dropdown state/refs
const [openSort, setOpenSort] = useState(false);
const [openSortSheet, setOpenSortSheet] = useState(false);
const sortBtnRef = useRef<HTMLButtonElement | null>(null);
const sortMenuRef = useRef<HTMLDivElement | null>(null);

  const { completedReservation, dismissReservation } = useCompletedReservationCheck(
    isAuthenticated,
    client?.clientId
  );

const selectSort = (k: "pricePerDay" | "deposit" | "createdAt", d: "asc" | "desc") => {
  setSortBy(k);
  setOrder(d);
  setOpenSort(false);
  setOpenSortSheet(false);
};

const handleSortBtnClick = () => {
  if (window.innerWidth <= 768) {
    setOpenSortSheet(s => !s);
  } else {
    setOpenSort(s => !s);
  }
};
useEffect(() => {
  const buildVal = process.env.REACT_APP_META_PIXEL_ID;
  const runtimeVal = (window as any)?._env_?.REACT_APP_META_PIXEL_ID;
  console.log("[Cardnd] META_PIXEL_ID build =", buildVal ?? "undefined");
  console.log("[Cardnd] META_PIXEL_ID runtime =", runtimeVal ?? "undefined");
}, []);


const isActive = (k: "pricePerDay" | "deposit" | "createdAt", d: "asc" | "desc") =>
  sortBy === k && order === d;
useLayoutEffect(() => {
  function positionMenu() {
    const btn = sortBtnRef.current as HTMLElement | null;
    const menu = sortMenuRef.current as HTMLElement | null;
    if (!openSort || !btn || !menu) return;

    const isMobile = window.innerWidth <= 768;

    // Reset to default on desktop; use CSS absolute there
    if (!isMobile) {
      menu.style.position = "";
      menu.style.left = "";
      menu.style.right = "";
      menu.style.top = "";
      menu.style.maxWidth = "";
      return;
    }

    // Force a fixed, viewport-clamped dropdown on mobile
    menu.style.position = "fixed";
    menu.style.right = "auto";
    menu.style.left = "0px";       // will be recalculated below
    menu.style.top = "0px";
    const btnRect = btn.getBoundingClientRect();

    // Preferred menu width (auto), capped to viewport
    // Use current width if rendered; fall back to 280
    const vwPad = 8; // 8px margin on each side
    const maxW = Math.max(200, Math.min(window.innerWidth - vwPad * 2, 420));
    // Ensure the element has a width to measure
    menu.style.maxWidth = `${maxW}px`;
    menu.style.width = "max-content";

    // Measure
    const menuWidth = Math.min(menu.offsetWidth || 280, maxW);

    // Center under button, then clamp to viewport
    let left = btnRect.left + btnRect.width / 2 - menuWidth / 2;
    left = Math.max(vwPad, Math.min(left, window.innerWidth - menuWidth - vwPad));
    const top = Math.round(btnRect.bottom + 8);

    // Apply
    menu.style.left = `${Math.round(left)}px`;
    menu.style.top = `${top}px`;
  }

  positionMenu();
  window.addEventListener("resize", positionMenu);
  window.addEventListener("scroll", positionMenu, true);
  return () => {
    window.removeEventListener("resize", positionMenu);
    window.removeEventListener("scroll", positionMenu, true);
  };
}, [openSort]);
 const tSort = translations.home.sort;
 const currentSortLabel = useMemo(() => {
   if (sortBy === "createdAt") return tSort.reset.current;
   const keyLabel = sortBy === "pricePerDay" ? tSort.key.price : tSort.key.deposit;
   const dirLabel = order === "asc" ? tSort.dir.asc : tSort.dir.desc;
   return `${keyLabel}${tSort.separator}${dirLabel}`;
 }, [sortBy, order, tSort]);

// close on outside click / Esc
useEffect(() => {
  const onDown = (e: MouseEvent) => {
    if (!openSort) return;
    const t = e.target as Node;
    if (sortBtnRef.current?.contains(t)) return;
    if (sortMenuRef.current?.contains(t)) return;
    setOpenSort(false);
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === "Escape") setOpenSort(false);
  };
  document.addEventListener("mousedown", onDown);
  document.addEventListener("keydown", onKey);
  return () => {
    document.removeEventListener("mousedown", onDown);
    document.removeEventListener("keydown", onKey);
  };
}, [openSort]);


  // Fonction pour détecter la taille de l'écran
  useEffect(() => {
    const handleResize = () => {
      setIsMobile(window.innerWidth < 768);
    };

    handleResize();
    window.addEventListener("resize", handleResize);

    return () => {
      window.removeEventListener("resize", handleResize);
    };
  }, []);

  useEffect(() => {
    // Définit la position initiale après le rendu
    const handleResize = () => {
      if (searchBarRef.current) {
        initialOffset.current = searchBarRef.current.offsetTop;
      }
    };
    handleResize();

    // Ajouter un écouteur pour redimensionnement
    window.addEventListener("resize", handleResize);

    return () => {
      window.removeEventListener("resize", handleResize);
    };
  }, []);

  useEffect(() => {
    const handleScroll = () => {
      if (window.scrollY >= initialOffset.current) {
        setIsSticky(true);
      } else {
        setIsSticky(false);
      }
    };

    window.addEventListener("scroll", handleScroll);

    return () => {
      window.removeEventListener("scroll", handleScroll);
    };
  }, []);


useEffect(() => {
  abortRef.current?.abort();
  const ac = new AbortController();
  abortRef.current = ac;

  setLoading(true);
  Promise.all([
    axios.get<{ citiesWithCars: CityWithCars[]; totalCities: number }>(
      `${BASE_URL}/api/client/cars-by-city`,
      {
        params: { sortBy: "pricePerDay", order: "asc" },
        signal: ac.signal,
      }
    ),
    axios.get(`${BASE_URL}/api/client/bikes`, { signal: ac.signal }).catch(() => null),
    axios.get(`${BASE_URL}/api/categories`, { signal: ac.signal }),
  ])
    .then(([carsRes, bikesRes, catRes]) => {
      setCitiesWithCars(carsRes.data?.citiesWithCars ?? []);
      setBikes(bikesRes?.data?.bikes ?? []);
      setCategories(catRes.data ?? []);
    })
    .catch((err) => {
      if (axios.isCancel?.(err)) return;
      console.error("Fetch failed", err);
      toast.error("Failed to load data.");
    })
    .finally(() => {
      setLoading(false);
    });

  return () => ac.abort();
}, []); // Remove sortBy/order dependencies

const sortedCitiesWithCars = useMemo(() => {
  const effectivePrice = (c: any): number =>
    Number(c?.pricePerDayDiscounted ?? c?.pricePerDay ?? Number.POSITIVE_INFINITY);

  const dir = order === "asc" ? 1 : -1;

  return citiesWithCars.map((cityData) => ({
    ...cityData,
    cars: [...cityData.cars].sort((a: any, b: any) => {
      let av: number, bv: number;
      if (sortBy === "pricePerDay") {
        av = effectivePrice(a);
        bv = effectivePrice(b);
      } else if (sortBy === "deposit") {
        av = Number(a?.deposit ?? Number.POSITIVE_INFINITY);
        bv = Number(b?.deposit ?? Number.POSITIVE_INFINITY);
      } else {
        // createdAt: keep original server order
        return 0;
      }
      if (av === bv) return String(a._id).localeCompare(String(b._id));
      return av > bv ? dir : -dir;
    }),
  }));
}, [citiesWithCars, sortBy, order]);

  useEffect(() => {
    if (isAuthenticated) {
      const fetchWishlistCars = async () => {
        try {
          const response = await axiosInstance.get("/api/wishlist");
          setWishlistCars(response.data);
          // Store wishlist car IDs for easy lookup
          setWishlist(response.data.map((car) => car._id));
        } catch (error) {
          console.error("Error fetching wishlist cars:", error);
        }
      };

      fetchWishlistCars();
    } else {
      // Clear wishlist data if not authenticated
      setWishlistCars([]);
      setWishlist([]);
    }
  }, [isAuthenticated]);

  const handleWishlistClick = async (carId) => {
    if (!isAuthenticated) {
      // Redirect to register page
      navigate("/authentication/register");
      return;
    }

    try {
      if (wishlist.includes(carId)) {
        // Remove from wishlist
        await axiosInstance.delete(`/api/wishlist/${carId}`);
        setWishlist((prevWishlist) =>
          prevWishlist.filter((id) => id !== carId)
        );
        // toast.error("Removed from the WishList successfully!");
      } else {
        // Add to wishlist
        await axiosInstance.post(`/api/wishlist/${carId}`);
        setWishlist((prevWishlist) => [...prevWishlist, carId]);
        // toast.success("Added to the WishList successfully!");
      }
    } catch (error) {
      console.error("Error updating wishlist:", error);
    }
  };

  const [categories, setCategories] = useState([]);
  const [activeTab, setActiveTab] = useState<'cars' | 'bikes'>('cars');

  const catsForTab = categories.filter((c: any) => (c.type || 'cars') === activeTab);

  useEffect(() => {
    AOS.init({ duration: 1200, once: true });
  }, []);
  //  const activeChipStyle = { background: "#065A2B", color: "#fff", borderColor: "#065A2B" };
  // NEW: instant client-side sorting
  // const sortedCars = useMemo(() => {
  //   const key = sortBy;                      // 'pricePerDay' | 'deposit' | 'createdAt'
  //   const dir = order === "asc" ? 1 : -1;
  //   return [...cars].sort((a: any, b: any) => {
  //     // robust numeric read; push missing values to the end
  //     const toNum = (v: any) => {
  //       const n = Number(v);
  //       return Number.isFinite(n) ? n : (order === "asc" ? Number.POSITIVE_INFINITY : Number.NEGATIVE_INFINITY);
  //     };
  //     const av = toNum(a?.[key]);
  //     const bv = toNum(b?.[key]);
  //     if (av === bv) return String(a?._id).localeCompare(String(b?._id)); // stable tie-breaker
  //     return av > bv ? dir : -dir;
  //   });
  // }, [cars, sortBy, order]);
  // const sortedCars = useMemo(() => {
  //   const key = sortBy;
  //   const dir = order === "asc" ? 1 : -1;
  //   return [...cars].sort((a: any, b: any) => {
  //     const toNum = (v: any) => {
  //       const n = Number(v);
  //       return Number.isFinite(n) ? n : (order === "asc" ? Number.POSITIVE_INFINITY : Number.NEGATIVE_INFINITY);
  //     };
  //     const av = toNum(a?.[key]);
  //     const bv = toNum(b?.[key]);
  //     if (av === bv) return String(a?._id).localeCompare(String(b?._id));
  //     return av > bv ? dir : -dir;
  //   });
  // }, [cars, sortBy, order]);


  // effective unit price (discounted if present)
// const unitPriceAny = (c: any) =>
//   Number(c?.pricePerDayDiscounted ?? c?.pricePerDay ?? Number.POSITIVE_INFINITY);

// On initial load (no user sort), pin the top-10 cheapest cars first
// const bestDealFirstCars = useMemo(() => {
//   if (hasUserSorted) return sortedCars;

//   // find top-10 by unit price
//   const byPrice = [...sortedCars].sort((a, b) => unitPriceAny(a) - unitPriceAny(b));
//   const top = byPrice.slice(0, 10);
//   const topSet = new Set(top.map((c) => c._id));

//   // keep top ordered by price asc, then the rest in the current order
//   const rest = sortedCars.filter((c: any) => !topSet.has(c._id));
//   return [...top, ...rest];
// }, [sortedCars, hasUserSorted]);

// hadlers for marketing consent modal
const handleMarketingAccept = async () => {
  setShowMarketingModal(false);
  sessionStorage.setItem('marketing_modal_shown', 'true');
  try {
    await refreshClientData();
  } catch (error) {
    console.error('Error refreshing client data:', error);
  }
};

const handleMarketingDismiss = () => {
  setShowMarketingModal(false);
  sessionStorage.setItem('marketing_modal_shown', 'true');
};

  return (
    <>
      <Header />
      {/* Banner */}
      <HeroBanner />
<Seo
  lang={lang}
  title={translations.home.helmet.title}
  description={translations.home.helmet.description}
  canonical="https://cardnd.com/"
  alternates={{
    "fr-MA": "https://cardnd.com/fr/",
    "ar-MA": "https://cardnd.com/ar/",
    "en": "https://cardnd.com/en/"
  }}
  ogImage="https://cardnd.com/assets/cardnd-og.jpg"
/>
<JsonLd json={{
 "@context":"https://schema.org",
 "@type":"Organization",
 "name":"Cardnd",
 "url":"https://cardnd.com",
 "logo":"https://cardnd.com/assets/logo.png",
 "sameAs":["https://www.linkedin.com/company/cardnd"]
}} />
<JsonLd json={{
 "@context":"https://schema.org",
 "@type":"WebSite",
 "url":"https://cardnd.com",
 "potentialAction":{
   "@type":"SearchAction",
   "target":"https://cardnd.com/en/search?query={query}",
   "query-input":"required name=query"
 }
}} />
      {/* categories section */}
<section className="section popular-services popular-explore">
  <div className="container">
    <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 14 }}>
      <div className="cat-type-tabs">
        <button
          className={`cat-tab${activeTab === 'cars' ? ' active' : ''}`}
          onClick={() => setActiveTab('cars')}
        >
          {translations.home.tabCars}
        </button>
        <button
          className={`cat-tab${activeTab === 'bikes' ? ' active' : ''}`}
          onClick={() => setActiveTab('bikes')}
        >
          {translations.home.tabMotos}
        </button>
      </div>
    </div>
    <div className="categories-wrapper">
      {/* LEFT: sort group */}
      <div className="sort-group">
        <span className="sort-label">{translations.home.sort.label}</span>

        <div className="sort-dropdown">
          <button
            ref={sortBtnRef}
            type="button"
            className={`category-chip sort-button${sortBy !== "createdAt" ? " is-sorted" : ""}`}
            onClick={handleSortBtnClick}
            aria-haspopup="listbox"
            aria-expanded={openSort}
            aria-label={translations.home.sort.aria}
          >
            <i className="bx bx-sort-alt-2 sort-icon-mobile" />
            <span className="sort-label-text">{currentSortLabel}</span>
            <span className="chev">▾</span>
          </button>

          {openSort && (
            <div
              ref={sortMenuRef}
              className="sort-menu"
              role="listbox"
              tabIndex={-1}
              aria-label="Sort options"
            >
              <div className="sort-menu-section">{translations.home.sort.key.price}</div>
              <button
                role="option"
                className={isActive("pricePerDay", "asc") ? "active" : ""}
                onClick={() => selectSort("pricePerDay", "asc")}
              >
                <span className="sort-opt-arrow">↑</span>
                <span className="sort-opt-key">{translations.home.sort.key.price}</span>
                <span className="sort-opt-dir">{translations.home.sort.dir.asc}</span>
              </button>
              <button
                role="option"
                className={isActive("pricePerDay", "desc") ? "active" : ""}
                onClick={() => selectSort("pricePerDay", "desc")}
              >
                <span className="sort-opt-arrow">↓</span>
                <span className="sort-opt-key">{translations.home.sort.key.price}</span>
                <span className="sort-opt-dir">{translations.home.sort.dir.desc}</span>
              </button>

              <div className="sort-menu-section">{translations.home.sort.key.deposit}</div>
              <button
                role="option"
                className={isActive("deposit", "asc") ? "active" : ""}
                onClick={() => selectSort("deposit", "asc")}
              >
                <span className="sort-opt-arrow">↑</span>
                <span className="sort-opt-key">{translations.home.sort.key.deposit}</span>
                <span className="sort-opt-dir">{translations.home.sort.dir.asc}</span>
              </button>
              <button
                role="option"
                className={isActive("deposit", "desc") ? "active" : ""}
                onClick={() => selectSort("deposit", "desc")}
              >
                <span className="sort-opt-arrow">↓</span>
                <span className="sort-opt-key">{translations.home.sort.key.deposit}</span>
                <span className="sort-opt-dir">{translations.home.sort.dir.desc}</span>
              </button>

              <button
                role="option"
                className={isActive("createdAt", "desc") ? "active clear" : "clear"}
                onClick={() => selectSort("createdAt", "desc")}
              >
                {translations.home.sort.reset.button}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* CENTER: chips */}
      <div className="chips-line">
        {catsForTab.length === 0 ? (
          <span style={{ fontSize: 13, color: '#9ca3af', padding: '4px 8px' }}>
            Aucune catégorie disponible
          </span>
        ) : catsForTab.map((cat: any) => (
          <Link
            key={cat._id}
            to={`${routes.listingGrid}/${cat.slug}${activeTab === 'bikes' ? '?type=bikes' : ''}`}
            className="category-chip"
          >
            {cat.name}
          </Link>
        ))}
      </div>
    </div>
  </div>
</section>


      <section className="vehicle-count-section">
        <div className="container">
          {/* <div className="vehicle-count">
            <span style={{color: 'black', fontSize:'14px'}}><b>{cars.length} {translations.home.MAinContent}</b></span>
          </div> */}
        </div>
      </section>


          {loading ? (
            <CarCardsSkeleton count={10} />
          ) : activeTab === 'cars' ? (
            /* ── Cars mode: city rows with cars only ── */
            <>
              {sortedCitiesWithCars.map((cityData) => (
                <CityCarRow
                  key={cityData._id}
                  city={cityData._id}
                  cars={cityData.cars}
                  bikes={[]}
                  wishlist={wishlist}
                  onWishlistClick={handleWishlistClick}
                  vehicleType="cars"
                />
              ))}
            </>
          ) : (
            /* ── Bikes mode: city rows with bikes only ── */
            <>
              {(() => {
                const bikeCities = [...new Set(bikes.map((b: any) => b.city))] as string[];
                if (bikeCities.length === 0) {
                  return (
                    <div style={{ textAlign: 'center', padding: '48px 0', color: '#9ca3af', fontSize: 15 }}>
                      Aucune moto disponible pour le moment.
                    </div>
                  );
                }
                return bikeCities.map((city) => (
                  <CityCarRow
                    key={city}
                    city={city}
                    cars={[]}
                    bikes={bikes.filter((b: any) => b.city === city)}
                    wishlist={wishlist}
                    onWishlistClick={handleWishlistClick}
                    vehicleType="bikes"
                  />
                ));
              })()}
            </>
          )}

      {/* Mobile sort bottom sheet */}
      {openSortSheet && (
        <>
          <div className="sort-sheet-backdrop" onClick={() => setOpenSortSheet(false)} />
          <div className="sort-sheet">
            <div className="sort-sheet-handle" />
            <div className="sort-sheet-title">{translations.home.sort.label}</div>

            <div className="sort-sheet-section">{translations.home.sort.key.price}</div>
            <button className={`sort-sheet-option${isActive("pricePerDay","asc") ? " active" : ""}`} onClick={() => selectSort("pricePerDay","asc")}>
              <span className="sort-opt-arrow">↑</span>
              <span className="sort-opt-key">{translations.home.sort.key.price}</span>
              <span className="sort-opt-dir">{translations.home.sort.dir.asc}</span>
            </button>
            <button className={`sort-sheet-option${isActive("pricePerDay","desc") ? " active" : ""}`} onClick={() => selectSort("pricePerDay","desc")}>
              <span className="sort-opt-arrow">↓</span>
              <span className="sort-opt-key">{translations.home.sort.key.price}</span>
              <span className="sort-opt-dir">{translations.home.sort.dir.desc}</span>
            </button>

            <div className="sort-sheet-section">{translations.home.sort.key.deposit}</div>
            <button className={`sort-sheet-option${isActive("deposit","asc") ? " active" : ""}`} onClick={() => selectSort("deposit","asc")}>
              <span className="sort-opt-arrow">↑</span>
              <span className="sort-opt-key">{translations.home.sort.key.deposit}</span>
              <span className="sort-opt-dir">{translations.home.sort.dir.asc}</span>
            </button>
            <button className={`sort-sheet-option${isActive("deposit","desc") ? " active" : ""}`} onClick={() => selectSort("deposit","desc")}>
              <span className="sort-opt-arrow">↓</span>
              <span className="sort-opt-key">{translations.home.sort.key.deposit}</span>
              <span className="sort-opt-dir">{translations.home.sort.dir.desc}</span>
            </button>

            <button className="sort-sheet-reset" onClick={() => selectSort("createdAt","desc")}>
              {translations.home.sort.reset.button}
            </button>
          </div>
        </>
      )}

      <ToastContainer />
      <Footer />

      {completedReservation && (
        <RatingModal
          show={!!completedReservation}
          onHide={dismissReservation}
          reservation={completedReservation}
          onRatingSubmitted={dismissReservation}
        />
      )}

      {showMarketingModal && (
            <MarketingConsentModal
              show={showMarketingModal}
              onAccept={handleMarketingAccept}
              onDismiss={handleMarketingDismiss}
            />
          )}

      <OnlinePaymentAnnouncementModal
        show={showPaymentAnnouncement}
        onClose={() => setShowPaymentAnnouncement(false)}
      />
    </>
  );
};

export default HomeOne;
