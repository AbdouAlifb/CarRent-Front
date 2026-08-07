import React, { useContext, useEffect, useState, useMemo, useRef } from "react";
import ImageWithBasePath from "../../core/data/img/ImageWithBasePath";
import { Link, useNavigate } from "react-router-dom";
import { all_routes } from "../router/all_routes";
import BASE_URL from "../../config";
import { ReservationContext } from "./ReservationContext";
import PaymentModal from "./PaymentModal";

import { useAuth } from "../../core/context/AuthContext";
import axios from "axios";
import axiosInstance from "../../core/services/axiosInstance";
import Select, { Props as SelectProps } from "react-select";
import { Calendar } from "primereact/calendar";
import { timeOptions, cities } from "../../core/data/dest_time/dest_time";
import {
  phoneCountries,
  detectDialCode,
  countryOptions,
  foldForSearch,
} from "../../core/data/phoneCountries";
import { useLanguage } from "../../core/context/LanguageContext";
import { useCurrency } from "../../core/context/CurrencyContext";
import { trackStd, readCookie } from "../../analytics/metaPixel";
import { computeRentalDays } from "../../core/utils/rentalDays";
import { getStoredToken, isTokenExpired } from "../../core/utils/jwt";
import AuthService from "../../core/services/authService";
import { redirectToLogin } from "../../core/services/sessionExpiry";
import {
  computeOnlineSplit,
  normalizeOnlinePaymentMode,
  previewPlatformFee,
  onSiteRemainderMad,
  refundPolicyPreview,
  vehiclePickupDateTime,
  resolvePaymentMethod,
  isOnlineCheckout,
} from "./paymentFlow";
import type {
  OnlinePaymentMode,
  ReservationQuote,
  RefundPolicyLine,
  CheckoutPaymentType,
} from "./paymentFlow";
import CardBrands from "./CardBrands";
import LeaveCheckoutDialog from "./LeaveCheckoutDialog";
import { useLeaveCheckoutGuard, leaveGuardStage } from "./useLeaveCheckoutGuard";
import "./booking-detail.css";


const BookingDetail = () => {
  const { translations } = useLanguage();
  const { fmtPrice, effectiveCurrency } = useCurrency();
  const routes = all_routes;
  const { reservationData, setReservationData } =
    useContext(ReservationContext);
  const { isAuthenticated, client } = useAuth();
  // The checkout no longer asks how to pay: what is charged online is fixed by
  // the platform's onlinePaymentMode, so the payment panel STATES it (a single
  // pre-selected card) instead of offering radios. That makes this a constant,
  // not state.
  //
  // Deliberately hardcoded rather than `defaultPaymentType()`: that helper
  // returns 'cash' when CASH_ON_DELIVERY_ENABLED is flipped back on, and with no
  // chooser left to change it every booking would silently become a cash one.
  // Restoring cash means restoring the radios too — re-introduce
  // `useState(defaultPaymentType)` and the two option cards at that point.
  const paymentType: CheckoutPaymentType = "card";
  const [isSubmitting, setIsSubmitting] = useState(false);
  // What the platform charges online (super_admin config: 'full' = the whole
  // total, 'commission_only' = just Cardnd's commission with the rest in cash at
  // the agency). Fetched from the public platform config — SAME field mobile
  // reads. Drives the announced amount, the pay button and the on-site notice.
  const [onlinePaymentMode, setOnlinePaymentMode] =
    useState<OnlinePaymentMode>("full");
  // Read-only pre-checkout quote (POST /api/reservations/quote) — the money
  // split Cardnd would apply to this booking. Only fetched under
  // 'commission_only', where the commission IS the amount charged. null = not
  // known yet, which blocks checkout rather than announcing a made-up amount
  // (mobile parity — see rentNow.tsx canSubmitPayment).
  const [quote, setQuote] = useState<ReservationQuote | null>(null);
  const [quoteLoading, setQuoteLoading] = useState(false);
  // Online-payment popup (Stripe Elements). Opened after the reservation is
  // created with a clientSecret instead of redirecting to a separate page.
  // The context survives a close (open:false keeps the rest): reopening pays
  // the SAME PaymentIntent instead of creating a duplicate reservation —
  // `payloadKey` invalidates the context when the booking itself changed.
  const [paymentModal, setPaymentModal] = useState<{
    open: boolean;
    reservationId?: string;
    clientSecret?: string;
    paymentIntentId?: string;
    amountOnline?: number;
    amountCurrency?: string;
    amountOnSite?: number;
    totalPrice?: number;
    startDate?: string;
    pickupTime?: string;
    carLabel?: string;
    payloadKey?: string;
  }>({ open: false });
  // The reservation exactly as the API returned it at creation. Survives the
  // payment popup so the success page can show the real reference and amounts
  // instead of re-deriving them from the form.
  const createdReservationRef = useRef<any>(null);
  const [deliveryFee, setDeliveryFee] = useState<number | null>(null);
  const [deliveryLocation, setDeliveryLocation] = useState("");
  const [showTimeDiffAlert, setShowTimeDiffAlert] = useState(false);
  const [showCityMismatchAlert, setShowCityMismatchAlert] = useState(false);
  const [phoneDialCode, setPhoneDialCode] = useState(() =>
    detectDialCode(reservationData.phoneNumber || "")
  );
  const [extraDayForTime, setExtraDayForTime] = useState(0);


  // const navigate = useNavigate();
  // ADD near other useState:
  const [errors, setErrors] = useState<{
    firstName?: string;
    lastName?: string;
    email?: string;
    country?: string;
    phoneNumber?: string;
    termsAccepted?: string;
    deliveryLocation?: string;
    driverLicenceAge?: string;
    city?: string;
  }>({});

  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [apiError, setApiError] = useState<string | null>(null);

  // ── Leaving the checkout ───────────────────────────────────────────────────
  // Guards the ways out of this page. `paidRef` is set the moment the payment
  // succeeds so the navigation to the success page is never intercepted by our
  // own dialog. See useLeaveCheckoutGuard for what each browser lets us do.
  const paidRef = useRef(false);
  const leaveStage = leaveGuardStage({
    // The reservation exists on the server, unpaid, the moment the popup has a
    // clientSecret to pay against.
    hasUnpaidReservation: Boolean(paymentModal.reservationId && paymentModal.clientSecret),
    isFormTouched: Object.keys(touched).length > 0,
    isPaid: paidRef.current,
  });
  const leaveGuard = useLeaveCheckoutGuard(leaveStage);
  const leaveCopy =
    leaveStage === "unpaid"
      ? translations.bookingDetails.leaveGuard.unpaid
      : translations.bookingDetails.leaveGuard.form;


    // 🔐 Coupon state
  const [couponCode, setCouponCode] = useState<string>("");
  const [couponInfo, setCouponInfo] = useState<null | {
    id?: string;
    code: string;
    label?: string;
    partnerName?: string;
    clientDiscountPct: number;
    partnerCommissionPct?: number;
    validFrom?: string;
    validUntil?: string;
  }>(null);
  const [couponChecking, setCouponChecking] = useState<boolean>(false);
  const [couponError, setCouponError] = useState<string | null>(null);
  const [couponOpen, setCouponOpen] = useState(false);

  // Car-details sheet: a bottom slider on mobile, a centered modal on desktop
  // (same markup, switched by CSS). Presentation only.
  const [carSheetOpen, setCarSheetOpen] = useState(false);
  useEffect(() => {
    if (!carSheetOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setCarSheetOpen(false);
    };
    document.addEventListener("keydown", onKey);
    // Lock the page behind the sheet, restoring whatever was there before
    // (never assume it was ""), so a nested modal can't leave the body stuck.
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previousOverflow;
    };
  }, [carSheetOpen]);

const fmtDate = (d?: Date | null) =>
  d ? d.toLocaleDateString('fr-MA', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '';
  // const MS = 24 * 60 * 60 * 1000;

  // const rentalDaysForPricingFront = (
  //   start: Date,
  //   end: Date,
  //   pickupTime: string,
  //   returnTime: string
  // ) => {
  //   const sm = Date.UTC(start.getFullYear(), start.getMonth(), start.getDate());
  //   const em = Date.UTC(end.getFullYear(), end.getMonth(), end.getDate());
  //   const base = Math.max(1, Math.floor((em - sm) / MS));

  //   const toMin = (t?: string) => {
  //     if (!t) return 0;
  //     const [h, m] = t.split(":").map(Number);
  //     return (h || 0) * 60 + (m || 0);
  //   };

  //   const extra = toMin(returnTime) - toMin(pickupTime) >= 60 ? 1 : 0;
  //   return base + extra;
  // };


  // Fetch deliveryPrice
useEffect(() => {
  const fetchDeliveryPrice = async () => {
    if (
      !reservationData.car?.agencyId ||
      !reservationData.startDate ||
      !reservationData.returnDate
    ) {
      return;
    }

    try {
      const { data } = await axios.get(
        `${BASE_URL}/api/agencies/${reservationData.car.agencyId}`
      );
      const price = Number(data.deliveryPrice) || 0;
      const enabled =
        data.deliveryEnabled === true || data.deliveryEnabled === "true";

      if (enabled) {
        setDeliveryFee(price);
      } else {
        setDeliveryFee(null);
      }

      // ❌ DO NOT touch reservationData.totalPrice here anymore
    } catch (err) {
      console.error("Failed to fetch delivery price:", err);
      setDeliveryFee(null);
    }
  };

  fetchDeliveryPrice();
}, [
  reservationData.car?.agencyId,
  reservationData.startDate,
  reservationData.returnDate,
]);

// Online-payment mode (public platform config — same endpoint AND same field
// mobile reads). Failure keeps the 'full' default, which is also the backend's
// default: the checkout then announces the full total.
useEffect(() => {
  let mounted = true;
  axios
    .get(`${BASE_URL}/api/config/platform`)
    .then((res) => {
      if (!mounted) return;
      setOnlinePaymentMode(normalizeOnlinePaymentMode(res.data?.onlinePaymentMode));
    })
    .catch((err) =>
      console.warn("Failed to fetch platform config:", err?.message)
    );
  return () => {
    mounted = false;
  };
}, []);

// Pre-checkout commission preview. Only fetched under 'commission_only', where
// the commission IS what Stripe charges — 'full' mode (the common case, and the
// default) needs no round-trip because the charge is just totalPrice.
// Refetches whenever anything the backend prices on changes. Coupons are NOT an
// input here (the endpoint takes none): the discount is re-derived from the
// quote's invariant agencyRevenue by previewPlatformFee.
//
// Deliberately plain axios with a hand-attached token rather than
// axiosInstance: that instance logs the client out and redirects to /login on
// any 401 — far too destructive for a best-effort price preview (same reasoning
// as mobile's rentNow.tsx quote fetch).
useEffect(() => {
  if (onlinePaymentMode !== "commission_only") {
    setQuote(null);
    setQuoteLoading(false);
    return;
  }
  const isBike = reservationData.vehicleType === "bike";
  const vehicleId = isBike
    ? reservationData.bike?._id
    : reservationData.car?._id;
  const rentalType = reservationData.rentalType;
  if (
    !vehicleId ||
    !reservationData.startDate ||
    !reservationData.returnDate ||
    !["pickup", "delivery"].includes(rentalType)
  ) {
    return;
  }

  let cancelled = false;
  const ymd = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
      d.getDate()
    ).padStart(2, "0")}`;

  const fetchQuote = async () => {
    setQuoteLoading(true);
    setQuote(null);
    try {
      const token = localStorage.getItem("jwt_token");
      const { data } = await axios.post(
        `${BASE_URL}/api/reservations/quote`,
        {
          ...(isBike
            ? { bike: vehicleId, vehicleType: "bike" }
            : { car: vehicleId }),
          startDate: ymd(reservationData.startDate),
          returnDate: ymd(reservationData.returnDate),
          pickupTime: reservationData.pickupTime || "12:00",
          returnTime: reservationData.returnTime || "12:00",
          rentalType,
        },
        { headers: token ? { Authorization: `Bearer ${token}` } : {} }
      );
      if (cancelled) return;
      if (data?.success && Number.isFinite(data.agencyRevenue)) {
        setQuote({
          totalPrice: Number(data.totalPrice),
          platformFee: Number(data.platformFee),
          agencyRevenue: Number(data.agencyRevenue),
        });
      }
    } catch (err: any) {
      // Best-effort: `quote` stays null, the checkout withholds the amount and
      // keeps the pay button disabled rather than announcing a wrong figure.
      console.warn("Failed to fetch reservation quote:", err?.message);
    } finally {
      if (!cancelled) setQuoteLoading(false);
    }
  };

  fetchQuote();
  return () => {
    cancelled = true;
  };
}, [
  onlinePaymentMode,
  reservationData.vehicleType,
  reservationData.car?._id,
  reservationData.bike?._id,
  reservationData.startDate,
  reservationData.returnDate,
  reservationData.pickupTime,
  reservationData.returnTime,
  reservationData.rentalType,
]);



  console.log("🚗 Car deliveryEnabled check:", {
    deliveryEnabled: reservationData.car?.deliveryEnabled,
    type: typeof reservationData.car?.deliveryEnabled,
    freeDelivery: reservationData.car?.freeDelivery,
    agencyId: reservationData.car?.agencyId,
    fullCar: reservationData.car,
    price: reservationData.car.deliveryFee,
  });

  // Calculate time difference and check for extra day charge
  useEffect(() => {
    if (!reservationData.pickupTime || !reservationData.returnTime) {
      setShowTimeDiffAlert(false);
      setExtraDayForTime(0);
      return;
    }

    const pickupHour = parseInt(reservationData.pickupTime.split(":")[0]);
    const pickupMin = parseInt(reservationData.pickupTime.split(":")[1]);
    const returnHour = parseInt(reservationData.returnTime.split(":")[0]);
    const returnMin = parseInt(reservationData.returnTime.split(":")[1]);

    const pickupMinutes = pickupHour * 60 + pickupMin;
    const returnMinutes = returnHour * 60 + returnMin;
    const timeDiff = returnMinutes - pickupMinutes;

    const hasExtraDay = timeDiff >= 120; // 2h grace (keep in sync with backend)
    setShowTimeDiffAlert(hasExtraDay);
    setExtraDayForTime(hasExtraDay ? 1 : 0);
  }, [reservationData.pickupTime, reservationData.returnTime]);

  // ADD utils:
  const digitsOnly = (s: string) => (s || "").replace(/\D/g, "");
  const localDigitsAfterCC = (full: string, dialCode: string) => {
    const d = digitsOnly(full);
    return d.startsWith(dialCode) ? d.slice(dialCode.length) : d;
  };

  // memorizing search params
  const formatDate = (d: Date) => d.toISOString().slice(0, 10);
  /** ?startDate=2025-08-10&returnDate=…&pickupTime=12:00&returnTime=… */
  const searchParams = useMemo(() => {
    if (!reservationData.startDate || !reservationData.returnDate) return "";
    return new URLSearchParams({
      startDate: formatDate(reservationData.startDate),
      returnDate: formatDate(reservationData.returnDate),
      pickupTime: reservationData.pickupTime || "12:00",
      returnTime: reservationData.returnTime || "12:00",
    }).toString();
  }, [
    reservationData.startDate,
    reservationData.returnDate,
    reservationData.pickupTime,
    reservationData.returnTime,
  ]);
  // edit search modal stats
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editModalError, setEditModalError] = useState<string | null>(null);

  /* local copies for the modal fields */
  const [editDate1, setEditDate1] = useState<Date | null>(null);
  const [editDate2, setEditDate2] = useState<Date | null>(null);
  const [editPickup, setEditPickup] = useState<string>("");
  const [editReturn, setEditReturn] = useState<string>("");

  const openEditModal = () => {
    setEditDate1(reservationData.startDate);
    setEditDate2(reservationData.returnDate);
    setEditPickup(reservationData.pickupTime || "12:00");
    setEditReturn(reservationData.returnTime || "12:00");
    setEditModalError(null);
    setEditModalOpen(true);
  };

  const closeEditModal = () => setEditModalOpen(false);
  //check availability in modal
  const checkCarAvailability = async (
    start: Date,
    end: Date,
    pickupT: string,
    returnT: string
  ) => {
    const startDate = start.toISOString().slice(0, 10); // YYYY-MM-DD
    const returnDate = end.toISOString().slice(0, 10);

    const { data } = await axios.get(
      `${BASE_URL}/api/client/cars/${reservationData.car._id}/check-availability`,
      {
        params: {
          startDate,
          returnDate,
          pickupTime: pickupT,
          returnTime: returnT,
        },
      }
    );

    return data?.available; // boolean
  };
  const returnCalRef = useRef<Calendar>(null);
  const returnTimeRef = useRef<SelectProps<string> | null>(null);

  /* whenever pickup-date or pickup-time changes, open the next control */
  // useEffect(() => {
  //   if (editDate1) {
  //     // slight delay so PrimeReact finishes its own close animation first
  //     setTimeout(() => returnCalRef.current?.show?.(), 0);
  //   }
  // }, [editDate1]);

  useEffect(() => {
    if (editPickup) {
      setTimeout(() => returnTimeRef.current?.focus?.(), 0);
    }
  }, [editPickup]);

  useEffect(() => {
    if (isAuthenticated && client) {
      setReservationData((prev) => ({
        ...prev,
        firstName: client.clientname || "",
        email: client.email || prev.email,
      }));
    }
  }, [isAuthenticated, client, setReservationData]);

  useEffect(() => {
    if (!reservationData.country) {
      setReservationData((prev) => ({
        ...prev,
        country: country[0],
      }));
    }
  }, [reservationData.country, setReservationData]);

  const validateFields = () => {
    const errs: typeof errors = {};
    const { firstName, lastName, email, country, city, termsAccepted, rentalType } =
      reservationData;

    if (!firstName) errs.firstName = translations.bookingDetails.validationMessages.driverNameRequired;
    if (!isAuthenticated && !lastName) errs.lastName = translations.bookingDetails.validationMessages.driverSurnameRequired;
    if (!email) errs.email = translations.bookingDetails.validationMessages.emailRequired;
    if (!country) errs.country = translations.bookingDetails.validationMessages.countryRequired;
    if (!city) errs.city = translations.bookingDetails.validationMessages.cityRequired;

    // PHONE: 9 digits after the selected dial code
    const cc = phoneDialCode;
    const local = localDigitsAfterCC(reservationData.phoneNumber || "", cc);
    if (!reservationData.phoneNumber) {
      errs.phoneNumber = "Required";
    } else if (local.length !== 9 && local.length !== 10) {
      errs.phoneNumber =
        translations.bookingDetails.validationMessages.phoneRequired;
    }

    if (rentalType === "delivery" && !deliveryLocation.trim()) {
      errs.deliveryLocation = translations.bookingDetails.toastMessages.deliveryAddressRequired;
    }

    if (!reservationData.driverLicenceAge) {
      errs.driverLicenceAge = translations.bookingDetails.validationMessages.driverLicenceAgeRequired;
    } else if (reservationData.driverLicenceAge === 'less_than_2_years') {
      errs.driverLicenceAge = translations.bookingDetails.billingInfo.driverLicenceAgeWarningBody;
    }

    if (!termsAccepted) errs.termsAccepted = translations.bookingDetails.validationMessages.termsRequired;

    setErrors(errs);

    if (Object.keys(errs).length) {
      // Mark every field as touched so all invalid fields highlight at once
      setTouched({
        firstName: true,
        lastName: true,
        email: true,
        country: true,
        phoneNumber: true,
        termsAccepted: true,
        deliveryLocation: true,
        driverLicenceAge: true,
        city: true,
      });
      // Scroll to the first highlighted field
      setTimeout(() => {
        const el = document.querySelector<HTMLElement>(".is-invalid, .terms-required-error");
        if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
      }, 50);
      return false;
    }
    return true;
  };

    // 🧮 Subtotals & coupon discount
// const carRental = reservationData.totalPrice || 0;

// const deliveryComponent =
//   reservationData.rentalType === "delivery" && deliveryFee
//     ? Number(deliveryFee)
//     : 0;

const rawSubtotal = reservationData.totalPrice || 0;

// Car part only (no delivery)
let baseRentalCarOnly = rawSubtotal;
if (
  reservationData.rentalType === "delivery" &&
  deliveryFee &&
  deliveryFee > 0
) {
  baseRentalCarOnly -= deliveryFee;
}

  // Discount is applied on base (without Cardnd 15% margin),
  // but we only see the price with 15%. With a fixed 15% margin,
  // netBase ≈ baseRentalCarOnly / 1.15 → discount = netBase * pct / 100
  // ⇒ discount = baseRentalCarOnly * pct / 115
  let couponDiscount = 0;
  if (couponInfo && baseRentalCarOnly > 0) {
    const pct = Number(couponInfo.clientDiscountPct || 0);
    if (pct > 0) {
      couponDiscount = (baseRentalCarOnly * pct) / 115;
    }
  }

  const finalSubtotal = Math.max(0, rawSubtotal - couponDiscount);

  // ───────── Online / on-site split announced to the client ─────────
  // Single source for the amount shown in the secure-payment block, the pay
  // button and the partial-payment notice. Under 'commission_only' it needs the
  // quote; until that lands `platformFeeMad` is null and the split falls back to
  // the full total — but `canSubmitPayment` blocks checkout meanwhile, so the
  // client never gets to pay against a placeholder figure.
  const platformFeeMad =
    onlinePaymentMode === "commission_only"
      ? previewPlatformFee(finalSubtotal, quote)
      : null;
  const onlineSplit = computeOnlineSplit(
    finalSubtotal,
    onlinePaymentMode,
    platformFeeMad
  );
  // Never let the client pay before we know the amount (mobile parity).
  const amountKnown =
    onlinePaymentMode !== "commission_only" || platformFeeMad != null;
  const canSubmitPayment = !isOnlineCheckout(paymentType) || amountKnown;


    const handleApplyCoupon = async () => {
    const trimmed = couponCode.trim();
    if (!trimmed) {
      setCouponError(
        translations.bookingDetails.coupon.messages.enterCode
      );
      setCouponInfo(null);
      return;
    }

    try {
      setCouponChecking(true);
      setCouponError(null);

      const { data } = await axios.get(`${BASE_URL}/api/coupons/check`, {
        params: { code: trimmed },
      });

      if (!data?.success || !data?.data) {
        const msg =
          data?.message ||
          translations.bookingDetails.coupon.messages.invalidGeneric;
        setCouponInfo(null);
        setCouponError(msg);
        // toast.error(msg);
        return;
      }

      const info = data.data;

      setCouponInfo({
        id: info.id || info._id,
        code: info.code,
        label: info.label,
        partnerName: info.partnerName,
        clientDiscountPct: info.clientDiscountPct,
        partnerCommissionPct: info.partnerCommissionPct,
        validFrom: info.validFrom,
        validUntil: info.validUntil,
      });

      setCouponCode(info.code); // normalized (uppercased) from backend

      // toast.success(
      //   translations.bookingDetails.coupon.messages.applied.replace(
      //     "{code}",
      //     info.code
      //   )
      // );
    } catch (err: any) {
      console.error("check coupon error", err);
      const msg =
        err?.response?.data?.message ||
        translations.bookingDetails.coupon.messages.invalidGeneric;
      setCouponInfo(null);
      setCouponError(msg);
      // toast.error(msg);
    } finally {
      setCouponChecking(false);
    }
  };


  const handleConfirmAndPay = async () => {
    {
      const days = computeRentalDays(
        reservationData.startDate,
        reservationData.returnDate,
        reservationData.pickupTime,
        reservationData.returnTime
      );
      const perDay = Number(reservationData.car?.pricePerDay) || 0;
      const delivery =
        reservationData.rentalType === "delivery"
          ? Number(deliveryFee || 0)
          : 0;
      const total = perDay * days + delivery;
      trackStd("InitiateCheckout", {
        value: total,
        currency: "MAD",
        num_items: 1,
        contents: [
          {
            id: reservationData.car?._id,
            quantity: days,
            item_price: perDay,
          },
        ],
      });
    }

    if (isSubmitting) return;
    setApiError(null);
    if (!validateFields()) return;
    // The amount to be charged isn't known yet (commission_only + quote still in
    // flight or failed) — creating the reservation here would open the Stripe
    // popup on a figure the checkout never announced.
    if (!canSubmitPayment) {
      setApiError(translations.bookingDetails.partialNotice.amountPending);
      return;
    }

      const payload = {
    ...reservationData,
    totalPrice: finalSubtotal,
    deliveryFee: reservationData.rentalType === 'delivery' ? (deliveryFee || 0) : 0,
  };

  setReservationData(payload);
   
  const resolvedClientId =
    (client as any)?.clientId || (client as any)?._id || (client as any)?.id || "";

  // A logged-in client whose token died between page load and submit must re-login
  // rather than have the booking go through detached from their account: the backend
  // falls back to the `client` field in the body, so the reservation would still be
  // created — just under a session the client can no longer act on. Guests (no token)
  // are untouched and keep checking out anonymously.
  const storedToken = getStoredToken();
  if (storedToken && isTokenExpired(storedToken)) {
    AuthService.logout();
    setApiError(
      "Votre session a expiré. Veuillez vous reconnecter pour finaliser votre réservation."
    );
    redirectToLogin(window.location.pathname + window.location.search);
    return;
  }

  if (!isOnlineCheckout(paymentType)) {
    try {
      setIsSubmitting(true);
      const cashResp = await createReservation(payload, resolvedClientId);
      const cashReservation = cashResp?.data?.data;
      setTimeout(() => {
        navigate(routes.bookingSuccess, {
          state: { reservation: cashReservation },
        });
      }, 900);
    } catch (err: any) {
      setIsSubmitting(false);
      setApiError(
        err.response?.data?.message ||
          translations.bookingDetails.toastMessages.reservationFailed
      );
    }
  } else {
    // Online payment: create the reservation (held at awaiting_payment), then
    // pay the online share with the clientSecret returned by the backend.
    // Fingerprint of everything that changes the money or the booking — if it
    // matches the stashed payment context, reopening pays the SAME intent.
    const payloadKey = JSON.stringify({
      vehicle:
        payload.vehicleType === "bike" ? payload.bike?._id : payload.car?._id,
      start: formatDateLocal(payload.startDate),
      end: formatDateLocal(payload.returnDate),
      pickupTime: payload.pickupTime,
      returnTime: payload.returnTime,
      total: payload.totalPrice,
      coupon: couponCode.trim().toUpperCase(),
      currency: effectiveCurrency,
      rentalType: payload.rentalType,
      deliveryLocation: payload.rentalType === "delivery" ? deliveryLocation : "",
    });

    // Same booking, same intent → just reopen the popup (no duplicate reservation).
    if (paymentModal.clientSecret && paymentModal.payloadKey === payloadKey) {
      setPaymentModal((m) => ({ ...m, open: true }));
      return;
    }
    // Booking changed since the previous attempt → the held reservation no
    // longer matches what the client wants: abandon it (cancels its intent
    // server-side; fire-and-forget, the 30-min sweep is the backstop).
    if (paymentModal.reservationId && paymentModal.clientSecret) {
      axiosInstance
        .patch(`/api/reservations/${paymentModal.reservationId}/abandon-payment`)
        .catch(() => {
          /* fire-and-forget — the 30-min server sweep is the backstop */
        });
    }

    try {
      setIsSubmitting(true);
      const resp = await createReservation(payload, resolvedClientId);
      const reservation = resp?.data?.data;
      const paymentInfo = resp?.data?.payment;

      // Coupon wiped the amount due → nothing to charge, straight to success.
      if (paymentInfo?.zeroFee) {
        navigate(routes.bookingSuccess, { state: { reservation } });
        return;
      }
      if (!paymentInfo?.clientSecret) {
        throw new Error("clientSecret manquant");
      }
      // The on-site cash remainder, read straight off the created reservation
      // (totalPrice − payment.chargedPortionMad) rather than recomputed here —
      // authoritative for every mode and every charge currency, and 0 when the
      // full total is charged online (the popup then hides the row).
      const onSiteMad = onSiteRemainderMad(reservation);
      // Keep the created reservation for the success page: it carries the real
      // _id (→ the CD- reference) and the money split, none of which exist on
      // the checkout form data in ReservationContext.
      createdReservationRef.current = reservation;

      // Open the payment popup instead of navigating to a separate page.
      setIsSubmitting(false);
      setPaymentModal({
        open: true,
        reservationId: reservation?._id,
        clientSecret: paymentInfo.clientSecret,
        paymentIntentId: paymentInfo.paymentIntentId,
        // What Stripe will actually charge — amount + currency from the intent.
        amountOnline: paymentInfo.amount,
        amountCurrency: paymentInfo.currency,
        amountOnSite: onSiteMad > 0 ? onSiteMad : undefined,
        totalPrice: reservation?.totalPrice,
        startDate: reservation?.startDate,
        pickupTime: reservation?.pickupTime,
        carLabel: [payload?.car?.brand, payload?.car?.subBrand].filter(Boolean).join(" "),
        payloadKey,
      });
    } catch (err: any) {
      setIsSubmitting(false);
      // 503 = selected currency temporarily unpriceable (RATE_UNAVAILABLE).
      if (err?.response?.status === 503) {
        setApiError(
          err.response?.data?.message ||
            "Devise temporairement indisponible, réessayez ou payez en MAD."
        );
        return;
      }
      setApiError(
        err.response?.data?.message ||
          translations.bookingDetails.toastMessages.reservationFailed
      );
    }
  }
  };

  const handleFirstNameChange = (value: string) => {
    setReservationData((prevData) => ({ ...prevData, firstName: value }));
    if (value) setErrors((prev) => ({ ...prev, firstName: undefined }));
  };

  const handleLastNameChange = (value: string) => {
    setReservationData((prevData) => ({ ...prevData, lastName: value }));
    if (value) setErrors((prev) => ({ ...prev, lastName: undefined }));
  };

  // const handleIdPassportChange = (value: string) => {
  //   setReservationData((prevData) => ({
  //     ...prevData,
  //     idPassportNumber: value,
  //   }));
  // };

  interface CountryOption {
    name: string;
    code: string;
  }

  const handleCountryChange = (value: CountryOption) => {
    setReservationData((prevData) => ({ ...prevData, country: value }));
    if (value) setErrors((prev) => ({ ...prev, country: undefined }));
  };

  const handleCityChange = (value: string) => {
    setReservationData((prev) => ({ ...prev, city: value }));
    if (value) setErrors((prev) => ({ ...prev, city: undefined }));
    const carCity = reservationData.car?.city || "";
    const displayCities: string[] = reservationData.car?.displayCities || [];
    const baseCity = (s: string) => s.split(" - ")[0].toLowerCase().trim();
    const allCarCities = [carCity, ...displayCities].map(baseCity).filter(Boolean);
    const match = allCarCities.some((c) => c === baseCity(value));
    setShowCityMismatchAlert(!!value && !match);
  };

  const handleEmailChange = (value: string) => {
    setReservationData((prevData) => ({ ...prevData, email: value }));
    if (value) setErrors((prev) => ({ ...prev, email: undefined }));
  };

  const handlePhoneNumberChange = (value: string) => {
    setReservationData((prevData) => ({ ...prevData, phoneNumber: value }));
    if (value) setErrors((prev) => ({ ...prev, phoneNumber: undefined }));
  };

  const handleTermsAcceptedChange = (value: boolean) => {
    setReservationData((prevData) => ({ ...prevData, termsAccepted: value }));
    if (value) setErrors((prev) => ({ ...prev, termsAccepted: undefined }));
  };


  const handleDriverLicenceAgeChange = (value: string) => {
    setReservationData(prev => ({ ...prev, driverLicenceAge: value }));
    if (value === 'less_than_2_years') {
      setErrors(prev => ({ ...prev, driverLicenceAge: translations.bookingDetails.billingInfo.driverLicenceAgeWarningBody }));
    } else {
      setErrors(prev => ({ ...prev, driverLicenceAge: undefined }));
    }
  };

  const formatDateLocal = (date: Date): string => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

  /* ══════════════════════════════════════════════════════════════════════
     Presentation-only derivations for the checkout layout.
     Nothing below decides money or eligibility — labels, image source, spec
     rows and the shared action bar. The money values come from `onlineSplit`
     / `finalSubtotal` computed above, unchanged.
     ══════════════════════════════════════════════════════════════════════ */

  const carTitle = [
    typeof reservationData.car?.brand === "object" && reservationData.car?.brand?.name
      ? reservationData.car.brand.name
      : reservationData.car?.brand,
    typeof reservationData.car?.subBrand === "object" &&
    reservationData.car?.subBrand?.name
      ? reservationData.car.subBrand.name
      : reservationData.car?.subBrand,
    reservationData.car?.registrationYear,
  ]
    .filter(Boolean)
    .join(" ");

  // Sub-brand art wins over the car's own photos (same precedence as before).
  const carImagePath =
    typeof reservationData.car?.subBrand === "object" &&
    reservationData.car?.subBrand?.images?.length
      ? reservationData.car.subBrand.images[0]
      : reservationData.car?.images?.length
      ? reservationData.car.images[0]
      : null;
  const carImageSrc = carImagePath ? `${BASE_URL}/api${carImagePath}` : null;

  // « Franchise » in the design = the vehicle's deposit. Absent/0 hides both
  // the summary row and the callout.
  const depositAmount = Number(reservationData.car?.deposit) || 0;

  const pickupPlace =
    reservationData.rentalType === "delivery"
      ? reservationData.deliveryLocation
      : reservationData.car?.location;
  const returnPlace =
    reservationData.rentalType === "delivery"
      ? reservationData.sameReturnLocation
        ? reservationData.deliveryLocation
        : reservationData.returnLocation
      : reservationData.sameReturnLocation
      ? reservationData.car?.location
      : reservationData.returnLocation;

  // Spec rows for the car sheet. Values are translated through the bundle so
  // the English locale doesn't show French enum labels (and vice versa); an
  // unmapped value falls back to the raw one rather than disappearing.
  const carSheetCopy = translations.bookingDetails.carSheet;
  const specValue = (map: Record<string, string> | undefined, raw?: string) =>
    (raw && map?.[raw]) || raw || "—";
  const carSpecs = [
    reservationData.car?.fuelType && {
      icon: "bx bx-gas-pump",
      label: carSheetCopy.fuel,
      value: specValue(carSheetCopy.fuelValues as Record<string, string>, reservationData.car.fuelType),
    },
    reservationData.car?.transmission && {
      icon: "bx bx-cog",
      label: carSheetCopy.transmission,
      value: specValue(
        carSheetCopy.transmissionValues as Record<string, string>,
        reservationData.car.transmission
      ),
    },
    reservationData.car?.seats && {
      icon: "bx bx-user",
      label: carSheetCopy.seats,
      value: String(reservationData.car.seats),
    },
    reservationData.car?.pricePerDay && {
      icon: "bx bx-purchase-tag",
      label: carSheetCopy.pricePerDay,
      value: fmtPrice(reservationData.car.pricePerDay),
    },
  ].filter(Boolean) as { icon: string; label: string; value: string }[];

  // react-select owns its own styling (emotion classes), so its look is set
  // here rather than in booking-detail.css — CSS would win on specificity and
  // then fight these objects. Values mirror the .bkd-field control tokens.
  const CTL_H = 46;
  const CTL_GREEN = "#065a2b";
  const CTL_LINE = "#e5e7eb";
  const CTL_RING = "0 0 0 3.5px rgba(6,90,43,.12)";
  const phoneSelectStyles = {
    menuPortal: (base: any) => ({ ...base, zIndex: 1060 }),
    // Was a fixed width with shrinking disabled, which meant a narrow field ate
    // the number input instead of the selector: at 177px (the old 3-column
    // layout on a 1280/1366 laptop) the input was left 65px and clipped digits.
    // A shrinkable basis lets the selector give ground first, and the input's
    // own min-width keeps it readable whatever the column does.
    container: (base: any) => ({ ...base, flex: "0 1 112px", minWidth: 84 }),
    control: (base: any, state: any) => ({
      ...base,
      minHeight: CTL_H,
      height: CTL_H,
      border: `1px solid ${state.isFocused ? CTL_GREEN : CTL_LINE}`,
      borderRadius: "10px 0 0 10px",
      boxShadow: state.isFocused ? CTL_RING : "none",
      fontSize: 14.5,
      cursor: "pointer",
      "&:hover": { borderColor: state.isFocused ? CTL_GREEN : "#d3d8de" },
    }),
    dropdownIndicator: (base: any) => ({ ...base, padding: "0 6px", color: "#6b7280" }),
    indicatorSeparator: () => ({ display: "none" }),
    singleValue: (base: any) => ({
      ...base,
      fontSize: 14.5,
      overflow: "visible",
      whiteSpace: "nowrap",
    }),
    valueContainer: (base: any) => ({
      ...base,
      padding: "0 6px 0 12px",
      flexWrap: "nowrap",
      overflow: "visible",
    }),
    menu: (base: any) => ({ ...base, borderRadius: 10, overflow: "hidden" }),
    option: (base: any, state: any) => ({
      ...base,
      fontSize: 13.5,
      backgroundColor: state.isSelected
        ? "#f0f7f3"
        : state.isFocused
        ? "#f7f8fa"
        : "#fff",
      color: "#111827",
    }),
  };
  const citySelectStyles = (invalid: boolean) => ({
    menuPortal: (base: any) => ({ ...base, zIndex: 1060 }),
    control: (base: any, state: any) => ({
      ...base,
      minHeight: CTL_H,
      border: `1px solid ${invalid ? "#dc2626" : state.isFocused ? CTL_GREEN : CTL_LINE}`,
      borderRadius: 10,
      boxShadow: state.isFocused
        ? invalid
          ? "0 0 0 3.5px rgba(220,38,38,.12)"
          : CTL_RING
        : "none",
      fontSize: 14.5,
      cursor: "pointer",
      "&:hover": {
        borderColor: invalid ? "#dc2626" : state.isFocused ? CTL_GREEN : "#d3d8de",
      },
    }),
    valueContainer: (base: any) => ({ ...base, padding: "0 12px" }),
    indicatorSeparator: () => ({ display: "none" }),
    dropdownIndicator: (base: any) => ({ ...base, color: "#6b7280" }),
    placeholder: (base: any) => ({ ...base, color: "#9ca3af", fontSize: 14.5 }),
    menu: (base: any) => ({ ...base, borderRadius: 10, overflow: "hidden" }),
    option: (base: any, state: any) => ({
      ...base,
      fontSize: 14,
      backgroundColor: state.isSelected
        ? "#f0f7f3"
        : state.isFocused
        ? "#f7f8fa"
        : "#fff",
      color: "#111827",
    }),
  });

  // The refund schedule this booking will be created under. Same engine the
  // backend applies (refundPolicyPreview mirrors evaluateVehicle); the pickup
  // instant is built from the SAME local Y-M-D string the payload sends, so the
  // dates shown are the ones the refund engine will actually use.
  const policyLines = useMemo(() => {
    if (!reservationData.startDate) return null;
    const d: Date = reservationData.startDate;
    const ymd = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
      d.getDate()
    ).padStart(2, "0")}`;
    return refundPolicyPreview(
      vehiclePickupDateTime(ymd, reservationData.pickupTime)
    );
  }, [reservationData.startDate, reservationData.pickupTime]);

  const refundCopy = translations.bookingDetails.refundPolicy;
  const fmtPolicyMoment = (d: Date) =>
    refundCopy.dateAtTime
      .replace(
        "{date}",
        d.toLocaleDateString("fr-MA", { day: "numeric", month: "long", year: "numeric" })
      )
      .replace(
        "{time}",
        d.toLocaleTimeString("fr-MA", { hour: "2-digit", minute: "2-digit" })
      );
  const policyLineText = (line: RefundPolicyLine) => {
    const until = line.until
      ? refundCopy.untilDate.replace("{date}", fmtPolicyMoment(line.until))
      : refundCopy.untilPickup;
    if (line.tier === "full") return refundCopy.full.replace("{until}", until);
    if (line.tier === "minus_commission")
      return refundCopy.minusCommission.replace("{until}", until);
    return refundCopy.half.replace("{until}", until);
  };
  // Caption under the CTA — only when there really is a free-cancellation
  // deadline to name.
  const freeCancelNote =
    policyLines && policyLines[0]?.tier === "full" && policyLines[0].until
      ? refundCopy.freeCancelNote.replace(
          "{date}",
          fmtPolicyMoment(policyLines[0].until)
        )
      : null;

  // One action bar, rendered twice: sticky in the payment column on desktop,
  // fixed at the bottom of the viewport on mobile (`compact`). Same handlers
  // and the same disabled rule in both, so they can never disagree.
  const renderActions = (compact: boolean) => (
    <>
      <div className="bkd-actions__row">
        <button
          type="button"
          className="bkd-btn bkd-btn--soft"
          onClick={() => setCarSheetOpen(true)}
        >
          <i className="bx bx-car" />
          {compact
            ? translations.bookingDetails.actions.details
            : translations.bookingDetails.actions.carDetails}
        </button>
        <button
          type="button"
          onClick={handleConfirmAndPay}
          className="bkd-btn bkd-btn--primary"
          disabled={isSubmitting || !canSubmitPayment}
          aria-busy={isSubmitting || quoteLoading}
        >
          {!isSubmitting && <i className="bx bx-lock-alt" />}
          {!isOnlineCheckout(paymentType)
            ? translations.bookingDetails.navigation.confirmBooking
            : isSubmitting
            ? translations.bookingDetails.toastMessages.processing
            : !amountKnown
            ? translations.bookingDetails.paymentPanel.calculating
            : finalSubtotal > 0
            ? translations.bookingDetails.navigation.payAmount.replace(
                "{amount}",
                fmtPrice(onlineSplit.onlineMad)
              )
            : translations.bookingDetails.navigation.continueBooking}
        </button>
      </div>
      {!compact && freeCancelNote && (
        <p className="bkd-actions__note">{freeCancelNote}</p>
      )}
    </>
  );

  const navigate = useNavigate();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    if (validateFields()) {
      setReservationData(prev => ({
      ...prev,
      totalPrice: Number(finalSubtotal.toFixed(2))
    }));

      handleConfirmAndPay();
    }
  };


  // Countries come from the shared `countryOptions` (core/data/phoneCountries),
  // Morocco first — the `reservationData.country` effect above defaults to
  // `country[0]`, so that order is load-bearing, not cosmetic. Each option keeps
  // the `{ name, code }` shape the rest of the page and the payload expect
  // (`fd.append("country", data.country?.name)`), so nothing downstream changes.
  const country = countryOptions;

  // Match the stored selection by name rather than by object identity: a country
  // restored from ReservationContext (or persisted before this list grew) is a
  // different object than the one in `countryOptions`, and `code` was absent
  // from some older shapes.
  const selectedCountry =
    countryOptions.find(
      (c) =>
        c.code === (reservationData.country as any)?.code ||
        c.name === (reservationData.country as any)?.name
    ) || null;

  // const handleLoginRedirect = () => {
  //   navigate("/authentication/login", { state: { from: location.pathname } });
  // };
  const createReservation = async (
    data: typeof reservationData,
    clientId = ""
  ) => {
    const fd = new FormData();

    // Support both car and bike reservations
    if (data.vehicleType === 'bike' && data.bike) {
      fd.append("bike", data.bike._id);
      fd.append("vehicleType", "bike");
    } else if (data.car) {
      fd.append("car", data.car._id);
      fd.append("vehicleType", "car");
    } else {
      throw new Error("No vehicle selected for reservation");
    }

    fd.append("client", clientId);
    fd.append("rentalType", data.rentalType);
    fd.append("sameReturnLocation", String(data.sameReturnLocation));
fd.append("startDate", formatDateLocal(data.startDate));
fd.append("returnDate", formatDateLocal(data.returnDate));
    const days = computeRentalDays(
      data.startDate,
      data.returnDate,
      data.pickupTime,
      data.returnTime
    );
    const vehicle = data.vehicleType === 'bike' ? data.bike : data.car;
    const perDay = Number(vehicle?.pricePerDay) || 0;
    // const delivery =
    //   data.rentalType === "delivery" && deliveryFee ? Number(deliveryFee) : 0;
   const finalPrice = data.totalPrice || 0;
fd.append("totalPrice", String(finalPrice.toFixed(2)));

    // fd.append("deliveryLocation", data.deliveryLocation || "");
    if (data.rentalType === "delivery" && deliveryLocation) {
      fd.append("deliveryLocation", deliveryLocation);
      fd.append("deliveryFee", String(deliveryFee));
    }
    fd.append("returnLocation", data.returnLocation || "");
    fd.append("pickupTime", data.pickupTime || "12:00");
    fd.append("returnTime", data.returnTime || "12:00");
    fd.append("firstName", data.firstName || "");
    fd.append("lastName", data.lastName || "");
    fd.append("country", data.country?.name || "");
    fd.append("city", data.city || "");
    fd.append("email", data.email || "");
    fd.append("phoneNumber", data.phoneNumber || "");
    fd.append("driverLicenceAge", data.driverLicenceAge || "");
    fd.append("termsAccepted", String(data.termsAccepted));
    // Payment method: 'card' → pay the online share now; 'cash' → cash on site.
    // resolvePaymentMethod is the only decider, so a stale 'cash' state can
    // never leak through while cash on delivery is disabled.
    fd.append("paymentMethod", resolvePaymentMethod(paymentType));
    // Charge currency (MAD/EUR/USD) — the backend converts with the FX margin
    // baked into the rate. Ignored on the cash path.
    if (isOnlineCheckout(paymentType)) {
      fd.append("currency", effectiveCurrency);
    }
    // Attach coupon code if present
    if (couponCode.trim()) {
      fd.append("couponCode", couponCode.trim().toUpperCase());
    }

    // return axios.post(`${BASE_URL}/api/reservations`, fd);
    const purchaseEventId =
      (crypto as any)?.randomUUID?.() || Math.random().toString(36).slice(2);
    const fbp = readCookie("_fbp") || "";
    const fbc = readCookie("_fbc") || "";
    const jwtToken = localStorage.getItem("jwt_token");
    const resp = await axios.post(`${BASE_URL}/api/reservations`, fd, {
      headers: {
        "X-Meta-Event-Id": purchaseEventId,
        "X-Meta-FBP": fbp,
        "X-Meta-FBC": fbc,
        ...(jwtToken ? { Authorization: `Bearer ${jwtToken}` } : {}),
      },
    });

    // Browser-side Purchase (same event_id). Uses values you already computed above.
    trackStd(
      "Purchase",
      {
value: Number(finalPrice) * 0.10,
        currency: "MAD",
        contents: [
          { id: data.car._id, quantity: days, item_price: perDay },
        ],
        num_items: 1,
      },
      purchaseEventId
    );

    return resp;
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

  return (
    <div>
      <div className="bkd-page">
        <div className="container">
          <div className="bkd-grid">
            {/* ═══════════ LEFT — vehicle + when/where ═══════════ */}
            <aside className="bkd-col bkd-col--side">
              <section className="bkd-card">
                <header className="bkd-card__head">
                  <span className="bkd-card__icon">
                    <i className="bx bx-car" />
                  </span>
                  <h2>{translations.bookingDetails.carDetails.title}</h2>
                </header>
                <div className="bkd-card__body bkd-car__body">
                  <h3 className="bkd-car__name">{carTitle}</h3>
                  {reservationData.car.city && (
                    <p className="bkd-car__city">
                      <i className="bx bx-map" />
                      {reservationData.car.city}
                    </p>
                  )}

                  {carImageSrc ? (
                    <span className="bkd-car__media">
                      <img src={carImageSrc} alt={reservationData.car.name} />
                    </span>
                  ) : (
                    <span className="bkd-car__media bkd-car__media--empty">
                      {translations.bookingDetails.noImage}
                    </span>
                  )}

                  <div className="bkd-car__cta">
                    <button
                      type="button"
                      className="bkd-btn bkd-btn--ghost bkd-btn--sm"
                      onClick={() => setCarSheetOpen(true)}
                    >
                      {translations.bookingDetails.carDetails.viewCarDetails}
                      <i className="bx bx-chevron-right" />
                    </button>
                  </div>
                </div>
              </section>

              <section className="bkd-card">
                <header className="bkd-card__head">
                  <span className="bkd-card__icon">
                    <i className="bx bx-map-pin" />
                  </span>
                  <h2>{translations.bookingDetails.locationTimeCard.title}</h2>
                  <div className="bkd-card__head-spacer" />
                  <button type="button" className="bkd-linkbtn" onClick={openEditModal}>
                    <i className="bx bx-edit-alt" />
                    {translations.bookingDetails.locationTimeCard.edit}
                  </button>
                </header>
                <div className="bkd-card__body">
                  {showTimeDiffAlert && (
                    <div className="bkd-note bkd-note--warn mb-3">
                      <i className="bx bx-info-circle" />
                      <div>
                        <strong>Attention :</strong>{" "}
                        {translations.listingDetails.timeConfirm.extraDayAlert.description}
                        <strong>
                          {translations.listingDetails.timeConfirm.extraDayAlert.desc2}
                        </strong>
                      </div>
                    </div>
                  )}

                  <div className="bkd-typepill">
                    <span className="bkd-typepill__label">
                      {translations.bookingDetails.locationTimeCard.rentalType}
                    </span>
                    <span className="bkd-typepill__value">
                      {reservationData.rentalType === "delivery"
                        ? translations.bookingDetails.locationTimeCard.delivery
                        : translations.bookingDetails.locationTimeCard.selfPickup}
                    </span>
                  </div>

                  <div className="bkd-legs">
                    {/* Pick-up leg */}
                    <div className="bkd-leg">
                      <span className="bkd-leg__tag">
                        {translations.bookingDetails.locationTimeCard.selfPickup}
                      </span>
                      {pickupPlace ? (
                        <div className="bkd-leg__place">
                          <i className="bx bx-map" />
                          <span>{pickupPlace}</span>
                        </div>
                      ) : (
                        <div className="bkd-leg__place">
                          <i className="bx bx-map" />
                          <span>
                            {reservationData.rentalType === "delivery"
                              ? translations.bookingDetails.locationTimeCard.deliveryLocationTime
                              : translations.bookingDetails.locationTimeCard.pickupLocationTime}
                          </span>
                        </div>
                      )}
                      <div className="bkd-leg__when">
                        <span>
                          <i className="bx bx-calendar-alt" />
                          {fmtDate(reservationData.startDate)}
                        </span>
                        <span>
                          <i className="bx bx-time-five" />
                          {reservationData.pickupTime ||
                            translations.bookingDetails.locationTimeCard.timeNotSet}
                        </span>
                      </div>
                    </div>

                    {/* Return leg */}
                    <div className="bkd-leg">
                      <span className="bkd-leg__tag">
                        {translations.bookingDetails.locationTimeCard.returnShort}
                      </span>
                      {returnPlace ? (
                        <div className="bkd-leg__place">
                          <i className="bx bx-map-pin" />
                          <span>{returnPlace}</span>
                        </div>
                      ) : (
                        <div className="bkd-leg__place">
                          <i className="bx bx-map-pin" />
                          <span>
                            {translations.bookingDetails.locationTimeCard.returnLocationTime}
                          </span>
                        </div>
                      )}
                      <div className="bkd-leg__when">
                        <span>
                          <i className="bx bx-calendar-alt" />
                          {fmtDate(reservationData.returnDate)}
                        </span>
                        <span>
                          <i className="bx bx-time-five" />
                          {reservationData.returnTime ||
                            translations.bookingDetails.locationTimeCard.timeNotSet}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </section>
            </aside>

            {/* ═══════════ MIDDLE — billing form ═══════════ */}
            <div className="bkd-col bkd-col--main">
              <form onSubmit={handleSubmit}>
                <section className="bkd-card">
                  <header className="bkd-card__head">
                    <span className="bkd-card__icon">
                      <i className="bx bx-receipt" />
                    </span>
                    <h2>{translations.bookingDetails.billingInfo.title}</h2>
                  </header>
                  <div className="bkd-card__body">
                    <div className="bkd-fields">
                      {/* First name */}
                      <div className="bkd-field">
                        <label className="bkd-label" htmlFor="bkd-firstName">
                          {translations.bookingDetails.billingInfo.driverFirstName}{" "}
                          <span className="bkd-req">*</span>
                        </label>
                        <input
                          id="bkd-firstName"
                          type="text"
                          className={`form-control ${touched.firstName && errors.firstName ? "is-invalid" : ""}`}
                          placeholder={translations.bookingDetails.placeholders.enterName}
                          value={reservationData.firstName}
                          onChange={(e) => handleFirstNameChange(e.target.value)}
                          onBlur={() => setTouched((t) => ({ ...t, firstName: true }))}
                          required
                        />
                        {touched.firstName && errors.firstName && (
                          <div className="invalid-feedback d-block">{errors.firstName}</div>
                        )}
                      </div>

                      {/* Last name */}
                      <div className="bkd-field">
                        <label className="bkd-label" htmlFor="bkd-lastName">
                          {translations.bookingDetails.billingInfo.driverLastName}{" "}
                          <span className="bkd-req">*</span>
                        </label>
                        <input
                          id="bkd-lastName"
                          type="text"
                          className={`form-control ${touched.lastName && errors.lastName ? "is-invalid" : ""}`}
                          placeholder={translations.bookingDetails.placeholders.enterLastName}
                          value={reservationData.lastName}
                          onChange={(e) => handleLastNameChange(e.target.value)}
                          onBlur={() => setTouched((t) => ({ ...t, lastName: true }))}
                        />
                        {touched.lastName && errors.lastName && (
                          <div className="invalid-feedback d-block">{errors.lastName}</div>
                        )}
                      </div>

                      {/* Phone */}
                      <div className="bkd-field">
                        <span className="bkd-label">
                          {translations.bookingDetails.billingInfo.contactPhone}{" "}
                          <span className="bkd-req">*</span>
                        </span>
                        <div className="bkd-phone">
                          <Select
                            classNamePrefix="bkd-select"
                            options={phoneCountries.map((c) => ({
                              value: c.iso,
                              dialCode: c.dialCode,
                              label: `${c.flag} +${c.dialCode}`,
                              name: c.name,
                            }))}
                            value={(() => {
                              const c = phoneCountries.find((c) => c.dialCode === phoneDialCode);
                              return c
                                ? {
                                    value: c.iso,
                                    dialCode: c.dialCode,
                                    label: `${c.flag} +${c.dialCode}`,
                                    name: c.name,
                                  }
                                : null;
                            })()}
                            onChange={(opt: any) => {
                              if (!opt) return;
                              const local = localDigitsAfterCC(
                                reservationData.phoneNumber || "",
                                phoneDialCode
                              );
                              setPhoneDialCode(opt.dialCode);
                              handlePhoneNumberChange(opt.dialCode + local);
                            }}
                            filterOption={(option: any, input: string) =>
                              option.data.name.toLowerCase().includes(input.toLowerCase()) ||
                              option.data.dialCode.includes(input.replace("+", ""))
                            }
                            menuPortalTarget={document.body}
                            menuPosition="fixed"
                            isSearchable
                            styles={phoneSelectStyles}
                          />
                          <input
                            type="tel"
                            className={`form-control ${touched.phoneNumber && errors.phoneNumber ? "is-invalid" : ""}`}
                            value={localDigitsAfterCC(
                              reservationData.phoneNumber || "",
                              phoneDialCode
                            )}
                            maxLength={10}
                            placeholder="612 345 678"
                            onChange={(e) => {
                              const local = digitsOnly(e.target.value).slice(0, 10);
                              handlePhoneNumberChange(phoneDialCode + local);
                            }}
                            onBlur={() => setTouched((t) => ({ ...t, phoneNumber: true }))}
                          />
                        </div>
                        {touched.phoneNumber && errors.phoneNumber && (
                          <div className="invalid-feedback d-block">{errors.phoneNumber}</div>
                        )}
                      </div>

                      {/* Email */}
                      <div className="bkd-field">
                        <label className="bkd-label" htmlFor="bkd-email">
                          {translations.bookingDetails.billingInfo.email}{" "}
                          <span className="bkd-req">*</span>
                        </label>
                        <input
                          id="bkd-email"
                          type="email"
                          required
                          pattern="^[^\s@]+@[^\s@]+\.[^\s@]+$"
                          className={`form-control ${touched.email && errors.email ? "is-invalid" : ""}`}
                          placeholder={translations.bookingDetails.placeholders.enterEmail}
                          value={reservationData.email}
                          onChange={(e) => handleEmailChange(e.target.value)}
                          onBlur={() => setTouched((t) => ({ ...t, email: true }))}
                        />
                        {touched.email && errors.email && (
                          <div className="invalid-feedback d-block">{errors.email}</div>
                        )}
                      </div>

                      {/* Country */}
                      <div className="bkd-field">
                        <span className="bkd-label">
                          {translations.bookingDetails.billingInfo.country}{" "}
                          <span className="bkd-req">*</span>
                        </span>
                        <Select
                          classNamePrefix="bkd-select"
                          options={country}
                          value={selectedCountry}
                          getOptionLabel={(o) => `${o.flag}  ${o.name}`}
                          getOptionValue={(o) => o.code}
                          onChange={(opt) => {
                            if (!opt) return;
                            // Same object shape as before: { name, code } (+flag).
                            handleCountryChange(opt);
                            setTouched((t) => ({ ...t, country: true }));
                          }}
                          onBlur={() => setTouched((t) => ({ ...t, country: true }))}
                          placeholder={translations.bookingDetails.placeholders.selectCountry}
                          // Accent- and case-insensitive, and matches the ISO code
                          // too: "emirats", "etats unis" and "US" all find their
                          // country.
                          filterOption={(option: any, input: string) => {
                            if (!input) return true;
                            const q = foldForSearch(input);
                            return (
                              foldForSearch(option.data.name).includes(q) ||
                              foldForSearch(option.data.code).startsWith(q)
                            );
                          }}
                          menuPortalTarget={document.body}
                          menuPosition="fixed"
                          isSearchable
                          styles={citySelectStyles(!!(touched.country && errors.country))}
                        />
                        {touched.country && errors.country && (
                          <div className="invalid-feedback d-block">{errors.country}</div>
                        )}
                      </div>

                      {/* Pickup city */}
                      <div className="bkd-field">
                        <span className="bkd-label">
                          {translations.bookingDetails.billingInfo.pickupCity}{" "}
                          <span className="bkd-req">*</span>
                        </span>
                        <Select
                          classNamePrefix="bkd-select"
                          className={touched.city && errors.city ? "bkd-select--invalid" : ""}
                          options={cities}
                          getOptionLabel={(o) => o.label}
                          getOptionValue={(o) => o.label}
                          value={cities.find((c) => c.label === reservationData.city) || null}
                          onChange={(opt) => {
                            if (opt) {
                              handleCityChange(opt.label);
                              setTouched((t) => ({ ...t, city: true }));
                            }
                          }}
                          onBlur={() => setTouched((t) => ({ ...t, city: true }))}
                          placeholder={translations.bookingDetails.placeholders.selectCity}
                          menuPortalTarget={document.body}
                          menuPosition="fixed"
                          styles={citySelectStyles(!!(touched.city && errors.city))}
                        />
                        {touched.city && errors.city && (
                          <div className="invalid-feedback d-block">{errors.city}</div>
                        )}
                      </div>

                      {/* City mismatch alert */}
                      {showCityMismatchAlert && (
                        <div className="bkd-field bkd-field--wide">
                          <div className="bkd-note bkd-note--warn">
                            <i className="bx bx-info-circle" />
                            <div>
                              <strong>
                                {translations.bookingDetails.cityMismatchAlert.title}
                              </strong>
                              <br />
                              {translations.bookingDetails.cityMismatchAlert.body}
                            </div>
                          </div>
                        </div>
                      )}

                      {/* Driver licence age */}
                      <div className="bkd-field bkd-field--wide">
                        <label className="bkd-label" htmlFor="bkd-licence">
                          {translations.bookingDetails.billingInfo.driverLicenceAge}{" "}
                          <span className="bkd-req">*</span>
                        </label>
                        <select
                          id="bkd-licence"
                          className={`form-control ${touched.driverLicenceAge && errors.driverLicenceAge ? "is-invalid" : ""}`}
                          value={reservationData.driverLicenceAge}
                          onChange={(e) => handleDriverLicenceAgeChange(e.target.value)}
                          onBlur={() => setTouched((t) => ({ ...t, driverLicenceAge: true }))}
                        >
                          <option value="">
                            {translations.bookingDetails.billingInfo.driverLicenceAgePlaceholder}
                          </option>
                          {(["less_than_2_years", "2_to_4_years", "5_years_plus"] as const).map(
                            (v) => (
                              <option key={v} value={v}>
                                {
                                  (
                                    translations.bookingDetails.billingInfo
                                      .driverLicenceAgeOptions as Record<string, string>
                                  )[v]
                                }
                              </option>
                            )
                          )}
                        </select>
                        {touched.driverLicenceAge && errors.driverLicenceAge && (
                          <div className="invalid-feedback d-block">
                            {errors.driverLicenceAge}
                          </div>
                        )}
                      </div>

                      {/* Terms */}
                      <div className="bkd-field bkd-field--wide">
                        <label
                          className={`bkd-terms ${touched.termsAccepted && errors.termsAccepted ? "bkd-terms--invalid" : ""}`}
                        >
                          <input
                            type="checkbox"
                            name="termsAccepted"
                            checked={reservationData.termsAccepted}
                            onChange={(e) => {
                              handleTermsAcceptedChange(e.target.checked);
                              if (!touched.termsAccepted)
                                setTouched((t) => ({ ...t, termsAccepted: true }));
                            }}
                            onBlur={() => setTouched((t) => ({ ...t, termsAccepted: true }))}
                          />
                          <span className="bkd-terms__text">
                            {translations.bookingDetails.billingInfo.termsAndConditions}{" "}
                            <Link to="/pages/terms-condition" target="_blank">
                              {translations.bookingDetails.billingInfo.generalTerms}
                            </Link>
                            .
                          </span>
                        </label>
                        {touched.termsAccepted && errors.termsAccepted && (
                          <div className="invalid-feedback d-block terms-required-error">
                            {errors.termsAccepted}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </section>

                {/* Rental type & delivery — not in the mockup but a live feature */}
                {deliveryFee !== null && (
                  <section className="bkd-card mt-3">
                    <header className="bkd-card__head">
                      <span className="bkd-card__icon">
                        <i className="bx bx-car" />
                      </span>
                      <h2>{translations.bookingDetails.rentalType?.title || "Rental Type"}</h2>
                    </header>
                    <div className="bkd-card__body">
                      <div className="bkd-options">
                        <label
                          className={`bkd-option ${reservationData.rentalType === "pickup" ? "bkd-option--on" : ""}`}
                        >
                          <input
                            type="radio"
                            name="rentalType"
                            value="pickup"
                            checked={reservationData.rentalType === "pickup"}
                            onChange={() => {
                              setReservationData((prev) => {
                                const currentTotal = prev.totalPrice || 0;
                                const currentDelivery =
                                  prev.rentalType === "delivery" && deliveryFee
                                    ? Number(deliveryFee)
                                    : 0;

                                // remove delivery part if we were in delivery mode
                                const newTotal = currentTotal - currentDelivery;

                                return {
                                  ...prev,
                                  rentalType: "pickup",
                                  totalPrice: Number(newTotal.toFixed(2)),
                                };
                              });
                              setDeliveryLocation("");
                            }}
                          />
                          <div>
                            <span className="bkd-option__title">
                              <i className="bx bx-store" />
                              {translations.bookingDetails.rentalType?.selfPickup ||
                                "Self Pickup"}
                            </span>
                            <p className="bkd-option__desc">
                              {translations.bookingDetails.rentalType?.selfPickupDesc ||
                                "Pick up the car from agency location"}
                            </p>
                          </div>
                        </label>

                        <label
                          className={`bkd-option ${reservationData.rentalType === "delivery" ? "bkd-option--on" : ""}`}
                        >
                          <input
                            type="radio"
                            name="rentalType"
                            value="delivery"
                            checked={reservationData.rentalType === "delivery"}
                            onChange={() => {
                              setReservationData((prev) => {
                                const baseTotal = prev.totalPrice || 0;
                                const fee = deliveryFee ? Number(deliveryFee) : 0;

                                // if we were already in delivery, don't double-add
                                const alreadyDelivery = prev.rentalType === "delivery";
                                const newTotal = alreadyDelivery ? baseTotal : baseTotal + fee;

                                return {
                                  ...prev,
                                  rentalType: "delivery",
                                  totalPrice: Number(newTotal.toFixed(2)),
                                };
                              });
                            }}
                          />
                          <div>
                            <span className="bkd-option__title">
                              <i className="bx bx-map-pin" />
                              {translations.bookingDetails.rentalType?.delivery || "Delivery"}
                            </span>
                            <p className="bkd-option__desc">
                              {translations.bookingDetails.rentalType?.deliveryDesc ||
                                "We deliver the car to your location"}
                            </p>
                          </div>
                        </label>
                      </div>

                      {reservationData.rentalType === "delivery" && (
                        <div className="bkd-field mt-3">
                          <label className="bkd-label" htmlFor="bkd-delivery">
                            {translations.bookingDetails.delivery?.address || "Delivery Address"}{" "}
                            <span className="bkd-req">*</span>
                          </label>
                          <input
                            id="bkd-delivery"
                            type="text"
                            className={`form-control ${touched.deliveryLocation && errors.deliveryLocation ? "is-invalid" : ""}`}
                            placeholder={
                              translations.bookingDetails.placeholders?.addressPlaceholder ||
                              "Enter delivery address"
                            }
                            value={deliveryLocation}
                            onChange={(e) => {
                              setDeliveryLocation(e.target.value);
                              if (e.target.value)
                                setErrors((prev) => ({ ...prev, deliveryLocation: undefined }));
                            }}
                            onBlur={() =>
                              setTouched((t) => ({ ...t, deliveryLocation: true }))
                            }
                          />
                          {touched.deliveryLocation && errors.deliveryLocation && (
                            <div className="invalid-feedback d-block">
                              {errors.deliveryLocation}
                            </div>
                          )}

                          <div className="bkd-note bkd-note--info mt-2">
                            <i className="bx bx-info-circle" />
                            <div>
                              <strong>
                                {translations.bookingDetails.delivery?.cityLimitNotice ||
                                  "Delivery Zone"}
                              </strong>
                              <div>
                                {translations.bookingDetails.delivery?.cityLimit ||
                                  "Delivery is limited to"}
                                : <strong>{reservationData.car.city}</strong>
                              </div>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  </section>
                )}
              </form>
            </div>

            {/* ═══════════ RIGHT — payment ═══════════ */}
            <aside className="bkd-col bkd-col--pay">
              <section className="bkd-card">
                <header className="bkd-card__head">
                  <span className="bkd-card__icon">
                    <i className="bx bx-shield-quarter" />
                  </span>
                  <h2>{translations.bookingDetails.paymentPanel.title}</h2>
                </header>
                <div className="bkd-pay__body">
                  {/* Coupon */}
                  <div className="bkd-coupon">
                    {!couponInfo && (
                      <button
                        type="button"
                        className="bkd-coupon__toggle"
                        onClick={() => setCouponOpen((o) => !o)}
                      >
                        <span>{translations.bookingDetails.coupon.label}</span>
                        <i className={`bx ${couponOpen ? "bx-chevron-up" : "bx-chevron-down"}`} />
                      </button>
                    )}

                    {(couponOpen || couponInfo) && (
                      <>
                        <div className="bkd-coupon__form">
                          <input
                            type="text"
                            className="form-control"
                            placeholder={translations.bookingDetails.coupon.placeholder}
                            value={couponCode}
                            onChange={(e) => {
                              setCouponCode(e.target.value.toUpperCase());
                              setCouponError(null);
                            }}
                          />
                          <button
                            type="button"
                            onClick={handleApplyCoupon}
                            disabled={couponChecking || !couponCode.trim()}
                            className="bkd-btn bkd-btn--primary bkd-btn--sm"
                          >
                            {couponChecking ? "..." : translations.bookingDetails.coupon.apply}
                          </button>
                        </div>

                        {couponError && !couponInfo && (
                          <div className="bkd-coupon__msg bkd-coupon__msg--err">
                            {couponError}
                          </div>
                        )}

                        {couponInfo && couponDiscount > 0 && (
                          <div className="bkd-coupon__msg bkd-coupon__msg--ok">
                            {translations.bookingDetails.coupon.appliedLabel
                              .replace("{code}", couponInfo.code)
                              .replace("{amount}", fmtPrice(couponDiscount))}
                          </div>
                        )}

                        {couponInfo && (
                          <div className="bkd-coupon__note">
                            {translations.bookingDetails.coupon.note}
                          </div>
                        )}
                      </>
                    )}
                  </div>

                  {/* Amounts */}
                  <div className="bkd-rows">
                    {showTimeDiffAlert && extraDayForTime > 0 && (
                      <div className="bkd-row">
                        <span className="bkd-row__k">
                          {translations.listingDetails.timeConfirm.extraDayAlert.title}
                        </span>
                        <span className="bkd-row__v">
                          {fmtPrice(reservationData.car.pricePerDay * extraDayForTime)}
                        </span>
                      </div>
                    )}

                    {reservationData.rentalType === "delivery" && (deliveryFee ?? 0) > 0 && (
                      <div className="bkd-row">
                        <span className="bkd-row__k">
                          {translations.bookingDetails.carDetails.deliveryFee}
                        </span>
                        <span className="bkd-row__v">{fmtPrice(deliveryFee ?? 0)}</span>
                      </div>
                    )}

                    {reservationData.rentalType === "delivery" && (deliveryFee ?? 0) === 0 && (
                      <div className="bkd-row bkd-row--credit">
                        <span className="bkd-row__k">
                          {translations.bookingDetails.carDetails.deliveryFee}
                        </span>
                        <span className="bkd-row__v">
                          {translations.bookingDetails.carDetails.freeDelivery}
                        </span>
                      </div>
                    )}

                    {couponInfo && couponDiscount > 0 && (
                      <div className="bkd-row bkd-row--credit">
                        <span className="bkd-row__k">
                          {translations.bookingDetails.coupon.discountLabel}
                        </span>
                        <span className="bkd-row__v">-{fmtPrice(couponDiscount)}</span>
                      </div>
                    )}

                    <div className="bkd-row bkd-row--total">
                      <span className="bkd-row__k">
                        {translations.bookingDetails.paymentPanel.totalLabel}
                      </span>
                      <span className="bkd-row__v">{fmtPrice(finalSubtotal)}</span>
                    </div>

                    {depositAmount > 0 && (
                      <div className="bkd-row bkd-row--deposit">
                        <span className="bkd-row__k">
                          {translations.listingDetails?.deposit}
                          <i className="bx bx-info-circle" />
                        </span>
                        <span className="bkd-row__v">{fmtPrice(depositAmount)}</span>
                      </div>
                    )}
                  </div>

                  {/* Franchise / deposit callout */}
                  {depositAmount > 0 && (
                    <div className="bkd-franchise">
                      <i className="bx bx-shield" />
                      <div>
                        <div className="bkd-franchise__t">
                          {translations.listingDetails?.deposit} : {fmtPrice(depositAmount)}
                        </div>
                        <p className="bkd-franchise__d">
                          {translations.listingDetails?.depositNotice}
                        </p>
                      </div>
                    </div>
                  )}

                  {/* The single, pre-selected payment method. There is no choice
                      to make: what is charged online is fixed by the platform's
                      onlinePaymentMode, so this states it rather than asking. */}
                  <div className="bkd-method">
                    <div className="bkd-method__head">
                      <span className="bkd-method__dot" aria-hidden="true" />
                      <span className="bkd-method__title">
                        {onlinePaymentMode === "commission_only"
                          ? translations.bookingDetails.paymentPanel.reserveNowTitle
                          : translations.bookingDetails.paymentPanel.payNowTitle}
                      </span>
                    </div>

                    {amountKnown ? (
                      <p className="bkd-method__amount">
                        {translations.bookingDetails.paymentPanel.todayAmount.replace(
                          "{amount}",
                          fmtPrice(onlineSplit.onlineMad)
                        )}
                      </p>
                    ) : (
                      <p className="bkd-method__amount bkd-method__amount--pending">
                        {quoteLoading
                          ? translations.bookingDetails.partialNotice.loading
                          : translations.bookingDetails.partialNotice.amountPending}
                      </p>
                    )}

                    {amountKnown && onlineSplit.onSiteMad > 0 && (
                      <p className="bkd-method__line">
                        {translations.bookingDetails.partialNotice.description
                          .replace("{amount}", fmtPrice(onlineSplit.onlineMad))
                          .replace("{remaining}", fmtPrice(onlineSplit.onSiteMad))}
                      </p>
                    )}
                  </div>

                  {/* Refund schedule this booking is created under — same engine
                      the backend will apply (paymentFlow.refundPolicyPreview). */}
                  {policyLines && policyLines.length > 0 && (
                    <div className="bkd-note bkd-note--warn mt-3">
                      <i className="bx bx-info-circle" />
                      <ul>
                        {policyLines.map((line, i) => (
                          <li key={i}>{policyLineText(line)}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* Reassurance — hold, release, security */}
                  <ul className="bkd-points">
                    <li>
                      <i className="bx bx-shield-quarter" />
                      <div>
                        <strong>{translations.bookingDetails.securePayment.holdTitle}</strong>
                        <span>{translations.bookingDetails.securePayment.holdText}</span>
                      </div>
                    </li>
                    <li>
                      <i className="bx bx-refresh" />
                      <div>
                        <strong>{translations.bookingDetails.securePayment.releaseTitle}</strong>
                        <span>{translations.bookingDetails.securePayment.releaseText}</span>
                      </div>
                    </li>
                  </ul>

                  <div className="bkd-secure">
                    <div className="bkd-secure__row">
                      <i className="bx bx-lock-alt" />
                      <div>
                        <div className="bkd-secure__t">
                          {translations.bookingDetails.securePayment.secureTitle}
                        </div>
                        <p className="bkd-secure__d">
                          {translations.bookingDetails.securePayment.secureText}
                        </p>
                      </div>
                    </div>
                    <div className="bkd-secure__brands">
                      <CardBrands />
                      <span className="bkd-secure__stripe">
                        {translations.bookingDetails.securePayment.poweredByStripe}
                      </span>
                    </div>
                  </div>
                </div>
              </section>

              {/* API error banner */}
              {apiError && (
                <div className="bkd-note bkd-note--error" role="alert">
                  <i className="bx bx-error-circle" />
                  <span>{apiError}</span>
                </div>
              )}

              {/* Sticky desktop action bar */}
              <div className="bkd-actions">{renderActions(false)}</div>
            </aside>
          </div>
        </div>

        {/* Fixed mobile action bar */}
        <div className="bkd-mobilebar">{renderActions(true)}</div>

        {/* Car details sheet (mobile) / modal (desktop) */}
        {carSheetOpen && (
          <div
            className="bkd-sheet__backdrop"
            role="dialog"
            aria-modal="true"
            aria-label={translations.bookingDetails.carDetails.title}
            onClick={() => setCarSheetOpen(false)}
          >
            <div className="bkd-sheet" onClick={(e) => e.stopPropagation()}>
              <div className="bkd-sheet__grip" />
              <div className="bkd-sheet__head">
                <div>
                  <h3 className="bkd-sheet__title">{carTitle}</h3>
                  {reservationData.car.city && (
                    <p className="bkd-car__city">
                      <i className="bx bx-map" />
                      {reservationData.car.city}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  className="bkd-sheet__close"
                  onClick={() => setCarSheetOpen(false)}
                  aria-label={translations.bookingDetails.editModal.cancel}
                >
                  <i className="bx bx-x" />
                </button>
              </div>
              <div className="bkd-sheet__body">
                {carImageSrc ? (
                  <span className="bkd-car__media">
                    <img src={carImageSrc} alt={reservationData.car.name} />
                  </span>
                ) : (
                  <span className="bkd-car__media bkd-car__media--empty">
                    {translations.bookingDetails.noImage}
                  </span>
                )}

                <div className="bkd-specs">
                  {carSpecs.map((s) => (
                    <div className="bkd-specs__row" key={s.label}>
                      <span className="bkd-specs__k">
                        <i className={s.icon} />
                        {s.label}
                      </span>
                      <span className="bkd-specs__v">{s.value}</span>
                    </div>
                  ))}
                </div>
              </div>
              <div className="bkd-sheet__foot">
                <Link
                  to={`${routes.listingDetails}/${reservationData.car._id}?${searchParams}`}
                  className="bkd-btn bkd-btn--soft"
                >
                  {translations.bookingDetails.carSheet.viewFullPage}
                  <i className="bx bx-chevron-right" />
                </Link>
              </div>
            </div>
          </div>
        )}
      </div>
      {/* ───── Online payment popup (Stripe) ───── */}
      <PaymentModal
        open={paymentModal.open}
        clientSecret={paymentModal.clientSecret}
        paymentIntentId={paymentModal.paymentIntentId}
        amountOnline={paymentModal.amountOnline}
        amountCurrency={paymentModal.amountCurrency}
        amountOnSite={paymentModal.amountOnSite}
        totalPrice={paymentModal.totalPrice}
        startDate={paymentModal.startDate}
        pickupTime={paymentModal.pickupTime}
        carLabel={paymentModal.carLabel}
        holdUntilConfirmation
        // Close ≠ abandon: keep the context so reopening pays the SAME intent
        // (the reservation stays awaiting_payment; the 30-min server sweep
        // abandons it if the client never comes back).
        //
        // Dismissing the card form is the sharpest "quit without paying"
        // moment there is, so it asks first. requestLeave returns true only
        // when there is nothing to guard.
        onClose={() => {
          if (leaveGuard.requestLeave("paymentModal")) {
            setPaymentModal((m) => ({ ...m, open: false }));
          }
        }}
        onPaid={() => {
          // Disarm BEFORE navigating, or the guard would challenge the client
          // on their way to the success page.
          paidRef.current = true;
          setPaymentModal({ open: false });
          navigate(routes.bookingSuccess, {
            state: { reservation: createdReservationRef.current },
          });
        }}
      />

      {/* ───── "Leave without paying?" confirmation ───── */}
      <LeaveCheckoutDialog
        open={leaveGuard.pending !== null}
        stage={leaveStage}
        copy={leaveCopy}
        onStay={leaveGuard.stay}
        onLeave={() => {
          const intent = leaveGuard.leave();
          // Back navigates away on its own inside the hook; dismissing the
          // popup only closes the popup — the client stays on the checkout
          // with the reservation intact and can reopen it.
          if (intent === "paymentModal") {
            setPaymentModal((m) => ({ ...m, open: false }));
          }
        }}
      />

      {/* ───── Location / Time edit modal ───── */}
      {editModalOpen && (
        <div
          className="modal fade show"
          style={{ display: "block", background: "rgba(0,0,0,0.4)" }}
        >
          <div className="modal-dialog modal-lg modal-dialog-centered">
            <div className="modal-content">
              <div className="modal-header">
                <h5 className="modal-title">
                  {" "}
                  {translations.bookingDetails.editModal.title}
                </h5>
                <button
                  type="button"
                  className="btn-close"
                  onClick={closeEditModal}
                />
              </div>

              <div className="modal-body">
                {/* reuse your existing form layout (simplified) */}
                <form
                  onSubmit={async (e) => {
  e.preventDefault();

  if (!editDate1 || !editDate2 || editDate1 > editDate2) return;

  const ok = await checkCarAvailability(
    editDate1,
    editDate2,
    editPickup || "12:00",
    editReturn || "12:00"
  );

  if (!ok) {
    setEditModalError(translations.bookingDetails.toastMessages.carNotAvailable);
    return;
  }
  setEditModalError(null);

  setReservationData((prev) => {
    // 1) current car-only total (remove delivery if active)
    const currentTotal = prev.totalPrice || 0;
    const deliveryPart =
      prev.rentalType === "delivery" && deliveryFee ? Number(deliveryFee) : 0;
    const prevCarOnly = Math.max(0, currentTotal - deliveryPart);

    // 2) current rental days (dates + 2h extra-day grace) — shared helper
    const prevTotalDays = computeRentalDays(
      prev.startDate, prev.returnDate, prev.pickupTime, prev.returnTime
    );

    const effectivePerDay =
      prevTotalDays > 0 ? prevCarOnly / prevTotalDays : 0;

    // 3) new rental days with edited dates / times — shared helper
    const newTotalDays = computeRentalDays(
      editDate1, editDate2, editPickup, editReturn
    );

    // For bikes with pricingTiers, re-apply the correct tier for the new duration
    const vehicle = prev.vehicleType === 'bike' ? prev.bike : prev.car;
    const tiers: { days: number; pricePerDay: number }[] | undefined = (vehicle as any)?.pricingTiers;
    let newCarOnlyTotal: number;
    if (tiers?.length && newTotalDays > 0) {
      const applicable = tiers.filter(t => t.days <= newTotalDays);
      const tier = applicable.length
        ? applicable.reduce((best, t) => t.days > best.days ? t : best)
        : tiers.reduce((best, t) => t.days < best.days ? t : best); // fallback: cheapest day tier
      newCarOnlyTotal = tier.pricePerDay * newTotalDays;
    } else {
      newCarOnlyTotal = effectivePerDay * newTotalDays;
    }
    const newTotal = newCarOnlyTotal + deliveryPart;

    return {
      ...prev,
      startDate: editDate1,
      returnDate: editDate2,
      pickupTime: editPickup,
      returnTime: editReturn,
      totalPrice: Number(newTotal.toFixed(2)),
    };
  });

  setEditModalOpen(false);
}}

                >
                  {/* === dates & times === */}
                  <div className="row mb-3">
                    {/* Pick-up date */}
                    <div className="col-md-6">
                      <label className="form-label fw-semibold small">
                        {translations.bookingDetails.editModal.pickupDate}
                      </label>
                      <Calendar
                        value={editDate1}
                        onChange={(e) => {
                          setEditDate1(e.value);

                          /* → only after the user picks a date … */
                          setTimeout(() => returnCalRef.current?.show?.(), 0); // show next cal
                        }}
                        minDate={new Date()}
                        appendTo={document.body}
                        className="form-control"
                        baseZIndex={1300}
                      />
                    </div>

                    {/* Return date */}
                    <div className="col-md-6">
                      <label className="form-label fw-semibold small">
                        {translations.bookingDetails.editModal.returnDate}
                      </label>
                      <Calendar
                        ref={returnCalRef}
                        value={editDate2}
                        onChange={(e) => setEditDate2(e.value)}
                        minDate={editDate1 || new Date()}
                        appendTo={document.body} /* ✚ */
                        className="form-control"
                        style={{ width: "100%" }}
                        baseZIndex={1300}
                      />
                    </div>

                    {/* Pick-up time */}
                    <div className="col-md-6 mt-3">
                      <label className="form-label fw-semibold small">
                        {translations.bookingDetails.editModal.pickupTime}
                      </label>
                      <Select
                        options={getAvailableTimeOptions(editDate1)}
                        value={timeOptions.find((o) => o.value === editPickup)}
                        onChange={(o) => setEditPickup(o!.value)}
                        menuPortalTarget={document.body}
                        menuPosition="fixed"
                        styles={{
                          menuPortal: (base) => ({ ...base, zIndex: 1060 }),
                        }}
                      />
                    </div>

                    {/* Return time */}
                    <div className="col-md-6 mt-3">
                      <label className="form-label fw-semibold small">
                        {translations.bookingDetails.editModal.returnTime}
                      </label>
                      <Select
                        ref={returnTimeRef as any}
                        options={getAvailableTimeOptions(editDate2)}
                        value={timeOptions.find((o) => o.value === editReturn)}
                        onChange={(o) => setEditReturn(o!.value)}
                        menuPortalTarget={document.body}
                        menuPosition="fixed"
                        styles={{
                          menuPortal: (base) => ({ ...base, zIndex: 1060 }),
                        }}
                      />
                    </div>
                  </div>

                  {editModalError && (
                    <div className="alert alert-danger d-flex align-items-center gap-2 mb-3" role="alert" style={{ borderRadius: 10 }}>
                      <i className="bx bx-error-circle fs-5" />
                      <span>{editModalError}</span>
                    </div>
                  )}
                  <div className="d-flex justify-content-end gap-2">
                    <button
                      type="button"
                      className="btn btn-outline-secondary"
                      onClick={closeEditModal}
                    >
                      {translations.bookingDetails.editModal.cancel}
                    </button>
                    <button type="submit" className="btn btn-success">
                      {translations.bookingDetails.editModal.saveChanges}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          </div>
        </div>
      )}


      <div
        className="modal new-modal multi-step fade"
        id="sign_in_modal"
        data-keyboard="false"
        data-backdrop="static"
      >
        <div className="modal-dialog modal-dialog-centered">
          <div className="modal-content">
            <div className="modal-body">
              <div className="login-wrapper">
                <div className="loginbox">
                  <div className="login-auth">
                    <div className="login-auth-wrap">
                      <h1>Sign In</h1>
                      <p className="account-subtitle">
                        We&apos;ll send a confirmation code to your email.
                      </p>
                      <form>
                        <div className="input-block">
                          <label className="form-label">
                            Email <span className="text-danger">*</span>
                          </label>
                          <input
                            type="email"
                            className="form-control"
                            placeholder="Enter email"
                          />
                        </div>
                        <div className="input-block">
                          <label className="form-label">
                            Password <span className="text-danger">*</span>
                          </label>
                          <div className="pass-group">
                            <input
                              type="password"
                              className="form-control pass-input"
                              placeholder="............."
                            />
                            <span className="fas fa-eye-slash toggle-password" />
                          </div>
                        </div>
                        <div className="input-block text-end">
                          <Link
                            className="forgot-link"
                            to={routes.forgotPassword}
                          >
                            Forgot Password ?
                          </Link>
                        </div>
                        <div className="input-block m-0">
                          <label className="custom_check d-inline-flex">
                            <span>Remember me</span>
                            <input type="checkbox" name="remeber" />
                            <span className="checkmark" />
                          </label>
                        </div>
                        <Link
                          to={routes.homeOne}
                          className="btn btn-outline-light w-100 btn-size mt-1"
                        >
                          Sign In
                        </Link>
                        <div className="login-or">
                          <span className="or-line" />
                          <span className="span-or-log">
                            Or, log in with your email
                          </span>
                        </div>
                        {/* Social Login */}
                        <div className="social-login">
                          <Link
                            to="#"
                            className="d-flex align-items-center justify-content-center input-block btn google-login w-100"
                          >
                            <span>
                              <ImageWithBasePath
                                src="assets/img/icons/google.svg"
                                className="img-fluid"
                                alt="Google"
                              />
                            </span>
                            Log in with Google
                          </Link>
                        </div>
                        <div className="social-login">
                          <Link
                            to="#"
                            className="d-flex align-items-center justify-content-center input-block btn google-login w-100"
                          >
                            <span>
                              <ImageWithBasePath
                                src="assets/img/icons/facebook.svg"
                                className="img-fluid"
                                alt="Facebook"
                              />
                            </span>
                            Log in with Facebook
                          </Link>
                        </div>
                        {/* /Social Login */}
                        <div className="text-center dont-have">
                          Don&apos;t have an account ?{" "}
                          <Link to={routes.register}>Sign Up</Link>
                        </div>
                      </form>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
      {isSubmitting && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(255,255,255,0.92)",
            zIndex: 9999,
            display: "grid",
            placeItems: "center",
            pointerEvents: "all",
            backdropFilter: "blur(2px)",
          }}
          aria-live="polite"
          aria-busy="true"
          role="alert"
        >
          <div style={{ textAlign: "center", userSelect: "none" }}>
            <div className="cardnd-loader">
              <div className="road"></div>
              <div className="car">
                <i className="bx bx-car" />
                <div className="wheel left" />
                <div className="wheel right" />
              </div>
            </div>
            <div style={{ marginTop: 12, fontWeight: 700, color: "#176539" }}>
              {translations.bookingDetails.toastMessages.processing ||
                "Processing your booking…"}
            </div>
            <div style={{ fontSize: 12, color: "#666" }}>
              {translations.bookingDetails.toastMessages.pleaseWait ||
                "Please wait, do not close the page."}
            </div>
          </div>
          <style>{`
        .cardnd-loader { position: relative; width: 280px; height: 80px; }
        .road {
         position: absolute; left: 0; right: 0; bottom: 10px; height: 4px;
          background: linear-gradient(90deg, #bcd9c7 30%, #176539 30% 35%, #bcd9c7 35% 65%, #176539 65% 70%, #bcd9c7 70%);
          background-size: 160px 4px; animation: roadMove 1.2s linear infinite;
          border-radius: 2px;
        }
        .car {
          position: absolute; left: 0; bottom: 18px; font-size: 28px; color: #176539;
          animation: carDrive 1.6s ease-in-out infinite;
          filter: drop-shadow(0 6px 10px rgba(0,0,0,0.15));
        }
        .wheel {
          position: absolute; bottom: -6px; width: 10px; height: 10px; background: #222; border-radius: 50%;
         animation: wheelSpin 0.6s linear infinite;
       }
        .wheel.left { left: 4px; }
        .wheel.right { right: -4px; }
        @keyframes roadMove { to { background-position-x: -160px; } }
        @keyframes carDrive {
          0%,100% { transform: translateX(0) translateY(0); }
          50%     { transform: translateX(140px) translateY(-2px); }
       }
        @keyframes wheelSpin { to { transform: rotate(360deg); } }
      `}</style>
        </div>
      )}

      <style>{`
  .rental-type-options {
    display: flex;
    gap: 16px;
    margin-bottom: 16px;
  }
  
  .rental-option-card {
    flex: 1;
    border: 1px solid #e6e6e6;
    padding: 16px;
    cursor: pointer;
    transition: all 0.3s ease;
    position: relative;
  }
  
  .rental-option-card input[type="radio"] {
    position: absolute;
    opacity: 0;
  }
  
  .rental-option-card input[type="radio"]:checked + .option-content {
    border-color: #176539;
  }
  
  .rental-option-card:has(input:checked) {
    border-color: #176539;
    background-color: #f0f7f3;
  }
  
  .option-content {
    display: flex;
    align-items: flex-start;
    gap: 12px;
  }
  
  .option-content i {
    fontSize: 24px;
    color: #176539;
    marginTop: 4px;
  }
  
  .option-content h6 {
    margin: 0;
    fontWeight: 600;
    fontSize: 16px;
  }
  
  .option-content p {
    margin: 4px 0 0;
    fontSize: 13px;
    color: #666;
  }
  
  @media (max-width: 768px) {
    .rental-type-options {
      flex-direction: column;
    }
  }
`}</style>
    </div>
  );
};

export default BookingDetail;