import React, { useEffect, useRef, useState, useMemo } from "react";
// import ImageWithBasePath from "../../core/data/img/ImageWithBasePath";
import { Link } from "react-router-dom";
import { Calendar } from "primereact/calendar";
import { ToastContainer } from "react-toastify";
import Select from "react-select";
import { timeOptions } from "../../core/data/dest_time/dest_time";
import Slider from "react-slick";
import "slick-carousel/slick/slick.css";
import "slick-carousel/slick/slick-theme.css";
import Aos from "aos";
import { all_routes } from "../router/all_routes";
// import { Dropdown } from "primereact/dropdown";
import "yet-another-react-lightbox/styles.css";
import { useParams } from "react-router-dom";
import BASE_URL from "../../config";
import axiosInstance from "../../core/services/axiosInstance";
// import { useAuth } from "../../core/context/AuthContext";
import { useNavigate } from "react-router-dom";
import { Modal } from "react-bootstrap";
import axios from "axios";
import CancellationPolicyModal from "../common/CancellationPolicyModal";
import { useLocation } from "react-router-dom";
import { parseISO } from "date-fns";
import { ReservationContext } from "../booking/ReservationContext";
import { differenceInCalendarDays } from "date-fns"; // helper
import { useContext } from "react";
import { useLanguage } from "../../core/context/LanguageContext";
import format from "date-fns/format";
import { PrimeReactProvider } from "primereact/api";
import Seo from "../../seo/Seo";
import JsonLd from "../../seo/JsonLd";
import LeftIcon from "../../assets/imgs/icons/left.png";
import RightIcon from "../../assets/imgs/icons/right.png";
import CardndLogoBlack from "../../assets/imgs/logo/Cardnd-Logo-Black.png";
import { toast } from "react-toastify";
import { useAuth } from "../../core/context/AuthContext";
import AuthGate from "./AuthGate";
import isValid from "date-fns/isValid";
import InfoPopup from "../common/InfoPopup";
import AvailableCarsModal from "../common/AvailableCarsModal";
import MapMini from "../../core/maps/MapMini";
import { getZoneGeo } from "../../core/maps/cityZonesGeo";
import isSameDay from "date-fns/isSameDay";
import isAfter from "date-fns/isAfter";
import isBefore from "date-fns/isBefore";
import { trackStd } from "../../analytics/metaPixel";

type LabelMap = Record<string, string>;

interface Agency {
  createdAt: string;
  city?: string;
  zone?: string;
  managerName?: string;
  managerAvatar?: string;
  logo?: string;
  stats?: {
    confirmationRate?: number;
    avgConfirmMinutes?: number;
  };
}

interface Car {
  _id: string;
  brand: string;
  subBrand: string;
  registrationYear?: number;
  city: string;
  pricePerDay: number;
  dayPrice?: number;
  images: string[];
  seats?: number;
  transmission?: string;
  fuelType: string;
  agencyId: string;
  deposit: number;
  agencyMinDays?: number;
  minRentalDays?: number;
  engineCC?: number; // For bikes
  gearType?: string; // For bikes
  name?: string; // For bikes
  pricingTiers?: { days: number; pricePerDay: number }[]; // For bikes
}

interface AgencyRule {
  isDefault?: boolean;
  rules?: Array<{
    value: any;
    clientOn?: string;
    clientOff?: string;
  }>;
}

interface AverageRatings {
  totalReviews: number;
  averageRating: number;
  service: number;
  carCondition: number;
  valueForMoney: number;
  carPerformance: number;
  cleanliness: number;
}

interface Rating {
  _id: string;
  clientId?: {
    clientname?: string;
  };
  createdAt: string;
  averageRating?: number;
  comment?: string;
  service: number;
  carCondition: number;
  valueForMoney: number;
  carPerformance: number;
  cleanliness: number;
}

interface SeasonalInterval {
  _id: string;
  start: string;
  end: string;
  basePricePerDay: number;
  note?: string;
  isActive: boolean;
}

const normalize = (val?: string, map: LabelMap = {}) => {
  if (!val) return "—";
  const k = String(val).trim().toLowerCase();
  return map[k] || val.charAt(0).toUpperCase() + val.slice(1);
};

export const transmissionLabel = (t?: string) =>
  normalize(t, {
    manual: "Manuelle",
    m: "Manuelle",
    manuelle: "Manuelle",
    automatic: "Automatique",
    auto: "Automatique",
    a: "Automatique",
    automatique: "Automatique",
  });

export const fuelLabel = (f?: string) =>
  normalize(f, {
    petrol: "Essence",
    gasoline: "Essence",
    gas: "Essence",
    essence: "Essence",
    diesel: "Diesel",
    hybrid: "Hybride",
    hybride: "Hybride",
    "plug-in hybrid": "Hybride rechargeable",
    phev: "Hybride rechargeable",
    electric: "Électrique",
    ev: "Électrique",
    électrique: "Électrique",
    lpg: "GPL",
    gpl: "GPL",
    cng: "GNV",
    gnv: "GNV",
    hydrogen: "Hydrogène",
    hydrogene: "Hydrogène",
    e85: "Bioéthanol E85",
    "bioethanol e85": "Bioéthanol E85",
  });

// optional
export const seatsLabel = (s?: number | string) => {
  if (s === undefined || s === null || s === "") return "—";
  const n = Number(s);
  return Number.isFinite(n) ? `${n} ${n > 1 ? "places" : "place"}` : `${s}`;
};

// Helper function to extract brand name (handles both string and object formats)
const getBrandName = (brand: any): string => {
  if (typeof brand === "object" && brand?.name) {
    return brand.name;
  }
  return String(brand || "");
};

// Helper function to extract subBrand name (handles both string and object formats)
const getSubBrandName = (subBrand: any): string => {
  if (typeof subBrand === "object" && subBrand?.name) {
    return subBrand.name;
  }
  return String(subBrand || "");
};

/** Platform-wide minimum rental duration for cars (bikes are unaffected). */
const APP_MIN_CAR_DAYS = 3;

const listingDetails = () => {
  const routes = all_routes;
  const { isAuthenticated } = useAuth();
  const [showAuthModal, setShowAuthModal] = useState(false);
  const resumeReserveRef = useRef<null | (() => void)>(null);

  const { id } = useParams(); // This will get the id from the URL
  const [car, setCar] = useState<Car | null>(null);
  const navigate = useNavigate();
  const { translations } = useLanguage();
  const { search } = useLocation();
  const params = new URLSearchParams(search);
  const { setReservationData } = useContext(ReservationContext);
  const [agency, setAgency] = useState<Agency | null>(null);
  const [agencyRules, setAgencyRules] = useState<AgencyRule[]>([]);
  const [showAgencyRulesModal, setShowAgencyRulesModal] = useState(false);
  const [notAvailable, setNotAvailable] = useState(false);
  const [showDealPopup, setShowDealPopup] = useState(false);
  const [dealText, setDealText] = useState<string>("");
  const [availableHref, setAvailableHref] = useState<string>("");
  const [agencyMonthsOnPlatform, setAgencyMonthsOnPlatform] = useState(0);

  const [showFloatingButton, setShowFloatingButton] = useState(true);
  const formRef = useRef<HTMLDivElement>(null);

  const [showTimeDiffAlert, setShowTimeDiffAlert] = useState(false);

  const [showMinDaysWarning, setShowMinDaysWarning] = useState(false);
  const [seasonalIntervals, setSeasonalIntervals] = useState<SeasonalInterval[]>([]);
  console.log('+++ booking page')

  useEffect(() => {
    const handleScroll = () => {
      if (!formRef.current) return;

      const formTop = formRef.current.getBoundingClientRect().top;
      const windowHeight = window.innerHeight;

      if (formTop < windowHeight - 100) {
        setShowFloatingButton(false);
      } else {
        setShowFloatingButton(true);
      }
    };

    window.addEventListener("scroll", handleScroll);
    handleScroll();

    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  //Agency duration on the plateform
  const calculateAgencyMonthsOnPlatform = () => {
    if (!agency?.createdAt) return setAgencyMonthsOnPlatform(0);
    const join = new Date(agency.createdAt);
    const now = new Date();
    const months =
      (now.getFullYear() - join.getFullYear()) * 12 +
      (now.getMonth() - join.getMonth());
    setAgencyMonthsOnPlatform(Math.max(months, 0));
  };

  useEffect(() => {
    if (agency) {
      calculateAgencyMonthsOnPlatform();
      console.log("date of creation " + agency.createdAt);
    }
  }, [agency]);

  const formatAgencyDuration = (months: number) => {
    if (months < 1) {
      return (
        translations.listingDetails?.agencyDuration?.lessThanMonth ||
        "Moins d'un mois sur Cardnd"
      );
    }

    if (months < 12) {
      const monthLabel =
        months === 1
          ? translations.listingDetails?.agencyDuration?.month || "mois"
          : translations.listingDetails?.agencyDuration?.months || "mois";
      return `${months} ${monthLabel} ${translations.listingDetails?.agencyDuration?.onCardnd}`;
    }

    const years = Math.floor(months / 12);
    const yearLabel =
      years === 1
        ? translations.listingDetails?.agencyDuration?.year || "an"
        : translations.listingDetails?.agencyDuration?.years || "ans";
    return `${years} ${yearLabel} ${translations.listingDetails?.agencyDuration?.onCardnd}`;
  };
  /////////////////////////////////////////////////////////////

  useEffect(() => {
    setNotAvailable(false);
    setAvailableHref("");
    setAltOpen(false);
  }, [id]);
  const onAuthSuccess = () => {
    setShowAuthModal(false);
    const fn = resumeReserveRef.current;
    resumeReserveRef.current = null;
    fn?.(); // resume the blocked action
  };
  const onGuestContinue = () => {
    // guest → close & still resume the reserve flow
    setShowAuthModal(false);
    resumeReserveRef.current?.();
    // if you want guest to ONLY close (not proceed), remove the line above
  };
  /* dates ------------------------------------------------------------ */
  const pickupParam =
    params.get("pickup") || // old name
    params.get("startDate"); // ✅ current name in URL

  const returnParam =
    params.get("return") || // old name
    params.get("returnDate"); // ✅ current name in URL

  const initialPickupDate = pickupParam ? parseISO(pickupParam) : null;
  const initialReturnDate = returnParam ? parseISO(returnParam) : null;


  // helper function to calculate default time
  const getDefaultTime = () => {
  const now = new Date();
  const nextHour = new Date(now.getTime() + 60 * 60 * 1000); // +1 hour
  const hours = nextHour.getHours().toString().padStart(2, '0');
  const minutes = nextHour.getMinutes().toString().padStart(2, '0');
  return `${hours}:${minutes}`;
};

  /* times ------------------------------------------------------------ */
  const initialPickupTime = params.get("pickupTime") || getDefaultTime(); 
  const initialReturnTime = params.get("returnTime") || getDefaultTime();

 // already matches URL
  // const TIME_BEHAVIOR: "auto" | "prompt" = "auto";
  // const [showTimePrompt, setShowTimePrompt] = useState(false);
  // const pendingCarIdRef = useRef<string | null>(null);
  const pickupCalRef = useRef<Calendar>(null);
  const dateTimeBoxRef = useRef<HTMLDivElement>(null); // wrapper of the in-page search box

  // const scrollToInPageSearch = (field: "pickupDate" | "returnDate" | "pickupTime" | "returnTime") => {
  //   // Smooth scroll the in-page box into view
  //   dateTimeBoxRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  //   // Focus/open the exact control after a tick
  //   setTimeout(() => {
  //     if (field === "pickupDate") pickupCalRef.current?.show?.();
  //     if (field === "returnDate") returnCalRef.current?.show?.();
  //     if (field === "pickupTime") {
  //       // open react-select by focusing; user can click to open
  //       // (programmatic menu open is tricky; focus is enough)
  //     }
  //     if (field === "returnTime") returnTimeRef.current?.focus?.();
  //   }, 250);
  // };
  //   const fmtDate = (d: Date | null) =>
  //   d && isValid(d) ? format(d, "dd MMM yyyy") : translations.listingDetails.timeConfirm.pickDate;
  const [date1, setDate1] = useState<Date | null>(initialPickupDate);
  const [date2, setDate2] = useState<Date | null>(initialReturnDate);
  const [range, setRange] = useState<Date[] | null>(
    initialPickupDate && initialReturnDate
      ? [initialPickupDate, initialReturnDate]
      : null
  );

  const [pickupTime, setPickupTime] = useState(initialPickupTime);
  const [returnTime, setReturnTime] = useState(initialReturnTime);

  const [showTimeConfirm, setShowTimeConfirm] = useState(false);
  const [autoFilledTimes, setAutoFilledTimes] = useState(false);
  const [pendingCarId, setPendingCarId] = useState<string | null>(null);
  const hasBothDates = useMemo(
    () => isValid(date1 as any) && isValid(date2 as any),
    [date1, date2]
  );
  const [altOpen, setAltOpen] = useState(false);
  const [altParams, setAltParams] = useState<{
    city: string;
    startDate: string;
    returnDate: string;
    pickupTime: string;
    returnTime: string;
  } | null>(null);
  // ---------- price helpers ----------
  const fmtMAD = (n: number) =>
    Number(n).toLocaleString(undefined, { maximumFractionDigits: 0 });

  /** nights (not hours) between the 2 dates, min 0 */
  const rentalNights = useMemo(() => {
    if (!date1 || !date2 || !isValid(date1) || !isValid(date2)) return 0;
    const n = differenceInCalendarDays(date2, date1);
    return n > 0 ? n : 0;
  }, [date1, date2]);

  // Minimum nights requirement: car override → agency default → app floor (3 for cars, 1 for bikes).
  // The app floor is a hard minimum — even if car/agency sets a lower value it gets clamped up.
  const minRequiredNights = useMemo(() => {
    const isBike = Boolean((car as any)?.engineCC);
    const appFloor = isBike ? 1 : APP_MIN_CAR_DAYS;
    const carMin = Number((car as any)?.minRentalDays);
    const agencyMin = Number((car as any)?.agencyMinDays);
    const configured =
      Number.isFinite(carMin) && carMin > 0 ? carMin :
      Number.isFinite(agencyMin) && agencyMin > 0 ? agencyMin : 0;
    return Math.max(configured, appFloor);
  }, [car]);

  /** Normalize any backend shape to a single object */

useEffect(() => {
  if (rentalNights > 0 && rentalNights < minRequiredNights) {
    setShowMinDaysWarning(true);
  } else {
    setShowMinDaysWarning(false);
  }
}, [rentalNights, minRequiredNights]);


  /** Pick applied tier (≥28 overrides ≥7) */
  type LongStayTier = "weekly" | "monthly" | null;
  type LongStay = { pct: number; fromDays: 0 | 7 | 28; tier: LongStayTier };

  const longStay = useMemo<LongStay>(() => {
    const cfg = getLongStayConfig(agency);
    if (!cfg.enabled || rentalNights <= 0)
      return { pct: 0, fromDays: 0, tier: null };

    if (rentalNights >= 28 && cfg.month > 0)
      return { pct: cfg.month, fromDays: 28, tier: "monthly" };
    if (rentalNights >= 7 && cfg.week > 0)
      return { pct: cfg.week, fromDays: 7, tier: "weekly" };
    return { pct: 0, fromDays: 0, tier: null };
  }, [agency, rentalNights]);

  // base / applied per-day + totals
  const basePerDay = Math.ceil(car?.pricePerDay || 0);
  const appliedPerDay = longStay.pct
    ? Math.floor(basePerDay * (1 - longStay.pct / 100))
    : basePerDay;
  const totalBase = rentalNights > 0 ? basePerDay * rentalNights : basePerDay;
  const totalAfter =
    rentalNights > 0 ? Math.ceil(basePerDay * rentalNights * (1 - longStay.pct / 100)) : basePerDay;

  /** Day-by-day total using seasonal intervals (null if no seasonal pricing) */
  const seasonalTotal = useMemo<number | null>(() => {
    if (!date1 || !date2 || rentalNights <= 0 || seasonalIntervals.length === 0)
      return null;
    let total = 0;
    const cur = new Date(date1);
    while (cur < date2) {
      const hit = seasonalIntervals.find((iv) => {
        const s = new Date(iv.start);
        const e = new Date(iv.end);
        return cur >= s && cur < e;
      });
      total += hit ? hit.basePricePerDay : basePerDay;
      cur.setDate(cur.getDate() + 1);
    }
    return total;
  }, [date1, date2, seasonalIntervals, basePerDay, rentalNights]);

  // ── Bike tiered pricing ──
  const isBike = Boolean(car?.engineCC);
  const pricingTiers = car?.pricingTiers;

  // Best matching tier: highest tier.days that is still <= rentalNights
  const bikeTier = useMemo(() => {
    if (!isBike || !pricingTiers?.length || rentalNights <= 0) return null;
    const applicable = pricingTiers.filter(t => t.days <= rentalNights);
    if (!applicable.length) return null;
    return applicable.reduce((best, t) => t.days > best.days ? t : best);
  }, [isBike, pricingTiers, rentalNights]);

  const bikeTierTotal = bikeTier ? bikeTier.pricePerDay * rentalNights : null;
  // 1-day base price for bikes (tier with days=1, or pricePerDay)
  const bikeBasePerDay = pricingTiers?.find(t => t.days === 1)?.pricePerDay ?? basePerDay;

  function getLongStayConfig(a?: any) {
    if (!a) return { enabled: false, week: 0, month: 0 };
    const root = a.longStayDiscounts ?? a.longStayDiscount ?? {};
    return {
      enabled: Boolean(root.enabled),
      week: Number(root.weeklyPct || 0),
      month: Number(root.monthlyPct || 0),
    };
  }



  const [showPolicy, setShowPolicy] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [modalMessage, setModalMessage] = useState("");

  useEffect(() => {
    if (!agency) return;

    const hasSearchParams = Boolean(pickupParam || returnParam);
    const { enabled, week, month } = getLongStayConfig(agency);
    const hasDeal = enabled && (week > 0 || month > 0);

    const seenKey = `cardnd:lsHint:${id}`;
    if (!hasSearchParams && hasDeal && !sessionStorage.getItem(seenKey)) {
      // build localized body
      const t = translations.listingDetails.promo.longStay;
      const body =
        month > 0
          ? t.desc_week_month
              .replace("{{weekPct}}", String(week))
              .replace("{{monthPct}}", String(month))
          : t.desc_week_only.replace("{{weekPct}}", String(week));

      setDealText(body);
      setShowDealPopup(true);
      sessionStorage.setItem(seenKey, "1");
    }
  }, [agency, id, pickupParam, returnParam, translations]);

  // fetch agency rules
  const fetchAgencyRules = async (agencyId: any) => {
    try {
      const response = await axios.get(
        `${BASE_URL}/api/agency-rules/public/${agencyId}`
      );
      console.log("Agency rules response:", response.data);
      setAgencyRules(response.data);
    } catch (error) {
      console.warn("Failed to fetch agency rules:", error);
      setAgencyRules([]);
    }
  };

  const agencyRuleStatements: string[] = useMemo(() => {
    const pick = Array.isArray(agencyRules)
      ? agencyRules.find((x: any) => x.isDefault) || agencyRules[0]
      : null;
    const items = Array.isArray(pick?.rules) ? pick.rules : [];

    const isBoolLike = (v: any) =>
      v === true || v === false || v === "true" || v === "false";
    const toBool = (v: any) => v === true || v === "true";

    const fmtMoney = (n: any) => {
      const num = Number(n);
      if (!Number.isFinite(num)) return "";
      try {
        return new Intl.NumberFormat("fr-MA", {
          style: "currency",
          currency: "MAD",
          maximumFractionDigits: 2,
          minimumFractionDigits: 2,
        }).format(num);
      } catch {
        return `${num.toFixed(2)} MAD`;
      }
    };

    return (items as any[])
      .map((r) => {
        const val = r?.value;

        // 1) Boolean -> pick on/off message
        if (isBoolLike(val)) {
          const on = toBool(val);
          const text = on ? r?.clientOn || "" : r?.clientOff || "";
          return text?.trim() ? text.trim() : null;
        }

        // 2) Object (e.g., km rule) -> ALWAYS show the km rule, then add custom message if exists
        if (val && typeof val === "object") {
          const results = [];

          // First, add the km rule if it exists
          const t = Number(val.thresholdPerDay);
          const p = Number(val.pricePerKm);
          if (Number.isFinite(t) && Number.isFinite(p)) {
            results.push(`Au-delà de ${t} km/jour : ${fmtMoney(p)}/km.`);
          }

          //custom message if it exists
          const custom = (r?.clientOn || "").trim();
          if (custom) {
            results.push(custom);
          }

          return results.length > 0 ? results : null;
        }

        // 3) Free-text rule
        if (typeof val === "string" && val.trim()) return val.trim();

        return null;
      })
      .flat() // Flatten the array since km rules now return arrays
      .filter(Boolean) as string[];
  }, [agencyRules]);

  console.log("one rule sample", agencyRules?.[0]?.rules?.[0]);

  // const { isAuthenticated } = useAuth();

  const returnTimeRef = useRef<any>(null);
  useEffect(() => {
    if (pickupTime) {
      setTimeout(() => returnTimeRef.current?.focus?.(), 0);
    }
  }, [pickupTime]);

  // const handleRentNow = async (carId: string) => {
  //   // If times missing, handle according to setting
  //   const needsTimes = !pickupTime || !returnTime;

  //   if (needsTimes) {
  //     if (TIME_BEHAVIOR === "auto") {
  //       // silently normalize to 12:00 and continue
  //       if (!pickupTime) setPickupTime("12:00");
  //       if (!returnTime) setReturnTime("12:00");
  //     } else {
  //       // prompt user once, then continue
  //       pendingCarIdRef.current = carId;
  //       setShowTimePrompt(true);
  //       return;
  //     }
  //   }

  //   if (!isAuthenticated) {
  //     resumeReserveRef.current = () => proceedReserve(carId);
  //     setShowAuthModal(true);
  //     return;
  //   }
  //   proceedReserve(carId);
  // };

  const handleRentNow = (carId: string) => {
    const defaultTime = getDefaultTime();
    const missingPickup = !pickupTime;
    const missingReturn = !returnTime;
    if (missingPickup) setPickupTime(defaultTime);
    if (missingReturn) setReturnTime(defaultTime);
    setAutoFilledTimes(missingPickup || missingReturn);

    const pickupHour = parseInt((pickupTime || defaultTime).split(":")[0]);
    const pickupMin = parseInt((pickupTime || defaultTime).split(":")[1]);
    const returnHour = parseInt((returnTime || defaultTime).split(":")[0]);
    const returnMin = parseInt((returnTime || defaultTime).split(":")[1]);

    const pickupMinutes = pickupHour * 60 + pickupMin;
    const returnMinutes = returnHour * 60 + returnMin;
    const timeDiff = returnMinutes - pickupMinutes;

    setShowTimeDiffAlert(timeDiff > 60);

    setPendingCarId(carId);
    setShowTimeConfirm(true); // always show confirm modal now
  };

  const proceedReserve = async (carId: any) => {
    /* ---- 1. Basic date validation ---- */
    if (!date1 || !date2) {
      setModalMessage("Please select both pickup and return dates.");
      setShowModal(true);
      return;
    }
    if (date1 > date2) {
      setModalMessage("Return date must be after pickup date.");
      setShowModal(true);
      return;
    }

    const minDays = minRequiredNights;
if (rentalNights < minDays) {
  setModalMessage(
    translations.listingDetails?.minDaysWarning?.modalMessage
      ?.replace("{{minDays}}", String(minDays))
      ?.replace("{{selectedDays}}", String(rentalNights)) ||
    `Une location minimale de ${minDays} jour${minDays > 1 ? "s" : ""} est requise. Veuillez prolonger votre période de location.`
  );
  setShowModal(true);
  return;
}

    /* ---- 2. Build API params ---- */
    // const startDate = date1.toISOString().slice(0, 10); // YYYY-MM-DD
    // const returnDate = date2.toISOString().slice(0, 10);

    const startDate = format(date1, "yyyy-MM-dd");
    const returnDate = format(date2, "yyyy-MM-dd");
    // Use the selected times from the state instead of hardcoded values
    const selectedPickupTime = pickupTime || getDefaultTime(); // Use selected time or default
    const selectedReturnTime = returnTime || getDefaultTime(); // Use selected time or default

    try {
      // Detect if this is a bike or car
      const isBike = car?.engineCC !== undefined;
      const endpoint = isBike
        ? `${BASE_URL}/api/client/bikes/${carId}/check-availability`
        : `${BASE_URL}/api/client/cars/${carId}/check-availability`;

      const { data } = await axios.get(
        endpoint,
        {
          params: {
            startDate,
            returnDate,
            pickupTime: selectedPickupTime,
            returnTime: selectedReturnTime,
          },
        }
      );

      if (data.available) {
        if (!car) {
          console.error("Vehicle data not loaded");
          return;
        }

        /* ---------- 3-a. pre-fill ReservationContext ---------- */
        const rentalDays = differenceInCalendarDays(date2, date1);
        const basePerDay = Math.ceil(car?.pricePerDay || 0);
        const discPct = longStay.pct || 0; // reuse computed longStay

        const pickupHour = parseInt(selectedPickupTime.split(":")[0]);
        const pickupMin = parseInt(selectedPickupTime.split(":")[1]);
        const returnHour = parseInt(selectedReturnTime.split(":")[0]);
        const returnMin = parseInt(selectedReturnTime.split(":")[1]);
        const pickupMinutes = pickupHour * 60 + pickupMin;
        const returnMinutes = returnHour * 60 + returnMin;
        const timeDiff = returnMinutes - pickupMinutes;
        const extraDayForTime = timeDiff > 60 ? 1 : 0;

        // Compute day-by-day total respecting seasonal pricing
        const computeDayByDayTotal = () => {
          if (seasonalIntervals.length === 0) return basePerDay * (rentalDays + extraDayForTime);
          let total = 0;
          const cur = new Date(date1);
          while (cur < date2) {
            const hit = seasonalIntervals.find((iv) => {
              const s = new Date(iv.start);
              const e = new Date(iv.end);
              return cur >= s && cur < e;
            });
            total += hit ? hit.basePricePerDay : basePerDay;
            cur.setDate(cur.getDate() + 1);
          }
          // Add extra day for time difference if applicable.
          // That extra day is date2 itself — check its seasonal rate.
          if (extraDayForTime > 0) {
            const extraHit = seasonalIntervals.find((iv) => {
              const s = new Date(iv.start);
              const e = new Date(iv.end);
              return date2 >= s && date2 < e;
            });
            total += extraHit ? extraHit.basePricePerDay : basePerDay;
          }
          return total;
        };
        // For bikes: use tiered per-day price if a matching tier exists
        const rawTotal = (isBike && bikeTier)
          ? bikeTier.pricePerDay * (rentalDays + extraDayForTime)
          : computeDayByDayTotal();
        const totalPrice = (!isBike && discPct) ? Math.ceil(rawTotal * (1 - discPct / 100)) : rawTotal;
        setReservationData({
          /* minimum fields BookingDetail needs */
          car,
          ...(isBike ? { bike: car, vehicleType: 'bike' } : {}),
          rentalType: "pickup",
          sameReturnLocation: true,
          startDate: date1,
          returnDate: date2,
          pickupTime: selectedPickupTime,
          returnTime: selectedReturnTime,
          totalPrice,
          discountMeta: (!isBike && discPct)
            ? {
                pct: discPct,
                fromDays: longStay.fromDays,
                basePricePerDay: basePerDay,
              }
            : undefined,
        });

        /* ---------- 3-b. go straight to BookingDetail ---------- */
        navigate(`/pages/booking-detail/${carId}`);
      } else {
        if (!car) return;
        const q = new URLSearchParams({
          city: car.city,
          startDate,
          returnDate,
          pickupTime: selectedPickupTime,
          returnTime: selectedReturnTime,
        });
        setAvailableHref(`/listings/listing-grid?${q.toString()}`);
        setNotAvailable(true);
        setAltParams({
          city: car.city,
          startDate,
          returnDate,
          pickupTime: selectedPickupTime,
          returnTime: selectedReturnTime,
        });
        setAltOpen(true);
      }
    } catch (error) {
      console.error("Error checking vehicle availability:", error);
      setModalMessage(
        "An error occurred while checking availability. Please try again later."
      );
      setShowModal(true);
    }
  };

  // ratting logic
  type RatingKey =
    | "service"
    | "carCondition"
    | "valueForMoney"
    | "carPerformance"
    | "cleanliness";

  type RatingsState = Record<RatingKey, number>;
  const [ratings, setRatings] = useState<RatingsState>({
    service: 0,
    carCondition: 0,
    valueForMoney: 0,
    carPerformance: 0,
    cleanliness: 0,
  });
  const handleRatingChange = (key: RatingKey, value: number) => {
    setRatings((prev) => ({ ...prev, [key]: value }));
  };
  const [comment, setComment] = useState("");
  const [ratingsData, setRatingsData] = useState<Rating[]>([]);
  const [averageRatings, setAverageRatings] = useState<AverageRatings | null>(
    null
  );

  useEffect(() => {
    fetchRatings();
    fetchAverageRatings();
  }, [id]);

  const handleSubmit = async (e: any) => {
    e.preventDefault();

    // Validate that all ratings are provided
    const allRatingsProvided = Object.values(ratings).every(
      (value) => value > 0
    );
    console.log("rating data : ", ratings);
    if (!allRatingsProvided) {
      alert("Please provide ratings for all factors.");
      return;
    }

    try {
      // No need to retrieve the token manually or include headers
      const response = await axiosInstance.post(`/api/cars/${id}/ratings`, {
        ...ratings,
        comment,
      });

      if (response.status === 201) {
        toast.success("Rating submitted successfully!");
        // Optionally reset the form or fetch updated ratings
        setRatings({
          service: 0,
          carCondition: 0,
          valueForMoney: 0,
          carPerformance: 0,
          cleanliness: 0,
        });
        setComment("");
        fetchRatings();
        fetchAverageRatings();
      } else {
        // Handle unexpected status codes
        alert(`Unexpected response status: ${response.status}`);
      }
    } catch (err) {
      if (axios.isAxiosError(err)) {
        if (err.response) {
          console.error("Failed to submit rating:", err.response.data);
          alert(
            `Failed to submit rating: ${err.response.data.message || err.response.statusText}`
          );
        } else if (err.request) {
          console.error("No response received:", err.request);
          alert("Failed to submit rating: No response from server.");
        } else {
          console.error("Error setting up request:", err.message);
          alert(`Failed to submit rating: ${err.message}`);
        }
      } else {
        console.error("Unexpected error:", err);
        alert("An unexpected error occurred.");
      }
    }
  };

  // Define fetchRatings function
  const fetchRatings = async () => {
    try {
      const response = await axiosInstance.get(`/api/cars/${id}/ratings`);
      setRatingsData(response.data);
    } catch (error) {
      console.error("Failed to fetch ratings:", error);
    }
  };

  // Define fetchAverageRatings function
  const fetchAverageRatings = async () => {
    try {
      const response = await axiosInstance.get(
        `/api/cars/${id}/average-ratings`
      );
      setAverageRatings(response.data);
    } catch (error) {
      console.error("Error fetching average ratings:", error);
    }
  };

  // useEffect to fetch ratings when component mounts or id changes
  useEffect(() => {
    fetchRatings();
    fetchAverageRatings();
  }, [id]);

  // reviews pagination
  const [currentPage, setCurrentPage] = useState(1);
  const reviewsPerPage = 5;

  const totalReviews = ratingsData.length;
  const totalPages = Math.ceil(totalReviews / reviewsPerPage);
  console.log(totalPages, setCurrentPage);
  const indexOfLastReview = currentPage * reviewsPerPage;
  const indexOfFirstReview = indexOfLastReview - reviewsPerPage;
  const currentReviews = ratingsData.slice(
    indexOfFirstReview,
    indexOfLastReview
  );

  const bigImgSliderRef = useRef<Slider>(null);
  const thumbnailSliderRef = useRef<Slider>(null);
useEffect(() => {
  const fetchVehicleDetails = async () => {
    try {
      // Try to fetch as a car first
      try {
        const response = await axios.get(`${BASE_URL}/api/client/cars/${id}`);
        const carData = response.data;

        if (carData.agencyId) {
          try {
            const agencyResponse = await axios.get(
              `${BASE_URL}/api/client/agencies/${carData.agencyId}`
            );
            setAgency(agencyResponse.data);

            if (agencyResponse.data.minDays) {
              carData.agencyMinDays = agencyResponse.data.minDays;
            }

            // Fetch agency rules after getting agency details
            await fetchAgencyRules(carData.agencyId);
          } catch (agencyError) {
            console.warn("Failed to fetch agency details:", agencyError);
          }
        }

        setCar(carData);

        // Fetch seasonal pricing in parallel
        try {
          const spRes = await axios.get(`${BASE_URL}/api/seasonal-pricing`, {
            params: {
              agencyId: carData.agencyId,
              brand: getBrandName(carData.brand),
              subBrand: getSubBrandName(carData.subBrand),
              vehicleType: "car",
            },
          });
          const commissionPct: number = spRes.data?.commissionPct ?? 0;
          const intervals: SeasonalInterval[] = (spRes.data?.data?.intervals ?? []).map(
            (iv: SeasonalInterval) => ({
              ...iv,
              basePricePerDay: Math.ceil(iv.basePricePerDay * (1 + commissionPct / 100)),
            })
          );
          setSeasonalIntervals(intervals.filter((i) => i.isActive));
        } catch {
          // ignore – fall back to default price
        }

        return;
      } catch (carError) {
        // If car fetch fails, try to fetch as a bike
        console.log("Car not found, trying to fetch as bike...");
        try {
          const response = await axios.get(`${BASE_URL}/api/client/bikes/${id}`);
          const bikeData = response.data;

          if (bikeData.agencyId) {
            try {
              const agencyResponse = await axios.get(
                `${BASE_URL}/api/client/agencies/${bikeData.agencyId}`
              );
              setAgency(agencyResponse.data);

              if (agencyResponse.data.minDays) {
                bikeData.agencyMinDays = agencyResponse.data.minDays;
              }

              // Fetch agency rules after getting agency details
              await fetchAgencyRules(bikeData.agencyId);
            } catch (agencyError) {
              console.warn("Failed to fetch agency details:", agencyError);
            }
          }

          setCar(bikeData);

          // Fetch seasonal pricing for bike in parallel
          try {
            const spRes = await axios.get(`${BASE_URL}/api/seasonal-pricing`, {
              params: {
                agencyId: bikeData.agencyId,
                brand: getBrandName(bikeData.brand),
                subBrand: getSubBrandName(bikeData.subBrand),
                vehicleType: "bike",
              },
            });
            const commissionPct: number = spRes.data?.commissionPct ?? 0;
            const intervals: SeasonalInterval[] = (spRes.data?.data?.intervals ?? []).map(
              (iv: SeasonalInterval) => ({
                ...iv,
                basePricePerDay: Math.ceil(iv.basePricePerDay * (1 + commissionPct / 100)),
              })
            );
            setSeasonalIntervals(intervals.filter((i) => i.isActive));
          } catch {
            // ignore
          }

        } catch (bikeError) {
          console.error("Failed to fetch both car and bike details:", {
            carError,
            bikeError,
          });
        }
      }
    } catch (error) {
      console.error("Error fetching vehicle details:", error);
    }
  };
  fetchVehicleDetails();
}, [id]);

  useEffect(() => {
    if (bigImgSliderRef.current && thumbnailSliderRef.current) {
      bigImgSliderRef.current.slickGoTo(0);
      thumbnailSliderRef.current.slickGoTo(0);
    }
  }, []);
  useEffect(() => {
    Aos.init({ duration: 1200, once: true });
  }, []);

  const slider1 = useRef(null);
  const slider2 = useRef(null);

  // const [nav1, setNav1] = useState(null);
  const [nav2, setNav2] = useState(null);

  useEffect(() => {
    // setNav1(slider1.current);
    setNav2(slider2.current);
  }, []);

  const settings1 = {
    dots: false,
    arrows: true,
    infinite: true,
    speed: 500,
    slidesToShow: 1,
    slidesToScroll: 1,
    autoplay: true, // Enable autoplay
    autoplaySpeed: 3000, // Time between slides in milliseconds (e.g., 3000ms = 3 seconds)
    pauseOnHover: true, // Optional: Pause autoplay on hover
  };

  useEffect(() => {
    console.log("car data ", car);
  }, [car]);
  useEffect(() => {
    if (!car) return;
    trackStd("ViewContent", {
      content_ids: [car._id],
      content_type: "product",
      content_name:
        (car as any).name || `${getBrandName(car.brand)} ${getSubBrandName(car.subBrand)}`.trim(),
      value: Number(car.pricePerDay || 0),
      currency: "MAD",
    });
  }, [car]);

  // **Add this conditional check**
  if (!car || !agency) {
    return <div>Loading...</div>;
  }

  // Get images: use car's own images, or fallback to subbrand images for bikes
  const getImagesArray = (): string[] => {
    // First try to use the car/bike's own images
    if (Array.isArray(car.images) && car.images.length > 0) {
      return car.images.filter(Boolean);
    }
    // For bikes, fallback to subbrand images
    if (typeof car.subBrand === 'object' && Array.isArray(car.subBrand?.images) && car.subBrand.images.length > 0) {
      return car.subBrand.images.filter(Boolean);
    }
    return [];
  };

  const images = getImagesArray();
  const hasMany = images.length > 1;
  const sliderSettings = {
    ...settings1,
    infinite: hasMany,
    autoplay: hasMany,
    arrows: hasMany,
    dots: hasMany,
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
  const tpl = (s: string, vars: Record<string, string>) =>
    (s || "")
      .replace("{{city}}", vars.city ?? "")
      .replace("{{zone}}", vars.zone ?? "");
  const lc = translations?.listingDetails?.locationCard ?? {};
  const displayCity = (agency?.city || car?.city || "").toLowerCase();
  const displayZone = (agency?.zone || "").toLowerCase();
  const titleText = tpl(lc.title || "{{city}} — {{zone}}", {
    city: displayCity,
    zone: displayZone,
  });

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

    const inSeasonal = seasonalIntervals.some((iv) => {
      const s = new Date(iv.start);
      const e = new Date(iv.end);
      return current >= s && current < e;
    });

    let cls = "airbnb-day";
    if (isStart) cls += " start";
    if (isEnd) cls += " end";
    if (inRange) cls += " in-range";

    return (
      <span
        className={cls}
        style={inSeasonal ? { boxShadow: "inset 0 -2px 0 #F59E0B" } : undefined}
      >
        {dateObj.day}
      </span>
    );
  };

  return (
    <div className="main-wrapper">
      <Seo
        lang="en"
        title={`${getBrandName(car.brand)} ${getSubBrandName(car.subBrand)} ${car.registrationYear} in ${car.city} | Cardnd`}
        description={`Rent a ${getBrandName(car.brand)} ${getSubBrandName(car.subBrand)} in ${car.city}. Verified agencies. Pay online or cash.`}
        canonical={`https://cardnd.com/listings/listing-details/${car._id}`}
      />

      <JsonLd
        json={{
          "@context": "https://schema.org",
          "@type": "Product",
          name: `${getBrandName(car.brand)} ${getSubBrandName(car.subBrand)} ${car.registrationYear} - ${car.city}`,
          category: "Car rental",
          brand: getBrandName(car.brand),
          model: getSubBrandName(car.subBrand),
          image: images.slice(0, 4),
          url: `https://cardnd.com/listings/listing-details/${car._id}`,
          offers: {
            "@type": "Offer",
            priceCurrency: "MAD",
            price: String(car.pricePerDay ?? car.dayPrice ?? ""),
            availability: "https://schema.org/InStock",
          },
        }}
      />
      <ToastContainer />
      <InfoPopup
        show={showDealPopup}
        onClose={() => setShowDealPopup(false)}
        title={translations.listingDetails.promo.longStay.title}
        description={<span>{dealText}</span>}
        imageSrc="assets/img/logo/Cardnd-Logo-Black.png"
        ctaLabel={translations.listingDetails.promo.longStay.cta}
      />

      <section className="section product-details">
        <CancellationPolicyModal
          show={showPolicy}
          onHide={() => setShowPolicy(false)}
        />
        <div className="container">
          <div className="row">
            <div
              className="col-lg-8"
              style={{
                boxShadow: "0 0 6px rgba(0,0,0,0.2)",
                borderRadius: 15,
              }}
            >
              <div
                className="detail-product"
                style={{
                  borderRadius: 15,
                }}
              >
                <div className="slider detail-bigimg">
                  {images.length === 0 ? (
                    <div>{translations.listingDetails.NoImages}</div>
                  ) : hasMany ? (
                    <Slider
                      {...sliderSettings}
                      ref={slider1}
                      asNavFor={nav2 || undefined}
                    >
                      {images.map((image, index) => (
                        <div key={index} className="product-img">
                          <img
                            src={`${BASE_URL}/api${image}`}
                            alt={`Car Image ${index + 1}`}
                            className="img-fluid"
                            style={{
                              width: "100%",
                              height: 420,
                              objectFit: "cover",
                              borderRadius: 12,
                            }}
                          />
                        </div>
                      ))}
                    </Slider>
                  ) : (
                    <div className="product-img">
                      <img
                        src={`${BASE_URL}/api${images[0]}`}
                        alt="Car Image"
                        className="img-fluid"
                      />
                    </div>
                  )}
                </div>
              </div>
              <h2
                className="car-title"
                style={{
                  textAlign: "center",
                  fontWeight: 500,
                  fontSize: 22,
                  margin: "12px 0 6px",
                  color: "#0D3512",
                }}
              >
                {getBrandName(car.brand)} {getSubBrandName(car.subBrand)} {car.registrationYear}{" "}
                <span style={{ fontWeight: 500, color: "#334155" }}>
                  {translations.listingDetails.title.in} {car.city}
                </span>
              </h2>
              <div
                className="car-features car-features--left"
                style={{
                  display: "flex",
                  justifyContent: "flex-start",
                  marginTop: 10,
                  marginLeft: 20,
                }}
              >
                {car && (
                  <>
                    {/* Check if this is a bike or car */}
                    {car.engineCC !== undefined ? (
                      <>
                        {/* Bike Features */}
                        <div className="feature-item">
                          <i className="fas fa-gas-pump"></i>
                          <span>{fuelLabel(car.fuelType)}</span>
                        </div>

                        <div className="feature-item">
                          <i className="fas fa-gauge"></i>
                          <span>{car.engineCC}cc</span>
                        </div>

                        {car.gearType && (
                          <div className="feature-item">
                            <i className="fas fa-gears"></i>
                            <span>{car.gearType === "automatic" ? "Automatique" : "Manuelle"}</span>
                          </div>
                        )}
                      </>
                    ) : (
                      <>
                        {/* Car Features */}
                        <div className="feature-item">
                          <i className="bx bx-user"></i>
                          <span>
                            {car.seats} {Number(car.seats) === 1 ? "seat" : "seats"}
                          </span>
                        </div>

                        <div className="feature-item">
                          <img
                            src="/assets/img/icons/car-parts-01.svg"
                            alt="Transmission"
                          />
                          <span>{transmissionLabel(car.transmission)}</span>
                        </div>

                        <div className="feature-item">
                          <img
                            src="/assets/img/icons/car-parts-03.svg"
                            alt="Fuel"
                          />
                          <span>{fuelLabel(car.fuelType)}</span>
                        </div>
                      </>
                    )}
                  </>
                )}
              </div>
              {notAvailable && (
                <div
                  className="not-available-banner"
                  style={{
                    background: "#FFF7E6",
                    border: "1px solid #F4E0B2",
                    borderRadius: 12,
                    padding: 14,
                    margin: "10px 16px 0",
                  }}
                  role="status"
                  aria-live="polite"
                >
                  <div
                    style={{
                      fontWeight: 800,
                      fontSize: 16,
                      color: "#0f172a",
                      marginBottom: 10,
                    }}
                  >
                    {translations.listingDetails.unavailable.title}
                  </div>

                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 12,
                      flexWrap: "wrap",
                    }}
                  >
                    <a
                      href={availableHref}
                      className="btn btn-success"
                      style={{
                        borderRadius: 12,
                        padding: "10px 14px",
                        fontWeight: 700,
                      }}
                    >
                      {translations.listingDetails.unavailable.cta}
                    </a>
                    {/* optional helper text; safe to remove if you don’t want extra copy */}
                    <span style={{ color: "#334155", fontSize: 14 }}>
                      {translations.listingDetails.unavailable.helper}
                    </span>
                  </div>
                </div>
              )}

              {car && (
                <div className="review-sec agency-manager-section">
                  <h4 className="">
                    {translations.listingDetails?.AgencyId}-
                    {car.agencyId.slice(0, 10)}
                  </h4>
                </div>
              )}
              {/* Early Partner badge (same shell as Managed by) */}
              <div className="review-sec agency-manager-section">
                <div
                  className="agency-manager-card early-partner-card"
                  style={{ minHeight: 68 }} // keeps height consistent with manager card rows
                >
                  <div
                    className="ep-inner"
                    style={{
                      display: "flex",
                      alignItems: "center",
                      flexWrap: "wrap",
                      columnGap: 12,
                      rowGap: 6,
                      width: "100%",
                    }}
                  >
                    {/* left laurel */}
                    <img
                      src={LeftIcon}
                      alt=""
                      width={45}
                      height={45}
                      style={{ flexShrink: 0, objectFit: "contain" }}
                      aria-hidden
                    />

                    {/* stacked title + right laurel */}
                    <div
                      style={{ display: "flex", alignItems: "center", gap: 8 }}
                    >
                      <div
                        style={{
                          display: "flex",
                          flexDirection: "column",
                          textAlign: "center",
                          fontWeight: 700,
                          fontSize: 20,
                          lineHeight: 1.1,
                          color: "#0D3512",
                          marginTop: 1,
                        }}
                      >
                        <span>
                          {
                            translations.listingDetails.badges.earlyPartner
                              .first
                          }
                        </span>
                        <span>
                          {
                            translations.listingDetails.badges.earlyPartner
                              .second
                          }
                        </span>
                      </div>

                      <img
                        src={RightIcon}
                        alt=""
                        width={45}
                        height={45}
                        style={{ objectFit: "contain" }}
                        aria-hidden
                      />
                    </div>

                    {/* description */}
                    <div
                      style={{
                        fontSize: 18,
                        color: "#2B2F36",
                        lineHeight: 1.35,
                        flex: 1,
                        minWidth: 220,
                      }}
                    >
                      {
                        translations.listingDetails.badges.earlyPartner
                          .description
                      }
                    </div>
                  </div>
                </div>
              </div>

              <>
                {/* Agency Manager Section */}
                {agency && (
                  <div className="review-sec agency-manager-section">
                    <div className="agency-manager-card">
                      <div className="manager-info">
                        <div className="manager-avatar">
                          {agency.logo ? (
                            <img
                              src={`${BASE_URL}/api/uploads/agencies/${agency.logo}`}
                              alt={agency.managerName}
                              className="manager-avatar-img"
                            />
                          ) : (
                            <div className="manager-avatar-placeholder">
                              <i className="bx bx-user"></i>
                            </div>
                          )}
                        </div>
                        <div className="manager-details">
                          <h4 className="manager-title">
                            {translations.listingDetails?.ManagedBy ||
                              "Managed by"}{" "}
                            {agency.managerName}
                          </h4>
                          <p className="time-on-platform">
                            {formatAgencyDuration(agencyMonthsOnPlatform)}
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
                {/* Policies */}
                <div className="review-sec">
                  <div className="review-header">
                    <h4>
                      {
                        translations.listingDetails.Policies.Cancellation
                          .Policies
                      }
                    </h4>
                  </div>
                  <div className="policy-list">
                    {/* --- Activité de l’agence --- */}
                    {/* --- Activité de l’agence + Sécurité (dans le même item) --- */}
                    <div className="policy-item policy-item-expandable">
                      <div className="policy-content">
                        <div
                          className="policy-info"
                          style={{ display: "flex", flexDirection: "column" }}
                        >
                          <h5 style={{ fontSize: 14, fontWeight: 600, color: "#1a1a1a", margin: "0 0 6px 0" }}>Activité de l’agence</h5>

                          {/* metrics */}
                          <div
                            className="policy-hint"
                            style={{
                              marginTop: 4,
                              fontSize: 14,
                              color: "#4b5563",
                              lineHeight: 1.35,
                            }}
                          >
                            <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                              <span style={{ color: "#9ca3af" }}>Taux de confirmation</span>
                              <span style={{ fontWeight: 600, color: "#1a1a1a" }}>{agency?.stats?.confirmationRate ?? 96}%</span>
                            </div>
                            <div style={{ display: "flex", justifyContent: "space-between", gap: 8, marginTop: 4 }}>
                              <span style={{ color: "#9ca3af" }}>Confirme généralement sous</span>
                              <span style={{ fontWeight: 600, color: "#1a1a1a" }}>
                                {(() => {
                                  const mins =
                                    agency?.stats?.avgConfirmMinutes ?? 60;
                                  if (mins < 60)
                                    return `${mins} minute${mins > 1 ? "s" : ""}`;
                                  const h = Math.round(mins / 60);
                                  return `${h} heure${h > 1 ? "s" : ""}`;
                                })()}
                              </span>
                            </div>
                          </div>

                          {/* security note */}
                          <div
                            className="policy-hint"
                            style={{
                              marginTop: 8,
                              fontSize: 14,
                              color: "#4b5563",
                              lineHeight: 1.35,
                              display: "flex",
                              alignItems: "center",
                              gap: 10,
                            }}
                          >
                            <img
                              src={
                                CardndLogoBlack /* or "/assets/imgs/logo/Cardnd-logo-black.png" */
                              }
                              alt="Cardnd"
                              width={22}
                              height={22}
                              style={{ objectFit: "contain" }}
                            />
                            <span>
                              Pour votre sécurité, coordonnez toujours via
                              Cardnd et laissez notre équipe support vous
                              assister.
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="policy-item policy-item-expandable">
                      <div className="policy-content">
                        <div
                          className="policy-info"
                          style={{ display: "flex", flexDirection: "column" }}
                        >
                          <h5 style={{ fontSize: 14, fontWeight: 600, color: "#1a1a1a", margin: "0 0 6px 0" }}>
                            {
                              translations.listingDetails.Policies.Cancellation
                                .CancellationPolicy
                            }
                          </h5>

                          {/* rappel (paiements en ligne) */}
                          <p
                            className="policy-hint"
                            style={{
                              margin: "4px 0 0",
                              fontSize: 14,
                              color: "#4b5563",
                              display: "flex",
                              alignItems: "center",
                              gap: 6,
                            }}
                          >
                            {
                              "Paiement en ligne : si vous annulez 24 h ou plus avant le départ → remboursement intégral. "
                            }
                            {
                              "À moins de 24 h, la première journée de location est facturée."
                            }
                          </p>
                        </div>

                        <button
                          className="policy-arrow"
                          onClick={() => setShowPolicy(true)}
                          style={{
                            border: "none",
                            outline: "none",
                            background: "none",
                            padding: 0,
                            cursor: "pointer",
                          }}
                          aria-label="Voir la politique d’annulation complète"
                        >
                          <i className="fa-solid fa-chevron-right"></i>
                        </button>
                      </div>
                    </div>

                    <div className="policy-item policy-item-expandable">
                      <div className="policy-content">
                        <div
                          className="policy-info"
                          style={{ display: "flex", flexDirection: "column" }}
                        >
                          <h5 style={{ fontSize: 14, fontWeight: 600, color: "#1a1a1a", margin: "0 0 6px 0" }}>
                            {
                              translations.listingDetails.Policies.Rules
                                .AgencyRules
                            }
                          </h5>

                          {/* résumé FR avant ouverture */}
                          <div
                            className="policy-hint"
                            style={{
                              marginTop: 4,
                              fontSize: 14,
                              color: "#4b5563",
                              lineHeight: 1.35,
                            }}
                          >
                            <div>
                              Les horaires de livraison et de retour doivent
                              être respectés.
                            </div>
                            <div>Jusqu’à 1 heure de retard est tolérée.</div>
                            <div
                              style={{
                                display: "flex",
                                alignItems: "start",
                                gap: 6,
                              }}
                            >
                              <span aria-hidden>▸</span>
                              <span>
                                Au-delà d’1 heure = facturé comme{" "}
                                <strong>une journée supplémentaire</strong>.
                              </span>
                            </div>
                            <div>
                              Carburant : rendre le véhicule avec le{" "}
                              <strong>même niveau</strong>.
                            </div>
                          </div>
                        </div>

                        <button
                          className="policy-arrow"
                          onClick={() => setShowAgencyRulesModal(true)}
                          style={{
                            border: "none",
                            outline: "none",
                            background: "none",
                            padding: 0,
                            cursor: "pointer",
                          }}
                          aria-label="Voir toutes les règles de l’agence"
                        >
                          <i className="fa-solid fa-chevron-right"></i>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
                {/* /Policies */}

                {/* Reviews */}
                {averageRatings && (
                  <div
                    className="review-sec listing-review"
                    style={{
                      borderRadius: 12,
                      border: "1px solid #eee",
                      padding: 16,
                    }}
                  >
                    {/* Header */}
                    <div
                      className="review-header"
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        marginBottom: 12,
                      }}
                    >
                      <h4 style={{ margin: 0 }}>
                        {translations.listingDetails.Reviews.Reviews}
                      </h4>
                    </div>

                    {/* Overall rating + stars */}
                    {(() => {
                      const total = averageRatings.totalReviews ?? 0;
                      const overall =
                        total > 0 ? Number(averageRatings.averageRating) : 5;
                      const full = Math.floor(overall);
                      const half = overall - full >= 0.5 ? 1 : 0;
                      const empty = 5 - full - half;
                      return (
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: 10,
                            borderBottom: "1px solid #eee",
                            paddingBottom: 12,
                            marginBottom: 12,
                          }}
                        >
                          <div
                            style={{
                              fontSize: 22,
                              fontWeight: 700,
                              color: "#0f5e59",
                            }}
                          >
                            {overall.toFixed(2)}
                          </div>
                          <div
                            aria-label={`${overall.toFixed(1)} out of 5 stars`}
                          >
                            {Array.from({ length: full }).map((_, i) => (
                              <i
                                key={`f${i}`}
                                className="bx bxs-star"
                                style={{
                                  fontSize: 18,
                                  verticalAlign: "middle",
                                }}
                              />
                            ))}
                            {half === 1 && (
                              <i
                                className="bx bxs-star-half"
                                style={{
                                  fontSize: 18,
                                  verticalAlign: "middle",
                                }}
                              />
                            )}
                            {Array.from({ length: empty }).map((_, i) => (
                              <i
                                key={`e${i}`}
                                className="bx bx-star"
                                style={{
                                  fontSize: 18,
                                  verticalAlign: "middle",
                                }}
                              />
                            ))}
                          </div>
                          <div style={{ color: "#666", fontSize: 14 }}>
                            {total}{" "}
                            {translations.listingDetails.Reviews.Reviews}
                          </div>
                        </div>
                      );
                    })()}

                    {/* Category tiles */}
                    {(() => {
                      const total = averageRatings.totalReviews ?? 0;
                      const items: Array<{
                        label: string;
                        key: keyof typeof averageRatings;
                        icon: string;
                      }> = [
                        {
                          label: translations.listingDetails.Reviews.Service,
                          key: "service",
                          icon: "bx bx-support",
                        },
                        {
                          label: translations.listingDetails.Reviews.Condition,
                          key: "carCondition",
                          icon: "bx bx-wrench",
                        },
                        {
                          label: translations.listingDetails.Reviews.Value,
                          key: "valueForMoney",
                          icon: "bx bx-purchase-tag",
                        },
                        {
                          label:
                            translations.listingDetails.Reviews.Performance,
                          key: "carPerformance",
                          icon: "bx bx-tachometer",
                        },
                        {
                          label:
                            translations.listingDetails.Reviews.Cleanliness,
                          key: "cleanliness",
                          icon: "bx bx-brush",
                        },
                      ];
                      return (
                        <div
                          style={{
                            display: "grid",
                            gridTemplateColumns:
                              "repeat(auto-fit, minmax(160px,1fr))",
                            gap: 16,
                          }}
                        >
                          {items.map(({ label, key, icon }) => {
                            const val =
                              total > 0 ? Number(averageRatings[key] || 0) : 5;
                            return (
                              <div
                                key={String(key)}
                                style={{
                                  display: "flex",
                                  alignItems: "center",
                                  gap: 10,
                                  padding: "12px 10px",
                                  border: "1px solid #f0f0f0",
                                  borderRadius: 10,
                                  background: "#fff",
                                }}
                              >
                                <span
                                  style={{
                                    width: 36,
                                    height: 36,
                                    borderRadius: 8,
                                    display: "inline-flex",
                                    alignItems: "center",
                                    justifyContent: "center",
                                    background: "#f4faf8",
                                    color: "#176539",
                                    flexShrink: 0,
                                  }}
                                >
                                  <i
                                    className={icon}
                                    style={{ fontSize: 20 }}
                                  />
                                </span>
                                <div
                                  style={{
                                    display: "flex",
                                    flexDirection: "column",
                                  }}
                                >
                                  <span style={{ fontSize: 14, color: "#9ca3af" }}>
                                    {label}
                                  </span>
                                  <span
                                    style={{ fontSize: 14, fontWeight: 600, color: "#1a1a1a" }}
                                  >
                                    {val.toFixed(1)}
                                  </span>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      );
                    })()}
                  </div>
                )}

                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))",
                    gap: 16,
                  }}
                >
                  {currentReviews.map((rating) => {
                    const name = rating?.clientId?.clientname || (rating as any)?.manualClientName || "Client";
                    const created = new Date(
                      rating.createdAt
                    ).toLocaleDateString("en-US", {
                      year: "numeric",
                      month: "long",
                      day: "numeric",
                    });
                    const score = Number(rating?.averageRating ?? 5); // default 5 if missing
                    const full = Math.floor(score);
                    const half = score - full >= 0.5 ? 1 : 0;
                    const empty = 5 - full - half;

                    return (
                      <div
                        key={rating._id}
                        style={{
                          border: "1px solid #eee",
                          borderRadius: 12,
                          padding: 16,
                          background: "#fff",
                          boxShadow: "0 0 6px rgba(0,0,0,0.06)",
                        }}
                      >
                        {/* Header: avatar + name + date */}
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: 12,
                          }}
                        >
                          {/* Avatar (initials) */}
                          <div
                            style={{
                              width: 44,
                              height: 44,
                              borderRadius: "50%",
                              background: "#f4f6f6",
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "center",
                              fontWeight: 700,
                              color: "#0f5e59",
                              textTransform: "uppercase",
                            }}
                            title={name}
                          >
                            {name?.slice(0, 1) || "G"}
                          </div>

                          <div
                            style={{ display: "flex", flexDirection: "column" }}
                          >
                            <div
                              style={{
                                fontWeight: 700,
                                fontSize: 16,
                                color: "#222",
                              }}
                            >
                              {name}
                            </div>
                            <div style={{ fontSize: 13, color: "#9ca3af" }}>
                              Reviewed {created}
                            </div>
                          </div>

                          {/* Stars on the right */}
                          <div
                            style={{
                              marginLeft: "auto",
                              display: "flex",
                              alignItems: "center",
                              gap: 6,
                            }}
                          >
                            <span
                              aria-label={`${score.toFixed(1)} out of 5 stars`}
                              style={{ color: "#f59e0b" }}
                            >
                              {Array.from({ length: full }).map((_, i) => (
                                <i key={`f${i}`} className="fas fa-star" />
                              ))}
                              {half === 1 && (
                                <i className="fas fa-star-half-alt" />
                              )}
                              {Array.from({ length: empty }).map((_, i) => (
                                <i key={`e${i}`} className="far fa-star" />
                              ))}
                            </span>
                            <span style={{ color: "#9ca3af", fontSize: 13 }}>
                              ({score.toFixed(1)})
                            </span>
                          </div>
                        </div>

                        {/* Comment */}
                        <p
                          style={{
                            margin: "12px 0 0",
                            fontSize: 14,
                            color: "#333",
                            lineHeight: 1.5,
                          }}
                        >
                          {rating.comment || "—"}
                        </p>
                      </div>
                    );
                  })}
                </div>

                {isAuthenticated ? (
                  <div className="review-sec leave-reply-form mb-0">
                    {/* Leave a Reply */}

                    <div className="review-header">
                      <h4>{translations.listingDetails.LeaveReply}</h4>
                    </div>
                    <div className="review-list-rating">
                      <div className="row">
                        <div className="col-xl-4 col-md-6">
                          {/* Example for Service */}
                          <div className="set-rating">
                            <p>{translations.listingDetails.Reviews.Service}</p>
                            <div className="rating-selection">
                              {[5, 4, 3, 2, 1].map((value) => (
                                <React.Fragment key={`service-${value}`}>
                                  <input
                                    type="radio"
                                    id={`service${value}`}
                                    name="service"
                                    value={value}
                                    checked={ratings.service === value}
                                    onChange={() =>
                                      handleRatingChange("service", value)
                                    }
                                  />
                                  <label htmlFor={`service${value}`} />
                                </React.Fragment>
                              ))}
                            </div>
                          </div>
                        </div>
                        <div className="col-xl-4 col-md-6">
                          <div className="set-rating">
                            <p>
                              {translations.listingDetails.Reviews.Condition}
                            </p>
                            <div className="rating-selection">
                              {[5, 4, 3, 2, 1].map((value) => (
                                <React.Fragment key={`carCondition-${value}`}>
                                  <input
                                    type="radio"
                                    id={`carCondition${value}`}
                                    name="carCondition"
                                    value={value}
                                    checked={ratings.carCondition === value}
                                    onChange={() =>
                                      handleRatingChange("carCondition", value)
                                    }
                                  />
                                  <label htmlFor={`carCondition${value}`} />
                                </React.Fragment>
                              ))}
                            </div>
                          </div>
                        </div>

                        <div className="col-xl-4 col-md-6">
                          <div className="set-rating">
                            <p>{translations.listingDetails.Reviews.Value}</p>
                            <div className="rating-selection">
                              {[5, 4, 3, 2, 1].map((value) => (
                                <React.Fragment key={`valueForMoney-${value}`}>
                                  <input
                                    type="radio"
                                    id={`valueForMoney${value}`}
                                    name="valueForMoney"
                                    value={value}
                                    checked={ratings.valueForMoney === value}
                                    onChange={() =>
                                      handleRatingChange("valueForMoney", value)
                                    }
                                  />
                                  <label htmlFor={`valueForMoney${value}`} />
                                </React.Fragment>
                              ))}
                            </div>
                          </div>
                        </div>

                        <div className="col-xl-4 col-md-6">
                          <div className="set-rating">
                            <p>
                              {translations.listingDetails.Reviews.Performance}
                            </p>
                            <div className="rating-selection">
                              {[5, 4, 3, 2, 1].map((value) => (
                                <React.Fragment key={`carPerformance-${value}`}>
                                  <input
                                    type="radio"
                                    id={`carPerformance${value}`}
                                    name="carPerformance"
                                    value={value}
                                    checked={ratings.carPerformance === value}
                                    onChange={() =>
                                      handleRatingChange(
                                        "carPerformance",
                                        value
                                      )
                                    }
                                  />
                                  <label htmlFor={`carPerformance${value}`} />
                                </React.Fragment>
                              ))}
                            </div>
                          </div>
                        </div>
                        <div className="col-xl-4 col-md-6">
                          <div className="set-rating">
                            <p>
                              {translations.listingDetails.Reviews.Cleanliness}
                            </p>
                            <div className="rating-selection">
                              {[5, 4, 3, 2, 1].map((value) => (
                                <React.Fragment key={`cleanliness-${value}`}>
                                  <input
                                    type="radio"
                                    id={`cleanliness${value}`}
                                    name="cleanliness"
                                    value={value}
                                    checked={ratings.cleanliness === value}
                                    onChange={() =>
                                      handleRatingChange("cleanliness", value)
                                    }
                                  />
                                  <label htmlFor={`cleanliness${value}`} />
                                </React.Fragment>
                              ))}
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                    <div className="card-body">
                      <div className="review-list">
                        <ul>
                          <li className="review-box feedbackbox mb-0">
                            <div className="review-details">
                              <form className="#" onSubmit={handleSubmit}>
                                <div className="row">
                                  <div className="col-lg-12">
                                    <div className="input-block">
                                      <label>
                                        {
                                          translations.listingDetails.Comments
                                        }{" "}
                                      </label>
                                      <textarea
                                        rows={4}
                                        className="form-control"
                                        value={comment}
                                        onChange={(e) =>
                                          setComment(e.target.value)
                                        }
                                      />
                                    </div>
                                  </div>
                                </div>
                                <div className="submit-btn text-end">
                                  <button
                                    className="btn btn-primary submit-review"
                                    type="submit"
                                  >
                                    {" "}
                                    {translations.listingDetails.submit}
                                  </button>
                                </div>
                              </form>
                            </div>
                          </li>
                        </ul>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="review-sec leave-reply-form mb-0 blur-section">
                    <div className="review-header">
                      <h4> {translations.listingDetails.reserve} </h4>
                    </div>
                  </div>
                )}
              </>
            </div>

            {/* Time & Date Section */}
            <div className="col-lg-4 theiaStickySidebar">
              <div className="stickybar">
                <div
                  className="review-sec mt-0"
                  style={{
                    boxShadow: "0 0 6px rgba(0,0,0,0.2)", // ← evenly around all sides
                  }}
                >
                  <div className="location-content">
                    <div className="tab-content">
                      <div className="tab-pane fade active show" id="delivery">
                        <form onSubmit={(e) => e.preventDefault()}>
                          {/* Price Display */}
                          {/* Price Display (discount-aware) */}
                          {/* Price Display */}
                          <div
                            className="price-display text-start"
                            style={{ marginTop: 24 }}
                          >
                            {isBike && bikeTier && rentalNights > 0 ? (
                              /* ── Bike tier pricing box ── */
                              <div style={{
                                background: '#f4fbf6',
                                border: '1px solid #dff3e7',
                                borderRadius: 12,
                                padding: 12,
                                display: 'grid',
                                gap: 8,
                                marginBottom: 10,
                              }}>
                                {/* Badge + label */}
                                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                                  <span style={{
                                    display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                                    height: 22, padding: '0 10px', borderRadius: 999,
                                    background: '#065A2B', color: '#fff', fontSize: 12, fontWeight: 800, lineHeight: 1,
                                  }}>
                                    Tarif {bikeTier.days}+ jours
                                  </span>
                                  <span style={{ fontSize: 12, color: '#065A2B', fontWeight: 700, whiteSpace: 'nowrap' }}>
                                    {rentalNights} jour{rentalNights > 1 ? 's' : ''}
                                  </span>
                                </div>

                                {/* Per-day: new rate left, 1-day rate strikethrough right */}
                                <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 10 }}>
                                  <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, whiteSpace: 'nowrap' }}>
                                    <span style={{ fontWeight: 600, fontSize: 18, color: '#0f172a', lineHeight: 1 }}>
                                      {fmtMAD(bikeTier.pricePerDay)} MAD
                                    </span>
                                    <span style={{ fontWeight: 600, fontSize: 11, color: '#6b7280', lineHeight: 1 }}>
                                      /jour
                                    </span>
                                  </div>
                                  {bikeTier.pricePerDay < bikeBasePerDay && (
                                    <span style={{ textDecoration: 'line-through', color: '#9ca3af', fontWeight: 600, fontSize: 13, lineHeight: 1, whiteSpace: 'nowrap' }}>
                                      {fmtMAD(bikeBasePerDay)} MAD
                                    </span>
                                  )}
                                </div>

                                {/* Total */}
                                <div style={{ marginTop: 2, fontSize: 13, color: '#334155', display: 'flex', justifyContent: 'space-between' }}>
                                  Total {rentalNights} jour{rentalNights > 1 ? 's' : ''} :
                                  <strong>{fmtMAD(bikeTierTotal!)} MAD</strong>
                                </div>

                                {car?.deposit > 0 && (
                                  <p style={{ fontSize: 13, fontWeight: 300, color: '#334155', margin: 0 }}>
                                    {translations.listingDetails?.deposit || 'Deposit'} : {fmtMAD(car.deposit)} MAD
                                  </p>
                                )}
                              </div>
                            ) : rentalNights > 0 && longStay.pct ? (
                              <div
                                style={{
                                  background: "#f4fbf6",
                                  border: "1px solid #dff3e7",
                                  borderRadius: 12,
                                  padding: 12,
                                  display: "grid",
                                  gap: 8,
                                  marginBottom: 10,
                                }}
                              >
                                {/* top row: green badge + microcopy */}
                                <div
                                  style={{
                                    display: "flex",
                                    alignItems: "center",
                                    justifyContent: "space-between",
                                    gap: 8,
                                  }}
                                >
                                  <span
                                    style={{
                                      display: "inline-flex",
                                      alignItems: "center",
                                      justifyContent: "center",
                                      height: 22,
                                      padding: "0 10px",
                                      borderRadius: 999,
                                      background: "#065A2B",
                                      color: "#fff",
                                      fontSize: 12,
                                      fontWeight: 800,
                                      lineHeight: 1,
                                    }}
                                  >
                                    -{longStay.pct}%
                                  </span>

                                  <span
                                    style={{
                                      fontSize: 12,
                                      color: "#065A2B",
                                      fontWeight: 700,
                                      whiteSpace: "nowrap",
                                    }}
                                  >
                                    {/* “Discount applied for N days” – translate as you wish */}
                                    {translations.listingDetails?.pricing
                                      ?.applied
                                      ? translations.listingDetails.pricing.applied.replace(
                                          "{{days}}",
                                          String(rentalNights)
                                        )
                                      : `${rentalNights}+ ${translations.listingDetails.ReservationSection.night}${
                                          rentalNights > 1 ? "s" : ""
                                        } ${translations.listingDetails.ReservationSection.applied ?? "appliquée"}`}
                                  </span>
                                </div>

                                {/* per-day row: new on left, old on right */}
                                <div
                                  style={{
                                    display: "flex",
                                    alignItems: "baseline",
                                    justifyContent: "space-between",
                                    gap: 10,
                                  }}
                                >
                                  <div
                                    style={{
                                      display: "flex",
                                      alignItems: "baseline",
                                      gap: 8,
                                      whiteSpace: "nowrap",
                                    }}
                                  >
                                    <span
                                      style={{
                                        fontWeight: 600,
                                        fontSize: 18,
                                        color: "#0f172a",
                                        lineHeight: 1,
                                      }}
                                    >
                                      {fmtMAD(appliedPerDay)} MAD
                                    </span>
                                    <span
                                      style={{
                                        fontWeight: 600,
                                        fontSize: 11,
                                        color: "#6b7280",
                                        lineHeight: 1,
                                      }}
                                    >
                                      /
                                      {
                                        translations.listingDetails
                                          .ReservationSection.night
                                      }
                                    </span>
                                  </div>

                                  <span
                                    style={{
                                      textDecoration: "line-through",
                                      color: "#9ca3af",
                                      fontWeight: 600,
                                      fontSize: 13,
                                      lineHeight: 1,
                                      whiteSpace: "nowrap",
                                    }}
                                  >
                                    {fmtMAD(basePerDay)} MAD
                                  </span>
                                </div>

                                {/* total for N days */}
                                <div
                                  style={{
                                    marginTop: 2,
                                    fontSize: 13,
                                    color: "#334155",
                                    display : "flex", justifyContent: "space-between"
                                  }}
                                >
                                  {
                                    translations.listingDetails
                                      .ReservationSection.for
                                  }{" "}
                                  {rentalNights}{" "}
                                  {
                                    translations.listingDetails
                                      .ReservationSection.night
                                  }
                                  {rentalNights > 1 ? "s" : ""} :
                                  <strong style={{ marginRight: 0 }}>
                                    {fmtMAD(totalAfter)} MAD
                                  </strong>

                              {car?.deposit > 0 && (
                              <p
                                style={{
                                  fontSize: 13,
                                  fontWeight: 300,
                                  color: "#334155",
                                }}
                              >
                                {/* <i className="bx bx-shield" style={{ fontSize: 14 }} /> {' '} */}
                                {translations.listingDetails?.deposit ||
                                  "Deposit"}
                                : {fmtMAD(car.deposit)} MAD
                              </p>
                            )}
                                </div>
                              </div>
                            ) : (
                              <div style={{ display : "flex", justifyContent: "space-between"}}>
                                <div>
                            <h3
                                style={{
                                  fontSize: 24,
                                  fontWeight: 300,
                                  color: "#333",
                                  marginBottom: 6,
                                }}
                              >
                                {fmtMAD(seasonalTotal ?? totalBase ?? basePerDay)} MAD
                                <span
                                  style={{
                                    fontSize: 14,
                                    fontWeight: 300,
                                    color: "#666",
                                    marginLeft: 6,
                                  }}
                                >
                                  {
                                    translations.listingDetails
                                      .ReservationSection.for
                                  }{" "}
                                  {rentalNights || 1}{" "}
                                  {
                                    translations.listingDetails
                                      .ReservationSection.night
                                  }
                                  {rentalNights > 1 ? "s" : ""}
                                </span>
                              </h3>
                              </div>
                             {car?.deposit > 0 && (
                              <p
                                style={{
                                  fontSize: 14,
                                  fontWeight: 300,
                                  color: "#666",
                                  margin: "7px 0 10px 0",
                                }}
                              >
                                {/* <i className="bx bx-shield" style={{ fontSize: 14 }} /> {' '} */}
                                {translations.listingDetails?.deposit ||
                                  "Deposit"}
                                : {fmtMAD(car.deposit)} MAD
                              </p>
                            )}
                              </div>
                            )}
                          </div>

                          {/* Seasonal Pricing Notice */}
                          {seasonalIntervals.length > 0 && (
                            <div
                              style={{
                                marginBottom: 12,
                                padding: 12,
                                background: "#FFFBEB",
                                border: "1px solid #FDE68A",
                                borderRadius: 12,
                              }}
                            >
                              <div
                                style={{
                                  display: "flex",
                                  alignItems: "center",
                                  gap: 6,
                                  marginBottom: 8,
                                  fontWeight: 700,
                                  fontSize: 13,
                                  color: "#92400E",
                                }}
                              >
                                <span
                                  style={{
                                    width: 8,
                                    height: 8,
                                    borderRadius: "50%",
                                    background: "#F59E0B",
                                    display: "inline-block",
                                    flexShrink: 0,
                                  }}
                                />
                                Tarification saisonnière
                              </div>
                              {seasonalIntervals.map((iv) => {
                                const s = new Date(iv.start);
                                const e = new Date(iv.end);
                                const fmt = (d: Date) =>
                                  d.toLocaleDateString("fr-MA", {
                                    day: "numeric",
                                    month: "short",
                                    year: "numeric",
                                  });
                                return (
                                  <div
                                    key={iv._id}
                                    style={{
                                      display: "flex",
                                      justifyContent: "space-between",
                                      alignItems: "center",
                                      fontSize: 12,
                                      color: "#78350F",
                                      marginBottom: 4,
                                      gap: 8,
                                    }}
                                  >
                                    <span>
                                      {fmt(s)} – {fmt(e)}
                                      {iv.note ? ` (${iv.note})` : ""}
                                    </span>
                                    <span style={{ fontWeight: 700, whiteSpace: "nowrap" }}>
                                      {fmtMAD(iv.basePricePerDay)} MAD/jour
                                    </span>
                                  </div>
                                );
                              })}
                              <p
                                style={{
                                  margin: "8px 0 0",
                                  fontSize: 11,
                                  color: "#92400E",
                                  lineHeight: 1.4,
                                }}
                              >
                                Les jours hors période saisonnière sont facturés au tarif standard.
                              </p>
                            </div>
                          )}

                            {/* Date and Time Selection */}
                            <div className="date-time-selection" ref={formRef}>
                              {/* Minimum Days Warning */}
                              {showMinDaysWarning && (
                                <div
                                  style={{
                                    marginBottom: 12,
                                    padding: 12,
                                    background: "#FFF7E6",
                                    border: "1px solid #F4E0B2",
                                    borderRadius: 12,
                                    display: "flex",
                                    alignItems: "start",
                                    gap: 8,
                                  }}
                                >
                                  <i
                                    className="bx bx-info-circle"
                                    style={{
                                      color: "#F59E0B",
                                      fontSize: 20,
                                      flexShrink: 0,
                                      marginTop: 2,
                                    }}
                                  />
                                  <div
                                    style={{
                                      fontSize: 14,
                                      color: "#92400E",
                                      lineHeight: 1.4,
                                    }}
                                  >
                                    <strong>
                                      {translations.listingDetails?.minDaysWarning?.title || "Attention :"}
                                    </strong>{" "}
                                    {(() => {
                                      const minDays = minRequiredNights;
                                      return (
                                        translations.listingDetails?.minDaysWarning?.description
                                          ?.replace("{{minDays}}", String(minDays))
                                          ?.replace("{{selectedDays}}", String(rentalNights)) ||
                                        `Une location minimale de ${minDays} jour${minDays > 1 ? "s" : ""} est requise. Vous avez sélectionné ${rentalNights} jour${rentalNights > 1 ? "s" : ""}. Veuillez prolonger votre période de location.`
                                      );
                                    })()}
                                  </div>
                                </div>
                              )}
  
                              <div
                              className="date-container"
                              ref={dateTimeBoxRef}
                              style={{
                                border: "1px solid #333",
                                borderRadius: "12px",
                                padding: "0 0 8px 0",
                                overflow: "hidden",
                                backgroundColor: "#fff",
                                boxShadow: "0 2px 8px rgba(0,0,0,0.06)",
                              }}
                            >
                              <div
                                className="row"
                                style={{ marginLeft: "4px" }}
                              >
                                {/* Pickup Date */}
                                <div
                                  className="col-6"
                                  style={{
                                    padding: "10px",
                                    borderRight: "1px solid #333",
                                  }}
                                >
                                  <div className="input-block-date">
                                    <label
                                      style={{
                                        fontSize: "12px",
                                        fontWeight: "600",
                                        marginLeft: "8px",
                                        display: "block",
                                        color: "#333",
                                      }}
                                    >
                                      {translations.search.pickupDate}
                                    </label>
                                    <div
                                      className="form-wrap"
                                      style={{ position: "relative" }}
                                    >
                                      <input
                                        type="text"
                                        value={
                                          date1
                                            ? format(date1, "MMM dd, yyyy")
                                            : ""
                                        }
                                        placeholder={
                                          translations.listingDetails
                                            .ReservationSection.select1
                                        }
                                        readOnly
                                        onClick={() =>
                                          pickupCalRef.current?.show?.()
                                        }
                                        style={{
                                          border: "none",
                                          borderRadius: "0",
                                          padding: "8px 35px 8px 10px",
                                          fontSize: "14px",
                                          color: date1 ? "#333" : "#999",
                                          width: "100%",
                                          boxShadow: "none",
                                          outline: "none",
                                          background: "transparent",
                                          cursor: "pointer",
                                        }}
                                      />
                                      <i
                                        className="bx bx-calendar"
                                        style={{
                                          position: "absolute",
                                          right: "10px",
                                          top: "50%",
                                          transform: "translateY(-50%)",
                                          color: "#666",
                                          fontSize: "16px",
                                          pointerEvents: "none",
                                        }}
                                      />
                                    </div>
                                  </div>
                                </div>

                                {/* Return Date */}
                                <div
                                  className="col-6"
                                  style={{
                                    padding: "10px",
                                    borderRight: "1px solid #333",
                                  }}
                                >
                                  <div className="input-block-date">
                                    <label
                                      style={{
                                        fontSize: "12px",
                                        fontWeight: "600",
                                        marginLeft: "8px",
                                        display: "block",
                                        color: "#333",
                                      }}
                                    >
                                      {translations.search.returnDate}
                                    </label>
                                    <div
                                      className="form-wrap"
                                      style={{ position: "relative" }}
                                    >
                                      <input
                                        type="text"
                                        value={
                                          date2
                                            ? format(date2, "MMM dd, yyyy")
                                            : ""
                                        }
                                        placeholder={
                                          translations.listingDetails
                                            .ReservationSection.select2
                                        }
                                        readOnly
                                        onClick={() =>
                                          pickupCalRef.current?.show?.()
                                        }
                                        style={{
                                          border: "none",
                                          borderRadius: "0",
                                          padding: "8px 35px 8px 10px",
                                          fontSize: "14px",
                                          color: date2 ? "#333" : "#999",
                                          width: "100%",
                                          boxShadow: "none",
                                          outline: "none",
                                          background: "transparent",
                                          cursor: "pointer",
                                        }}
                                      />
                                      <i
                                        className="bx bx-calendar"
                                        style={{
                                          position: "absolute",
                                          right: "10px",
                                          top: "50%",
                                          transform: "translateY(-50%)",
                                          color: "#666",
                                          fontSize: "16px",
                                          pointerEvents: "none",
                                        }}
                                      />
                                    </div>
                                  </div>
                                </div>

                                {/* Hidden Calendar - Single instance for range selection */}
                                <div
                                  style={{
                                    position: "absolute",
                                    visibility: "hidden",
                                    pointerEvents: "none",
                                    zIndex: -1,
                                  }}
                                >
                                  <PrimeReactProvider>
                                    <Calendar
                                      ref={pickupCalRef}
                                      value={range}
                                      onChange={(e) => {
                                        const val = e.value as [
                                          Date | null,
                                          Date | null,
                                        ];
                                        setRange(val);
                                        if (val && val[0] && val[1]) {
                                          const [start, end] =
                                            val[0] <= val[1]
                                              ? val
                                              : [val[1], val[0]];
                                          setDate1(start);
                                          setDate2(end);
                                        }
                                      }}
                                      selectionMode="range"
                                      numberOfMonths={
                                        window.innerWidth < 768 ? 1 : 2
                                      }
                                      minDate={new Date()}
                                      className="form-control airbnb-calendar"
                                      dateTemplate={dateTemplate}
                                      readOnlyInput
                                      touchUI={window.innerWidth < 768}
                                      showIcon={false}
                                      inline={false}
                                    />
                                  </PrimeReactProvider>
                                </div>

                                {/* Pickup Time */}
                                <div
                                  className="col-6"
                                  style={{
                                    padding: "10px",
                                    borderRight: "1px solid #333",
                                    position: "relative",
                                    zIndex: "1",
                                  }}
                                >
                                  <div className="input-block-date">
                                    <label
                                      style={{
                                        fontSize: "12px",
                                        fontWeight: "600",
                                        marginLeft: "8px",
                                        display: "block",
                                        color: "#333",
                                      }}
                                    >
                                      {translations.search.pickupTime}
                                    </label>
                                    <div
                                      className="form-wrap"
                                      style={{
                                        position: "relative",
                                        zIndex: "2",
                                      }}
                                    >
                                      <Select
                                        options={getAvailableTimeOptions(date1)}
                                        value={
                                          pickupTime
                                            ? timeOptions.find(
                                                (option) =>
                                                  option.value === pickupTime
                                              )
                                            : null
                                        }
                                        ref={returnTimeRef}
                                        placeholder={
                                          translations.search.addTime
                                        }
                                        onChange={(selected) =>
                                          setPickupTime(selected!.value)
                                        }
                                        components={{
                                          DropdownIndicator: () => null,
                                        }}
                                        menuPortalTarget={document.body}
                                        menuPosition="fixed"
                                        isSearchable={false}
                                        styles={{
                                          control: (provided) => ({
                                            ...provided,
                                            minHeight: "22px",
                                            border: "none",
                                            background: "#ffffff",
                                            boxShadow: "none",
                                            cursor: "pointer",
                                            fontSize: "12px",
                                            padding: "8px 35px 8px 10px",
                                            borderRadius: "0",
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
                                            color: "#999",
                                          }),
                                          placeholder: (provided) => ({
                                            ...provided,
                                            color: "#999",
                                            marginLeft: "0px",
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
                                          menuPortal: (provided) => ({
                                            ...provided,
                                            zIndex: 9999,
                                          }),
                                          menu: (provided) => ({
                                            ...provided,
                                            maxHeight: "200px",
                                            minWidth: "150px",
                                            borderRadius: "8px",
                                            overflow: "auto",
                                            zIndex: 9999,
                                            boxShadow:
                                              "0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)",
                                            border: "1px solid #e5e7eb",
                                          }),
                                          option: (provided, state) => ({
                                            ...provided,
                                            fontSize: "14px",
                                            backgroundColor: state.isFocused
                                              ? "#333"
                                              : "#ffffff",
                                            color: state.isFocused
                                              ? "#ffffff"
                                              : "#333",
                                            fontWeight: "normal",
                                            cursor: "pointer",
                                            padding: "8px 12px",
                                          }),
                                        }}
                                      />
                                      <i
                                        className="bx bx-time"
                                        style={{
                                          position: "absolute",
                                          right: "10px",
                                          top: "50%",
                                          transform: "translateY(-50%)",
                                          color: "#666",
                                          fontSize: "16px",
                                          pointerEvents: "none",
                                          zIndex: "1",
                                        }}
                                      />
                                    </div>
                                  </div>
                                </div>

                                {/* Return Time */}
                                <div
                                  className="col-6"
                                  style={{
                                    padding: "10px",
                                    borderRight: "1px solid #333",
                                    position: "relative",
                                    zIndex: "1",
                                  }}
                                >
                                  <div className="input-block-date">
                                    <label
                                      style={{
                                        fontSize: "12px",
                                        fontWeight: "600",
                                        marginLeft: "8px",
                                        display: "block",
                                        color: "#333",
                                      }}
                                    >
                                      {translations.search.returnTime}
                                    </label>
                                    <div
                                      className="form-wrap"
                                      style={{
                                        position: "relative",
                                        zIndex: "2",
                                      }}
                                    >
                                      <Select
                                        options={getAvailableTimeOptions(date2)}
                                        ref={returnTimeRef}
                                        value={
                                          returnTime
                                            ? timeOptions.find(
                                                (option) =>
                                                  option.value === returnTime
                                              )
                                            : null
                                        }
                                        placeholder={
                                          translations.search.addTime
                                        }
                                        onChange={(selected) =>
                                          setReturnTime(selected!.value)
                                        }
                                        components={{
                                          DropdownIndicator: () => null,
                                        }}
                                        menuPortalTarget={document.body}
                                        menuPosition="fixed"
                                        isSearchable={false}
                                        styles={{
                                          control: (provided) => ({
                                            ...provided,
                                            minHeight: "22px",
                                            border: "none",
                                            background: "#ffffff",
                                            boxShadow: "none",
                                            cursor: "pointer",
                                            fontSize: "12px",
                                            padding: "8px 35px 8px 10px",
                                            borderRadius: "0",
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
                                            color: "#999",
                                          }),
                                          placeholder: (provided) => ({
                                            ...provided,
                                            color: "#999",
                                            marginLeft: "0px",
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
                                          menuPortal: (provided) => ({
                                            ...provided,
                                            zIndex: 9999,
                                          }),
                                          menu: (provided) => ({
                                            ...provided,
                                            maxHeight: "200px",
                                            minWidth: "150px",
                                            borderRadius: "8px",
                                            overflow: "auto",
                                            zIndex: 9999,
                                            boxShadow:
                                              "0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)",
                                            border: "1px solid #e5e7eb",
                                          }),
                                          option: (provided, state) => ({
                                            ...provided,
                                            fontSize: "14px",
                                            backgroundColor: state.isFocused
                                              ? "#333"
                                              : "#ffffff",
                                            color: state.isFocused
                                              ? "#ffffff"
                                              : "#333",
                                            fontWeight: "normal",
                                            cursor: "pointer",
                                            padding: "8px 12px",
                                          }),
                                        }}
                                      />
                                      <i
                                        className="bx bx-time"
                                        style={{
                                          position: "absolute",
                                          right: "10px",
                                          top: "50%",
                                          transform: "translateY(-50%)",
                                          color: "#666",
                                          fontSize: "16px",
                                          pointerEvents: "none",
                                          zIndex: "1",
                                        }}
                                      />
                                    </div>
                                  </div>
                                </div>
                              </div>
                            </div>
                          </div>
                          {/* Reserve Button */}
                          <div
                            className="reserve-btn mb-2"
                            style={{ marginTop: 8 }}
                          >
                            <button
                              type="button"
                              className="btn btn-success w-100"
                              onClick={() => handleRentNow(car._id)}
                              disabled={showMinDaysWarning}
                              style={{
                                backgroundColor: "#065a2b",
                                borderRadius: "25px",
                                padding: "14px 5px",
                                fontSize: "16px",
                                zIndex: "3",
                              }}
                            >
                              {
                                translations.listingDetails.ReservationSection
                                  .reserveButton
                              }
                            </button>
                          </div>

                          {/* Note */}
                          <div className="note-text text-center">
                            <p
                              style={{
                                fontSize: "12px",
                                color: "#666",
                                margin: "0",
                              }}
                            >
                              {
                                translations.listingDetails.ReservationSection
                                  .note
                              }
                            </p>
                          </div>
                        </form>
                      </div>
                    </div>
                  </div>
                </div>

                <div
                  className="review-sec"
                  style={{
                    borderRadius: 12,
                    border: "1px solid #eee",
                    padding: 16,
                  }}
                >
                  <div className="review-header" style={{ marginBottom: 10 }}>
                    <h4 className="m-0">{titleText}</h4>

                    {/* <div className="flex items-center gap-2 text-sm text-slate-600">
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full border text-xs">
                        {lc.badge}
                      </span>
                      <span>— {lc.subtitleShort}</span>
                    </div> */}
                  </div>
                  {(() => {
                    const center = getZoneGeo(
                      agency?.city || car?.city,
                      agency?.zone
                    );
                    return (
                      <MapMini
                        center={center}
                        base="light"
                        variant="ring"
                        interactive
                      />
                    );
                  })()}
                </div>
                {/* <div className="review-sec share-car mt-0 mb-0">
                  <div className="review-header">
                    <h4>Share</h4>
                  </div>
                  <ul className="nav-social">
                    <li>
                      <Link to="#">
                        <i className="fa-brands fa-facebook-f fa-facebook fi-icon" />
                      </Link>
                    </li>
                    <li>
                      <Link to="#">
                        <i className="fab fa-instagram fi-icon" />
                      </Link>
                    </li>
                    <li>
                      <Link to="#">
                        <i className="fab fa-behance fi-icon" />
                      </Link>
                    </li>
                    <li>
                      <Link to="#">
                        <i className="fa-brands fa-pinterest-p fi-icon" />
                      </Link>
                    </li>
                    <li>
                      <Link to="#">
                        <i className="fab fa-twitter fi-icon" />{" "}
                      </Link>
                    </li>
                    <li>
                      <Link to="#">
                        <i className="fab fa-linkedin fi-icon" />
                      </Link>
                    </li>
                  </ul>
                </div> */}
              </div>
            </div>
          </div>
        </div>
      </section>

      <div
        className="modal custom-modal fade check-availability-modal"
        id="pages_edit"
        role="dialog"
      >
        <div className="modal-dialog modal-dialog-centered modal-md">
          <div className="modal-content">
            <div className="modal-header">
              <div className="form-header text-start mb-0">
                <h4 className="mb-0 text-dark fw-bold">Availability Details</h4>
              </div>
              <button
                type="button"
                className="close"
                data-bs-dismiss="modal"
                aria-label="Close"
              >
                <span className="align-center" aria-hidden="true">
                  ×
                </span>
              </button>
            </div>
            <div className="modal-body">
              <div className="row">
                <div className="col-lg-12 col-md-12">
                  <div className="available-for-ride">
                    <p>
                      <i className="fa-regular fa-circle-check" />
                      Chevrolet Camaro is available for a ride
                    </p>
                  </div>
                </div>
                <div className="col-lg-12 col-md-12">
                  <div className="row booking-info">
                    <div className="col-md-4 pickup-address">
                      <h5>Pickup</h5>
                      <p>45, 4th Avanue Mark Street USA</p>
                      <span>Date &amp; time : 11 Jan 2023</span>
                    </div>
                    <div className="col-md-4 drop-address">
                      <h5>Drop Off</h5>
                      <p>78, 10th street Laplace USA</p>
                      <span>Date &amp; time : 11 Jan 2023</span>
                    </div>
                    <div className="col-md-4 booking-amount">
                      <h5>Booking Amount</h5>
                      <h6>
                        <span>$300 </span> /day
                      </h6>
                    </div>
                  </div>
                </div>
                <div className="col-lg-12 col-md-12">
                  <div className="booking-info seat-select">
                    <h6>Extra Service</h6>
                    <label className="custom_check">
                      <input
                        type="checkbox"
                        name="rememberme"
                        className="rememberme"
                      />
                      <span className="checkmark" />
                      Baby Seat - <span className="ms-2">$10</span>
                    </label>
                  </div>
                </div>
                <div className="col-md-12">
                  <div className="booking-info pay-amount">
                    <h6>Deposit Option</h6>
                    <div className="radio radio-btn">
                      <label>
                        <input type="radio" name="radio" /> Pay Deposit
                      </label>
                    </div>
                    <div className="radio">
                      <label>
                        <input type="radio" name="radio" /> Full Amount
                      </label>
                    </div>
                  </div>
                </div>
                <div className="col-md-6" />
                <div className="col-md-6">
                  <div className="booking-info service-tax">
                    <ul>
                      <li>
                        Booking Price <span>$300</span>
                      </li>
                      <li>
                        Extra Service <span>$10</span>
                      </li>
                      <li>
                        Tax <span>$5</span>
                      </li>
                    </ul>
                  </div>
                  <div className="grand-total">
                    <h5>Grand Total</h5>
                    <span>$315</span>
                  </div>
                </div>
              </div>
            </div>
            <div className="modal-footer">
              <Link to={routes.booking} className="btn btn-back">
                Go to Details
                <i className="fa-solid fa-arrow-right" />
              </Link>
            </div>
          </div>
        </div>
      </div>
      {/* auth modal  */}
      <Modal
        show={showAuthModal}
        onHide={() => setShowAuthModal(false)}
        centered
        backdrop="static"
        keyboard
      >
        {/* <div style={{ padding: 20 }}> */}
        <AuthGate onSuccess={onAuthSuccess} onDismiss={onGuestContinue} />
        {/* </div> */}
      </Modal>
      <Modal show={showModal} onHide={() => setShowModal(false)}>
        <Modal.Header closeButton>
          <Modal.Title>Notification</Modal.Title>
        </Modal.Header>
        <Modal.Body>{modalMessage}</Modal.Body>
        <Modal.Footer>
          <button
            className="btn btn-primary"
            onClick={() => setShowModal(false)}
          >
            Close
          </button>
        </Modal.Footer>
      </Modal>
      <Modal
        show={showTimeConfirm}
        onHide={() => setShowTimeConfirm(false)}
        centered
      >
        <Modal.Header closeButton>
          <Modal.Title>
            {translations.listingDetails.timeConfirm.title}
          </Modal.Title>
        </Modal.Header>

        <Modal.Body>
          {!hasBothDates ? (
            <p style={{ marginTop: 0 }}>
              {translations.listingDetails.timeConfirm.needDates}
            </p>
          ) : (
            <>
              <p style={{ marginTop: 0 }}>
                {autoFilledTimes
                  ? translations.listingDetails.timeConfirm.descAuto
                  : translations.listingDetails.timeConfirm.desc}
              </p>

              <div
                style={{
                  marginTop: 10,
                  display: "grid",
                  gap: 10,
                  background: "#f8fafc",
                  border: "1px solid #e2e8f0",
                  borderRadius: 12,
                  padding: 12,
                }}
              >
                <div
                  style={{ display: "flex", justifyContent: "space-between" }}
                >
                  <strong>
                    {translations.listingDetails.timeConfirm.pickup}
                  </strong>
                  <span>
                    {format(date1!, "dd MMM yyyy")} • {pickupTime || "12:00"}
                  </span>
                </div>
                <div
                  style={{ display: "flex", justifyContent: "space-between" }}
                >
                  <strong>
                    {translations.listingDetails.timeConfirm.return}
                  </strong>
                  <span>
                    {format(date2!, "dd MMM yyyy")} • {returnTime || "12:00"}
                  </span>
                </div>
                {/*  Days count */}
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    paddingTop: 8,
                    borderTop: "1px solid #e2e8f0",
                    fontWeight: 700,
                  }}
                >
                  <strong>
                    {translations.listingDetails.timeConfirm.daysCount}
                  </strong>
                  <span>
                    {rentalNights}{" "}
                    {rentalNights === 1
                      ? translations.listingDetails.timeConfirm.extraDayAlert
                          .day
                      : translations.listingDetails.timeConfirm.extraDayAlert
                          .days}
                    {showTimeDiffAlert && (
                      <span style={{ color: "#F59E0B", marginLeft: 4 }}>
                        +1{" "}
                        {
                          translations.listingDetails.timeConfirm.extraDayAlert
                            .day
                        }
                      </span>
                    )}
                  </span>
                </div>
              </div>
              {/* ALERT */}
              {showTimeDiffAlert && (
                <div
                  style={{
                    marginTop: 12,
                    padding: 12,
                    background: "#FFF7E6",
                    border: "1px solid #F4E0B2",
                    borderRadius: 8,
                    display: "flex",
                    alignItems: "start",
                    gap: 8,
                  }}
                >
                  <i
                    className="bx bx-info-circle"
                    style={{
                      color: "#F59E0B",
                      fontSize: 20,
                      flexShrink: 0,
                      marginTop: 2,
                    }}
                  />
                  <div
                    style={{ fontSize: 14, color: "#92400E", lineHeight: 1.4 }}
                  >
                    <strong>Attention :</strong>{" "}
                    {
                      translations.listingDetails.timeConfirm.extraDayAlert
                        .description
                    }
                    <strong>
                      {
                        translations.listingDetails.timeConfirm.extraDayAlert
                          .desc2
                      }
                    </strong>
                  </div>
                </div>
              )}
            </>
          )}
        </Modal.Body>

        <Modal.Footer>
          {!hasBothDates ? (
            // ---------------- NO DATES -> one close button that scrolls to in-page date picker ----------------
            <button
              className="btn btn-primary"
              onClick={() => {
                setShowTimeConfirm(false);
                // smooth scroll to in-page date box and open pickup calendar
                dateTimeBoxRef.current?.scrollIntoView({
                  behavior: "smooth",
                  block: "center",
                });
                setTimeout(() => pickupCalRef.current?.show?.(), 250);
              }}
            >
              {translations.listingDetails.timeConfirm.btnClose}
            </button>
          ) : (
            <>
              <button
                className="btn btn-primary"
                onClick={() => {
                  setShowTimeConfirm(false);
                  // edit in-page controls (no big global search)
                  dateTimeBoxRef.current?.scrollIntoView({
                    behavior: "smooth",
                    block: "center",
                  });
                  setTimeout(() => {
                    if (autoFilledTimes) {
                      // open whichever time we auto-set first
                      if (!pickupTime) returnTimeRef.current?.focus?.();
                      else if (!returnTime) returnTimeRef.current?.focus?.();
                      else returnTimeRef.current?.focus?.();
                    } else {
                      returnTimeRef.current?.focus?.();
                    }
                  }, 250);
                }}
              >
                {translations.listingDetails.timeConfirm.btnEdit}
              </button>

              <button
                className="btn btn-secondary"
                onClick={() => {
                  setShowTimeConfirm(false);
                  if (!pendingCarId) return;
                  if (!isAuthenticated) {
                    resumeReserveRef.current = () =>
                      proceedReserve(pendingCarId);
                    setShowAuthModal(true);
                  } else {
                    proceedReserve(pendingCarId);
                  }
                }}
              >
                {translations.listingDetails.timeConfirm.btnContinue}
              </button>
            </>
          )}
        </Modal.Footer>
      </Modal>

      <Modal
        show={showAgencyRulesModal}
        onHide={() => setShowAgencyRulesModal(false)}
        centered
      >
        <Modal.Header closeButton>
          <Modal.Title>Règles de l’agence</Modal.Title>
        </Modal.Header>

        <Modal.Body>
          {agencyRuleStatements.length ? (
            <>
              <div className="rules-wrap">
                {/* brand color scope */}
                <style>{`
            .rules-wrap { --brand:#065A2B; }

            /* intro */
            .rules-intro{
              margin:0 0 10px;
              color:#5b6b66; /* muted against green theme */
              font-size:14px;
            }

            /* grid: 1 col mobile, 2 cols ≥ 576px */
            .rules-grid{
              display:grid;
              grid-template-columns:1fr;
              gap:12px 16px;
            }
            @media(min-width:576px){
              .rules-grid{ grid-template-columns:1fr 1fr; }
            }

            /* rule "card" */
            .rule-item{
              display:flex; align-items:flex-start;
              padding:12px 14px;
              border:1px solid #e7eee9;  /* greenish tint */
              border-left:4px solid var(--brand);
              border-radius:12px;
              background:#ffffff;
              box-shadow:0 1px 0 rgba(0,0,0,0.02);
              transition:transform .05s ease, background .15s ease;
            }
            .rule-item:hover{ background:#f7fbf8; }

            /* leading icon (brand) */
            .rule-icon{
              width:22px; height:22px; flex:0 0 22px;
              display:inline-flex; align-items:center; justify-content:center;
              border-radius:999px; margin-right:10px; margin-top:2px;
              background:rgba(6,90,43,0.1); color:var(--brand);
              font-size:12px; font-weight:700;
            }

            /* text area */
            .rule-text{ color:#0f172a; line-height:1.45; font-size:15px; }

            /* highlight numbers/units in brand color */
            .hl{
              background:rgba(6,90,43,0.08);
              color:var(--brand);
              padding:0 6px; border-radius:6px; font-weight:700; white-space:nowrap;
            }

            /* special accent for km pricing row */
            .rule-km{
              border-left-color:#0A7A3C; /* slightly brighter */
              background:linear-gradient(0deg, rgba(10,122,60,0.05), rgba(10,122,60,0.05)), #fff;
            }
            .rule-km .rule-icon{
              background:rgba(10,122,60,0.12); color:#0A7A3C;
            }

            /* subtle divider above footer */
            .rules-footnote{
              margin-top:12px; padding-top:10px;
              border-top:1px dashed #dfe7e3;
              color:#5b6b66; font-size:12.5px;
            }
          `}</style>

                <p className="rules-intro">
                  Merci de lire et respecter ces règles avant de confirmer votre
                  réservation.
                </p>

                <div className="rules-grid">
                  {agencyRuleStatements.map((t, i) => {
                    // brand-aware emphasis for numbers/units
                    const isKmLine = /km\/jour/i.test(t) || /MAD\/km/i.test(t);
                    const html = t
                      .replace(
                        /(\d+(?:[.,]\d+)?)\s*(km\/jour|km|MAD\/km|MAD)/gi,
                        '<strong class="hl">$1 $2</strong>'
                      )
                      .replace(
                        /MAD\s*\/\s*km/gi,
                        '<strong class="hl">MAD/km</strong>'
                      );

                    return (
                      <div
                        key={i}
                        className={`rule-item ${isKmLine ? "rule-km" : ""}`}
                      >
                        <span className="rule-icon" aria-hidden>
                          ✓
                        </span>
                        <span
                          className="rule-text"
                          dangerouslySetInnerHTML={{ __html: html }}
                        />
                      </div>
                    );
                  })}
                </div>

                <div className="rules-footnote">
                  Ces règles peuvent varier selon l’agence et le véhicule. En
                  poursuivant, vous acceptez l’ensemble des conditions.
                </div>
              </div>
            </>
          ) : (
            <p style={{ margin: 0, color: "#666" }}>
              Aucune règle supplémentaire.
            </p>
          )}
        </Modal.Body>

        <Modal.Footer>
          <button
            className="btn"
            style={{ background: "#065A2B", color: "#fff" }}
            onClick={() => setShowAgencyRulesModal(false)}
          >
            Fermer
          </button>
        </Modal.Footer>
      </Modal>

      {altParams && (
        <AvailableCarsModal
          open={altOpen}
          onClose={() => setAltOpen(false)}
          city={altParams.city}
          startDate={altParams.startDate}
          returnDate={altParams.returnDate}
          pickupTime={altParams.pickupTime}
          returnTime={altParams.returnTime}
          headline={
            translations?.listingDetails?.alternatives?.title ??
            "Other cars available"
          }
          subline={
            translations?.listingDetails?.alternatives?.subtitle
              ? translations.listingDetails.alternatives.subtitle.replace(
                  "{city}",
                  altParams.city
                )
              : `in ${altParams.city}`
          }
        />
      )}

      {/* Floating Reserve Button in Mobile */}
      {showFloatingButton && (
        <button
          className="floating-reserve-btn d-lg-none"
          onClick={() => {
            formRef.current?.scrollIntoView({
              behavior: "smooth",
              block: "center",
            });
          }}
          style={{
            position: "fixed",
            bottom: "75px",
            left: "50%",
            transform: "translateX(-50%)",
            width: "80%",
            backgroundColor: "#065a2b",
            color: "#fff",
            border: "none",
            borderRadius: "25px",
            padding: "14px 32px",
            fontSize: "16px",
            fontWeight: "600",
            zIndex: 1000,
            boxShadow: "0 4px 12px rgba(6, 90, 43, 0.3)",
            cursor: "pointer",
            transition: "all 0.3s ease",
            animation: "slideUp 0.3s ease",
          }}
          onMouseDown={(e) => {
            e.currentTarget.style.transform = "translateX(-50%) scale(0.95)";
          }}
          onMouseUp={(e) => {
            e.currentTarget.style.transform = "translateX(-50%) scale(1)";
          }}
        >
          {translations.listingDetails.ReservationSection.reserveButton}
        </button>
      )}

      <style>{`
        @keyframes slideUp {
          from {
            opacity: 0;
            transform: translateX(-50%) translateY(20px);
          }
          to {
            opacity: 1;
            transform: translateX(-50%) translateY(0);
          }
        }

        .floating-reserve-btn:active {
          transform: translateX(-50%) scale(0.95) !important;
        }

        @media (min-width: 992px) {
          .floating-reserve-btn {
            display: none !important;
          }
        }
      `}</style>
    </div>
  );
};

export default listingDetails;
