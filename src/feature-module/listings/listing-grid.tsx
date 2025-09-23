import React, { useEffect, useState ,useRef ,useMemo ,useLayoutEffect  } from "react";
import { Link } from "react-router-dom";
// import { Helmet } from "react-helmet";
import { toast, ToastContainer } from "react-toastify";
import axios from "axios";
import { useNavigate, useParams } from "react-router-dom";
import { useAuth } from "../../core/context/AuthContext";
import { useLocation } from "react-router-dom";
import { all_routes } from "../router/all_routes";
import BASE_URL from "../../config";
import axiosInstance from "../../core/services/axiosInstance";
import CarCards from "../home/home-one/CarCards";
import "../../style/stylesheet/CategoryChips.css";
import FilterModal from "./FilterModal";
import { useLanguage } from "../../core/context/LanguageContext";
import Seo from "../../seo/Seo";
import JsonLd from "../../seo/JsonLd";

// Add FilterState interface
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

const ListingGrid: React.FC = () => {
  const { translations } = useLanguage();
  const navigate = useNavigate();
  const routes = all_routes;
  const { isAuthenticated } = useAuth();
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [carsPerPage] = useState<number>(100);
  const [totalPages, setTotalPages] = useState<number>(1);

  const { categorySlug } = useParams<{ categorySlug?: string }>();

  const location = useLocation();
  const queryParams = new URLSearchParams(location.search);
  const city = queryParams.get("city");
  const startDate = queryParams.get("startDate");
  const returnDate = queryParams.get("returnDate");
  const pickupTime  = queryParams.get("pickupTime");  
  const returnTime  = queryParams.get("returnTime"); 
  const [cars, setCars] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [, setWishlistCars] = useState<any[]>([]);
  const [wishlist, setWishlist] = useState<string[]>([]);
  const [hoveredPage, setHoveredPage] = useState<number | null>(null);
  // sorting
  const [sortBy, setSortBy] = useState<"createdAt" | "pricePerDay" | "deposit">("createdAt");
  const [order, setOrder] = useState<"asc" | "desc">("desc");
  const [openSort, setOpenSort] = useState(false);
  const sortBtnRef = useRef<HTMLButtonElement | null>(null);
  const sortMenuRef = useRef<HTMLDivElement | null>(null);

  const selectSort = (k: "pricePerDay" | "deposit" | "createdAt", d: "asc" | "desc") => {
    setSortBy(k);
    setOrder(d);
     setCurrentPage(1); 
    setOpenSort(false);
  };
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

  const isActive = (k: "pricePerDay" | "deposit" | "createdAt", d: "asc" | "desc") =>
    sortBy === k && order === d;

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

  // Add filter modal states
  const [isFilterModalOpen, setIsFilterModalOpen] = useState<boolean>(false);
  const [appliedFilters, setAppliedFilters] = useState<FilterState>({
    vehicleTypes: [],
    transmission: "both",
    priceRange: {
      min: 1000,
      max: 27000,
    },
    fuelType: [],
    vehicleCategories: [],
    seats: 2,
  });

  // Derive current context
const hasDateParams = !!(startDate || returnDate || pickupTime || returnTime);
// inside component:
const chipsRef = useRef<HTMLDivElement | null>(null);
const [showLeft, setShowLeft] = useState(false);
const [showRight, setShowRight] = useState(false);

useEffect(() => {
  const el = chipsRef.current;
  if (!el) return;

  const update = () => {
    setShowLeft(el.scrollLeft > 0);
    // +1 to avoid off-by-one when at exact end
    setShowRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 1);
  };

  update();

  el.addEventListener("scroll", update, { passive: true });
  window.addEventListener("resize", update);

  const ro = new ResizeObserver(update);
  ro.observe(el);

  return () => {
    el.removeEventListener("scroll", update);
    window.removeEventListener("resize", update);
    ro.disconnect();
  };
}, []);

const scrollByAmount = (dir: "left" | "right") => {
  const el = chipsRef.current;
  if (!el) return;
  const delta = dir === "left" ? -Math.round(el.clientWidth * 0.8) : Math.round(el.clientWidth * 0.8);
  el.scrollBy({ left: delta, behavior: "smooth" });
};

// Detect if filters are at defaults
const isDefaultFilters = (f: FilterState) =>
  f.vehicleTypes.length === 0 &&
  f.transmission === "both" &&
  f.priceRange.min === 1000 && f.priceRange.max === 27000 &&
  f.fuelType.length === 0 &&
  f.vehicleCategories.length === 0 &&
  f.seats === 2;

const filtersActive = !isDefaultFilters(appliedFilters);

// Human titles
const categoryLabels: Record<string, string> = {
  economy: "Economy car rental",
  luxury: "Luxury car rental",
  "suv-44": "SUV / 4×4 rental",
};
const niceCategory = categorySlug ? (categoryLabels[categorySlug] || `${categorySlug} cars`) : null;
const niceCity = city ? city.charAt(0).toUpperCase() + city.slice(1) : null;

// Canonical base: category > city > listing root
const baseCanonical =
  categorySlug
    ? `https://cardnd.com/listings/listing-grid/${categorySlug}`
    : (city ? `https://cardnd.com/listings/listing-grid?city=${encodeURIComponent(city)}` 
            : `https://cardnd.com/listings/listing-grid`);

// Final canonical (strip varying params)
const canonical = baseCanonical;

// Robots: noindex search with dates/filters; index category & plain city
const robots = (hasDateParams || filtersActive) ? "noindex,follow" : undefined;

// Titles & descriptions
const title =
  categorySlug
    ? `${niceCategory} in Morocco | Cardnd`
    : (niceCity ? `Car rental in ${niceCity} | Cardnd` 
                : `Car rental across Morocco | Cardnd`);

const description =
  categorySlug
    ? `Book ${niceCategory} with verified agencies. Pay online or cash.`
    : (niceCity ? `Rent a car in ${niceCity}. Verified agencies. Pay online or cash.` 
                : `Secure car rentals across Morocco. Verified agencies. Pay online or cash.`);

// hreflang alternates (same path for all langs in SPA)
const alternates = {
  "fr-MA": canonical,
  "ar-MA": canonical,
  "en": canonical,
};

// JSON-LD: ItemList for the cars on this page
const itemListJson = {
  "@context": "https://schema.org",
  "@type": "ItemList",
  "numberOfItems": cars.length,
  "itemListElement": cars.map((car: any, idx: number) => ({
    "@type": "ListItem",
    "position": idx + 1,
    "url": `https://cardnd.com/listings/listing-details/${car._id}`,
    "item": {
      "@type": "Product",
      "name": `${car.brand ?? ""} ${car.model ?? ""} ${car.year ?? ""}`.trim(),
      "category": "Car rental",
      "offers": {
        "@type": "Offer",
        "priceCurrency": "MAD",
        "price": String(car.pricePerDay ?? car.dayPrice ?? ""),
        "availability": "https://schema.org/InStock"
      }
    }
  }))
};

// JSON-LD: Breadcrumbs
const breadcrumbJson = {
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  "itemListElement": [
    { "@type": "ListItem", "position": 1, "name": "Listings", "item": "https://cardnd.com/listings/listing-grid" },
    ...(categorySlug ? [{ "@type": "ListItem", "position": 2, "name": niceCategory, "item": baseCanonical }] : []),
    ...(niceCity ? [{ "@type": "ListItem", "position": 2, "name": niceCity, "item": baseCanonical }] : [])
  ]
};

  // Fetch categories
  useEffect(() => {
    const fetchCategories = async () => {
      try {
        const response = await axios.get(`${BASE_URL}/api/categories`);
        setCategories(response.data);
      } catch (error) {
        console.error("Error fetching categories", error);
      }
    };

    fetchCategories();
  }, []);

  // Main data fetching effect
  useEffect(() => {
    if (city) {
       fetchAvailableCars(city, startDate, returnDate, pickupTime, returnTime);
    } else if (categorySlug) {
      fetchCarsByCategory(categorySlug);
    } else {
      fetchAllCars();
    }
  }, [
    city,
    startDate,
    returnDate, pickupTime, returnTime, 
    categorySlug,
    currentPage,
    carsPerPage,
    appliedFilters,
       sortBy,            // ← added
   order  
  ]);

  const fetchAvailableCars = async (
    city: string,
    startDate: string | null,
    returnDate: string | null ,pickupTime:string|null, returnTime:string|null
  ) => {
    try {
      const params: any = {
        city,
        page: currentPage,
        limit: carsPerPage,
        // sortBy: "createdAt",
        // order: "desc",
       sortBy,         // ← use state
       order, 
        ...buildFilterParams(appliedFilters),
      };

      if (startDate) params.startDate = startDate;
      if (returnDate) params.returnDate = returnDate;
      if (pickupTime) params.pickupTime = pickupTime;   
      if (returnTime) params.returnTime = returnTime;  
      const response = await axios.get(
        `${BASE_URL}/api/client/available-cars`,
        { params }
      );
      setCars(response.data.cars);
      setTotalPages(response.data.totalPages);
    } catch (error) {
      toast.error("Error fetching available cars");
    }
  };

  const fetchCarsByCategory = async (categorySlug: string) => {
    try {
      const params: any = {
        page: currentPage,
        limit: carsPerPage,
        // sortBy: "createdAt",
        // order: "desc",
         sortBy,
       order,
        ...buildFilterParams(appliedFilters),
      };

      const response = await axios.get(
        `${BASE_URL}/api/category/${categorySlug}`,
        { params }
      );
      setCars(response.data.cars);
      setTotalPages(response.data.totalPages);
    } catch (error) {
      toast.error("Error fetching cars by category");
    }
  };

  const fetchAllCars = async () => {
    try {
      const params: any = {
        page: currentPage,
        limit: carsPerPage,
        // sortBy: "createdAt",
        // order: "desc",
        sortBy,
        order,
        ...buildFilterParams(appliedFilters),
      };

      const response = await axios.get(`${BASE_URL}/api/client/cars`, {
        params,
      });
      setCars(response.data.cars);
      setTotalPages(response.data.totalPages);
    } catch (error) {
      toast.error("There was an error fetching the cars!");
    }
  };

  // Helper function to build filter parameters for API calls
  const buildFilterParams = (filters: FilterState): Record<string, any> => {
    const params: Record<string, any> = {};

    if (filters.vehicleTypes.length > 0) {
      params.vehicleTypes = filters.vehicleTypes.join(",");
    }

if (filters.transmission !== "both") {
  params.transmission =
    filters.transmission.charAt(0).toUpperCase() +
    filters.transmission.slice(1).toLowerCase();
}

    if (filters.priceRange.min !== 1000 || filters.priceRange.max !== 27000) {
      params.minPrice = filters.priceRange.min;
      params.maxPrice = filters.priceRange.max;
    }

    if (filters.fuelType.length > 0) {
      params.fuelType = filters.fuelType.join(",");
    }

    if (filters.vehicleCategories.length > 0) {
      params.category = filters.vehicleCategories.join(",");
    }

    if (filters.seats !== 2) {
      params.seats = filters.seats;
    }

    return params;
  };

 const handleRentNow = (carId: string) => {
   // Build state only if we have date params
   const bookingState: Record<string, any> = {};
   if (startDate && returnDate) {
     bookingState.startDate   = startDate;      // "YYYY-MM-DD"
     bookingState.returnDate  = returnDate;
   }
   if (pickupTime) bookingState.pickupTime = pickupTime;   // "HH:mm"
   if (returnTime) bookingState.returnTime = returnTime;

   if (isAuthenticated) {
     navigate(`/pages/booking-checkout/${carId}`, { state: bookingState });
   } else {
     navigate("/authentication/login", {
       state: { from: `/pages/booking-checkout/${carId}`, ...bookingState },
     });
   }
 };
  // Wishlist functionality
  useEffect(() => {
    if (isAuthenticated) {
      const fetchWishlistCars = async () => {
        try {
          const response = await axiosInstance.get("/api/wishlist");
          setWishlistCars(response.data);
          setWishlist(response.data.map((car: any) => car._id));
        } catch (error) {
          console.error("Error fetching wishlist cars:", error);
        }
      };

      fetchWishlistCars();
    } else {
      setWishlistCars([]);
      setWishlist([]);
    }
  }, [isAuthenticated]);

  const handleWishlistClick = async (carId: string) => {
    if (!isAuthenticated) {
      navigate("/authentication/register");
      return;
    }

    try {
      if (wishlist.includes(carId)) {
        await axiosInstance.delete(`/api/wishlist/${carId}`);
        setWishlist((prevWishlist) =>
          prevWishlist.filter((id) => id !== carId)
        );
        toast.error("Removed from the WishList successfully!");
      } else {
        await axiosInstance.post(`/api/wishlist/${carId}`);
        setWishlist((prevWishlist) => [...prevWishlist, carId]);
        toast.success("Added to the WishList successfully!");
      }
    } catch (error) {
      console.error("Error updating wishlist:", error);
    }
  };

  // Filter modal handlers
  const handleOpenFilters = () => {
    setIsFilterModalOpen(true);
  };

  const handleCloseFilters = () => {
    setIsFilterModalOpen(false);
  };

  const handleApplyFilters = (filters: FilterState) => {
    setAppliedFilters(filters);
    setCurrentPage(1);
  };

  const handleClearAllFilters = () => {
    setAppliedFilters({
      vehicleTypes: [],
      transmission: "both",
      priceRange: {
        min: 1000,
        max: 27000,
      },
      fuelType: [],
      vehicleCategories: [],
      seats: 2,
    });
    setCurrentPage(1);
  };

  // Get count of active filters for display
  const getActiveFiltersCount = (): number => {
    let count = 0;
    count += appliedFilters.vehicleTypes.length;
    if (appliedFilters.transmission !== "both") count += 1;
    count += appliedFilters.fuelType.length;
    count += appliedFilters.vehicleCategories.length;
    if (appliedFilters.seats !== 2) count += 1;
    // Add price range if it's not default
    if (
      appliedFilters.priceRange.min !== 1000 ||
      appliedFilters.priceRange.max !== 27000
    ) {
      count += 1;
    }
    return count;
  };

  return (
    <div className="listing-page">
    <Seo
      lang="en"
      title={title}
      description={description}
      canonical={canonical}
      alternates={alternates}
      ogImage="https://cardnd.com/assets/cardnd-og.jpg"
      robots={robots}
    />
    {cars.length > 0 && <JsonLd json={itemListJson} />}
    <JsonLd json={breadcrumbJson} />

      {/* Categories section */}
<section className="section popular-services popular-explore">
  <div className="container">
    <div className="categories-wrapper">
      {/* LEFT: Sort group */}
      <div className="sort-group">
        <span className="sort-label">{translations.home.sort.label}</span>

        <div className="sort-dropdown">
          <button
            ref={sortBtnRef}
            type="button"
            className="category-chip sort-button"
            onClick={() => setOpenSort((s) => !s)}
            aria-haspopup="listbox"
            aria-expanded={openSort}
            aria-label={translations.home.sort.aria}
          >
            {currentSortLabel}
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
              <button
                role="option"
                className={isActive("pricePerDay", "asc") ? "active" : ""}
                onClick={() => selectSort("pricePerDay", "asc")}
              >
                {translations.home.sort.key.price} — {translations.home.sort.dir.asc}
              </button>
              <button
                role="option"
                className={isActive("pricePerDay", "desc") ? "active" : ""}
                onClick={() => selectSort("pricePerDay", "desc")}
              >
                {translations.home.sort.key.price} — {translations.home.sort.dir.desc}
              </button>

              <hr />

              <button
                role="option"
                className={isActive("deposit", "asc") ? "active" : ""}
                onClick={() => selectSort("deposit", "asc")}
              >
                {translations.home.sort.key.deposit} — {translations.home.sort.dir.asc}
              </button>
              <button
                role="option"
                className={isActive("deposit", "desc") ? "active" : ""}
                onClick={() => selectSort("deposit", "desc")}
              >
                {translations.home.sort.key.deposit} — {translations.home.sort.dir.desc}
              </button>

              <hr />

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

      {/* CENTER: Categories (absolutely centered as a group) */}
       <div className="chips-rail">
        {showLeft && (
          <button
            type="button"
            className="scroll-arrow left"
            aria-label="Scroll categories left"
            onClick={() => scrollByAmount("left")}
          >
            ‹
          </button>
        )}

        <div
          className="chips-line horiz-scroll"
          ref={chipsRef}
          role="list"
          aria-label="Browse categories"
        >
          {categories.map((cat) => (
            <Link
              key={cat.id}
              to={`${routes.listingGrid}/${cat.slug}`}
              className="category-chip"
              role="listitem"
            >
              {cat.name}
            </Link>
          ))}
        </div>

        {showRight && (
          <button
            type="button"
            className="scroll-arrow right"
            aria-label="Scroll categories right"
            onClick={() => scrollByAmount("right")}
          >
            ›
          </button>
        )}
      </div>

      {/* RIGHT: Filter button */}
      <div className="filter-group">
        <button
          type="button"
          className="category-chip filter-chip"
          onClick={handleOpenFilters}
        >
          <i className="bx bx-slider-alt" />
          {translations.home.Filters}
          {getActiveFiltersCount() > 0 && (
            <span className="filter-count">
              ({getActiveFiltersCount()})
            </span>
          )}
        </button>
      </div>
    </div>
  </div>
</section>


      {/* Vehicle count section */}
      <section className="vehicle-count-section">
        <div className="container">
          <div className="vehicle-count">
            <span style={{ color: "black", fontSize: "14px" }}>
              <b>{cars.length} {translations.home.MAinContent}</b>
            </span>
          </div>
        </div>
      </section>

      {/* Car Cards Section */}
      <CarCards
        cars={cars}
        wishlist={wishlist}
        onRentNow={handleRentNow}
        onWishlistClick={handleWishlistClick}
      />

      {/* Pagination */}
      {totalPages > 1 && (
        <section className="section">
          <div className="container">
            <div className="blog-pagination">
              <nav>
                <ul className="pagination page-item justify-content-center">
                  <li
                    className={`previtem ${currentPage === 1 ? "disabled" : ""}`}
                  >
                    <Link
                      to={`?page=${Math.max(currentPage - 1, 1)}`}
                      className="page-link"
                      style={{ color: "#C09465" }}
                      onClick={(e) => {
                        e.preventDefault();
                        setCurrentPage((prev) => Math.max(prev - 1, 1));
                      }}
                    >
                      <i className="fas fa-regular fa-arrow-left me-2" /> Prev
                    </Link>
                  </li>
                  &nbsp;
                  {Array.from({ length: totalPages }, (_, index) => {
                    const pageNum = index + 1;
                    const isActive = currentPage === pageNum;
                    const isHovered = hoveredPage === pageNum;

                    return (
                      <li
                        key={pageNum}
                        className={`page-item ${isActive ? "active" : ""}`}
                        style={{ margin: "0 5px" }}
                      >
                        <Link
                          to={`?page=${pageNum}`}
                          className="page-link"
                          style={{
                            color: isActive
                              ? "white"
                              : isHovered
                                ? "white"
                                : "#127384",
                            backgroundColor: isActive
                              ? "#127384"
                              : isHovered
                                ? "#127384"
                                : "white",
                            padding: "8px 12px",
                            borderRadius: "4px",
                            border: isActive
                              ? "2px solid #127384 "
                              : "1px solid #ced4da",
                            display: "inline-block",
                            transition: "background-color 0.3s ease",
                          }}
                          onMouseEnter={() => setHoveredPage(pageNum)}
                          onMouseLeave={() => setHoveredPage(null)}
                          onClick={(e) => {
                            e.preventDefault();
                            setCurrentPage(pageNum);
                          }}
                        >
                          {pageNum}
                        </Link>
                      </li>
                    );
                  })}
                  &nbsp;
                  <li
                    className={`nextlink ${currentPage === totalPages ? "disabled" : ""}`}
                  >
                    <Link
                      to={`?page=${Math.min(currentPage + 1, totalPages)}`}
                      className="page-link"
                      style={{ color: "#C09465" }}
                      onClick={(e) => {
                        e.preventDefault();
                        setCurrentPage((prev) =>
                          Math.min(prev + 1, totalPages)
                        );
                      }}
                    >
                      Next <i className="fas fa-regular fa-arrow-right ms-2" />
                    </Link>
                  </li>
                </ul>
              </nav>
            </div>
          </div>
        </section>
      )}

      {/* Filter Modal */}
      <FilterModal
        isOpen={isFilterModalOpen}
        onClose={handleCloseFilters}
        onApplyFilters={handleApplyFilters}
        onClearAll={handleClearAllFilters}
        categories={categories.map((cat) => ({
          id: cat._id,
          name: cat.name,
        }))}
        cars={cars}
      />

      <ToastContainer />
    </div>
  );
};

export default ListingGrid;
