import React, { useContext, useEffect, useState, useMemo, useRef } from "react";
import ImageWithBasePath from "../../core/data/img/ImageWithBasePath";
import { Dropdown } from "primereact/dropdown";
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
import { phoneCountries, detectDialCode } from "../../core/data/phoneCountries";
import { useLanguage } from "../../core/context/LanguageContext";
import { useCurrency } from "../../core/context/CurrencyContext";
import { trackStd, readCookie } from "../../analytics/metaPixel";
import { computeRentalDays } from "../../core/utils/rentalDays";
import {
  computeOnlineSplit,
  CASH_ON_DELIVERY_ENABLED,
  defaultPaymentType,
  resolvePaymentMethod,
  isOnlineCheckout,
} from "./paymentFlow";
import CardBrands from "./CardBrands";


const BookingDetail = () => {
  const { translations } = useLanguage();
  const { fmtPrice, effectiveCurrency } = useCurrency();
  const routes = all_routes;
  const { reservationData, setReservationData } =
    useContext(ReservationContext);
  const { isAuthenticated, client } = useAuth();
  // 'card' or 'cash' — forced to 'card' while CASH_ON_DELIVERY_ENABLED is off.
  const [paymentType, setPaymentType] = useState(defaultPaymentType);
  const [isSubmitting, setIsSubmitting] = useState(false);
  // Share of the total charged online (super_admin config, 100 = full total).
  // Fetched from the public platform config — used for the pre-payment notice
  // and the on-site remainder shown in the popup.
  const [onlinePaymentPercent, setOnlinePaymentPercent] = useState(100);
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

// Online-payment percent (public platform config — same source as mobile).
// Failure keeps the 100% default: the popup then simply shows the full total.
useEffect(() => {
  let mounted = true;
  axios
    .get(`${BASE_URL}/api/config/platform`)
    .then((res) => {
      if (!mounted) return;
      const pct = Number(res.data?.onlinePaymentPercent);
      if (Number.isFinite(pct) && pct >= 1 && pct <= 100) {
        setOnlinePaymentPercent(pct);
      }
    })
    .catch((err) =>
      console.warn("Failed to fetch platform config:", err?.message)
    );
  return () => {
    mounted = false;
  };
}, []);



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

  const cardDisabled = false; // online payment (commission) is now enabled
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

      const payload = {
    ...reservationData,
    totalPrice: finalSubtotal,
    deliveryFee: reservationData.rentalType === 'delivery' ? (deliveryFee || 0) : 0,
  };

  setReservationData(payload);
   
  const resolvedClientId =
    (client as any)?.clientId || (client as any)?._id || (client as any)?.id || "";

  if (!isOnlineCheckout(paymentType)) {
    try {
      setIsSubmitting(true);
      await createReservation(payload, resolvedClientId);
      setTimeout(() => {
        navigate(routes.bookingSuccess);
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
        navigate(routes.bookingSuccess);
        return;
      }
      if (!paymentInfo?.clientSecret) {
        throw new Error("clientSecret manquant");
      }
      // The on-site cash remainder under the partial online-payment percent
      // (0 when the full total is charged online — the popup hides the row).
      const { onSiteMad } = computeOnlineSplit(
        Number(reservation?.totalPrice) || 0,
        onlinePaymentPercent
      );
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


  const country = [
    { name: translations.bookingDetails.countries.morocco, code: "MA" },
    { name: translations.bookingDetails.countries.france, code: "FR" },
    { name: translations.bookingDetails.countries.spain, code: "ES" },
  ];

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
      <div className="booking-new-module">
        <div className="container">
          {/* <div className="booking-wizard-head">
            <div className="row align-items-center">
              <div className="col-xl-4 col-lg-3">
                <div className="booking-head-title">
                  <h4>Reserve Your Car</h4>
                  <p>Complete the following steps</p>
                </div>
              </div>
              <div className="col-xl-8 col-lg-9">
                <div className="booking-wizard-lists">
                  <ul>
                    <li className="active activated">
                      <span>
                        <ImageWithBasePath
                          src="assets/img/icons/booking-head-icon-01.svg"
                          alt="Booking Icon"
                        />
                      </span>
                      <h6>Location &amp; Time</h6>
                    </li>
                    <li className="active">
                      <span>
                        <ImageWithBasePath
                          src="assets/img/icons/booking-head-icon-03.svg"
                          alt="Booking Icon"
                        />
                      </span>
                      <h6>Detail</h6>
                    </li>
                    <li>
                      <span>
                        <ImageWithBasePath
                          src="assets/img/icons/booking-head-icon-04.svg"
                          alt="Booking Icon"
                        />
                      </span>
                      <h6>Checkout</h6>
                    </li>
                    <li>
                      <span>
                        <ImageWithBasePath
                          src="assets/img/icons/booking-head-icon-05.svg"
                          alt="Booking Icon"
                        />
                      </span>
                      <h6>Booking Confirmed</h6>
                    </li>
                  </ul>
                </div>
              </div>
            </div>
          </div> */}
          <div className="booking-detail-info">
            <div className="row">
              <div className="col-lg-4 theiaStickySidebar">
                <div className="booking-sidebar">
                  <div className="booking-sidebar-card">
                    <div className="booking-sidebar-head">
                      <h5>{translations.bookingDetails.carDetails.title}</h5>
                    </div>
                    <div className="booking-sidebar-body">
                      {/* ───── booking-car-detail – revamped layout ───── */}
                      <div
                        className="booking-car-detail"
                        style={{
                          display: "flex",
                          flexDirection: "column",
                          alignItems: "center",
                          textAlign: "center",
                          gap: 8,
                        }}
                      >
                        {/* name & city */}
                        <div>
                          <h5 style={{ margin: 0, color: "#111" }}>
                            {typeof reservationData.car.brand === 'object' && reservationData.car.brand?.name
                              ? reservationData.car.brand.name
                              : reservationData.car.brand}{" "}
                            {typeof reservationData.car.subBrand === 'object' && reservationData.car.subBrand?.name
                              ? reservationData.car.subBrand.name
                              : reservationData.car.subBrand}{" "}
                            {reservationData.car.registrationYear}
                          </h5>
                          <p
                            style={{
                              margin: "2px 0 0",
                              fontSize: 14,
                              color: "#666",
                            }}
                          >
                            {reservationData.car.city}
                          </p>
                        </div>

                        {/* full-width image */}
                        <span
                          style={{
                            display: "block",
                            width: "100%",
                            maxWidth: 340,
                            aspectRatio: "16 / 9",
                            borderRadius: 10,
                            overflow: "hidden",
                            background: "#f8f9fa",
                            position: "relative",
                          }}
                        >
                          {typeof reservationData.car.subBrand === 'object' && reservationData.car.subBrand?.images?.length ? (
                            <Link
                              to={`${routes.listingDetails}/${reservationData.car._id}?${searchParams}`}
                              style={{ display: "block", position: "absolute", inset: 0 }}
                            >
                              <img
                                src={`${BASE_URL}/api${reservationData.car.subBrand.images[0]}`}
                                alt={reservationData.car.name}
                                style={{
                                  width: "100%",
                                  height: "100%",
                                  objectFit: "contain",
                                  objectPosition: "center",
                                }}
                              />
                            </Link>
                          ) : reservationData.car.images?.length ? (
                            <Link
                              to={`${routes.listingDetails}/${reservationData.car._id}?${searchParams}`}
                              style={{ display: "block", position: "absolute", inset: 0 }}
                            >
                              <img
                                src={`${BASE_URL}/api${reservationData.car.images[0]}`}
                                alt={reservationData.car.name}
                                style={{
                                  width: "100%",
                                  height: "100%",
                                  objectFit: "contain",
                                  objectPosition: "center",
                                }}
                              />
                            </Link>
                          ) : (
                            <div
                              style={{
                                width: "100%",
                                height: "100%",
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                                background: "#f7f7f7",
                                color: "#999",
                                fontSize: 13,
                              }}
                            >
                              {translations.bookingDetails.noImage}
                            </div>
                          )}
                        </span>

                        {/* green "View Car Details" button */}
                        <Link
                          to={`${routes.listingDetails}/${reservationData.car._id}?${searchParams}`}
                          className="btn"
                          style={{
                            marginTop: 6,
                            backgroundColor: "#176539",
                            borderColor: "#176539",
                            color: "#fff",
                            padding: "6px 18px",
                            fontWeight: 600,
                            fontSize: 14,
                            borderRadius: 6,
                          }}
                        >
                          {translations.bookingDetails.carDetails.title}
                        </Link>
                      </div>

                      <div className="booking-vehicle-rates">
                        <ul>
                          {showTimeDiffAlert && extraDayForTime > 0 && (
                            <li>
                              <h6>
                                {
                                  translations.listingDetails.timeConfirm
                                    .extraDayAlert.title
                                }
                                <i
                                  className="bx bx-info-circle ms-1"
                                  style={{ fontSize: 14, color: "#F59E0B" }}
                                  title={
                                    translations.listingDetails.timeConfirm.note
                                  }
                                />
                              </h6>
                              <h5>
      {fmtPrice(reservationData.car.pricePerDay * extraDayForTime)}
    </h5>
                            </li>
                          )}

                          {/* Show delivery fee if applicable */}
                          {reservationData.rentalType === "delivery" &&
                            deliveryFee > 0 && (
                              <li>
                                <h6>
                                  {translations.bookingDetails.carDetails
                                    .deliveryFee || "Delivery Fee"}
                                </h6>
                                <h5>{fmtPrice(deliveryFee)}</h5>

                              </li>
                            )}

                          {/* Show free delivery badge if delivery is selected but fee is 0 */}
                          {reservationData.rentalType === "delivery" &&
                            deliveryFee === 0 && (
                              <li>
                                <h6>
                                  {translations.bookingDetails.carDetails
                                    .deliveryFee || "Delivery Fee"}
                                </h6>
                                <h5>
                                  <span
                                    style={{
                                      color: "#176539",
                                      fontWeight: 600,
                                      fontSize: 14,
                                    }}
                                  >
                                    {translations.bookingDetails.carDetails
                                      .freeDelivery || "FREE"}
                                  </span>
                                </h5>
                              </li>
                            )}
                          {/* Coupon — collapsed by default */}
                          <li style={{ flexDirection: "column", alignItems: "stretch", gap: 0 }}>
                            {/* toggle row — hidden once a coupon is applied */}
                            {!couponInfo && (
                              <button
                                type="button"
                                onClick={() => setCouponOpen(o => !o)}
                                style={{
                                  width: "100%",
                                  background: "none",
                                  border: "none",
                                  padding: 0,
                                  display: "flex",
                                  justifyContent: "space-between",
                                  alignItems: "center",
                                  cursor: "pointer",
                                  fontSize: 13,
                                  fontWeight: 600,
                                  color: "#176539",
                                }}
                              >
                                <span>{translations.bookingDetails.coupon.label}</span>
                                <i className={`bx ${couponOpen ? "bx-chevron-up" : "bx-chevron-down"}`} style={{ fontSize: 18 }} />
                              </button>
                            )}

                            {/* expandable input — also stays open when coupon is applied */}
                            {(couponOpen || couponInfo) && (
                              <div style={{ marginTop: 10, display: "flex", flexDirection: "column", gap: 6 }}>
                                <div style={{ display: "flex", gap: 8 }}>
                                  <input
                                    type="text"
                                    className="form-control form-control-sm"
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
                                    className="btn btn-sm"
                                    style={{ backgroundColor: "#176539", color: "#fff", fontWeight: 600, whiteSpace: "nowrap" }}
                                  >
                                    {couponChecking ? "..." : translations.bookingDetails.coupon.apply}
                                  </button>
                                </div>

                                {couponError && !couponInfo && (
                                  <div style={{ fontSize: 12, color: "#B91C1C" }}>{couponError}</div>
                                )}

                                {couponInfo && couponDiscount > 0 && (
                                  <div style={{ fontSize: 13, color: "#176539", fontWeight: 600 }}>
                                    {translations.bookingDetails.coupon.appliedLabel
                                      .replace("{code}", couponInfo.code)
                                      .replace("{amount}", fmtPrice(couponDiscount))}
                                  </div>
                                )}

                                {couponInfo && (
                                  <div style={{ fontSize: 11, color: "#6B7280" }}>
                                    {translations.bookingDetails.coupon.note}
                                  </div>
                                )}
                              </div>
                            )}
                          </li>

                          {/* Discount line (summary) */}
                          {couponInfo && couponDiscount > 0 && (
                            <li>
                              <h6>
                                {
                                  translations.bookingDetails.coupon
                                    .discountLabel
                                }
                              </h6>
                              <h5 style={{ color: "#176539" }}>
                                -{fmtPrice(couponDiscount)}
                              </h5>
                            </li>
                          )}

                          {/* Subtotal (after coupon if applied) */}
                          <li className="total-rate ">
                            <>
                              <h6>
                                {
                                  translations.bookingDetails.carDetails
                                    .subtotal
                                }
                              </h6>
                              <h5>
                                {fmtPrice(finalSubtotal)}
                              </h5>
                            </>
                          </li>

                          {/* Deposit — highlighted notice */}
                          {reservationData.car?.deposit > 0 && (
                            <li style={{ padding: "10px 15px" }}>
                              <div style={{
                                width: "100%",
                                background: "#f0f7f3",
                                border: "1px solid #b6dfc8",
                                borderRadius: 8,
                                padding: "10px 14px",
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "space-between",
                                gap: 8,
                              }}>
                                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                                  <i className="bx bx-shield" style={{ fontSize: 18, color: "#176539", flexShrink: 0 }} />
                                  <div>
                                    <div style={{ fontSize: 13, fontWeight: 700, color: "#176539" }}>
                                      {translations.listingDetails?.deposit}
                                    </div>
                                    <div style={{ fontSize: 11, color: "#2d7a50", marginTop: 1 }}>
                                      {translations.listingDetails?.depositNotice}
                                    </div>
                                  </div>
                                </div>
                                <div style={{ fontSize: 15, fontWeight: 700, color: "#176539", whiteSpace: "nowrap" }}>
                                  {fmtPrice(reservationData.car.deposit)}
                                </div>
                              </div>
                            </li>
                          )}
                          
                        </ul>
                      </div>
                    </div>
                  </div>
                  {/* ───── Location & Time card ───── */}
                  <div className="booking-sidebar-card">
                    {/* card header — matches booking-sidebar-head */}
                    <div className="booking-sidebar-head d-flex justify-content-between align-items-center">
                      <div className="d-flex align-items-center gap-2">
                        <i className="bx bx-map-pin" style={{ fontSize: 18, color: "#176539" }} />
                        <h5 style={{ margin: 0 }}>
                          {translations.bookingDetails.locationTimeCard.title}
                        </h5>
                      </div>
                      <button
                        type="button"
                        onClick={openEditModal}
                        className="d-flex align-items-center gap-1 p-0"
                        style={{
                          fontWeight: 600,
                          color: "#176539",
                          border: "none",
                          background: "transparent",
                          fontSize: 14,
                        }}
                      >
                        <i className="bx bx-edit-alt" />
                        {translations.bookingDetails.locationTimeCard.edit}
                      </button>
                    </div>
                    <div className="booking-sidebar-body">

                    {showTimeDiffAlert && (
                      <div
                        style={{
                          marginBottom: 14,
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
                          style={{
                            fontSize: 14,
                            color: "#92400E",
                            lineHeight: 1.4,
                          }}
                        >
                          <strong>Attention :</strong>{" "}
                          {
                            translations.listingDetails.timeConfirm
                              .extraDayAlert.description
                          }
                          <strong>
                            {
                              translations.listingDetails.timeConfirm
                                .extraDayAlert.desc2
                            }
                          </strong>
                        </div>
                      </div>
                    )}

                    {/* rental type badge row */}
                    <div className="d-flex justify-content-between align-items-center mb-3">
                      <span style={{ fontSize: 14, fontWeight: 600, color: "#333" }}>
                        {translations.bookingDetails.locationTimeCard.rentalType}
                      </span>
                      <span style={{
                        padding: "3px 12px",
                        fontSize: 13,
                        borderRadius: 20,
                        backgroundColor: "#f0f7f3",
                        color: "#176539",
                        fontWeight: 600,
                      }}>
                        {reservationData.rentalType === "delivery"
                          ? translations.bookingDetails.locationTimeCard.delivery
                          : translations.bookingDetails.locationTimeCard.selfPickup}
                      </span>
                    </div>

                    {/* pickup / delivery row */}
                    <div className="d-flex gap-2 align-items-start mb-3">
                      <i className="bx bx-map" style={{ fontSize: 18, color: "#176539", marginTop: 2, flexShrink: 0 }} />
                      <div>
                        <div style={{ fontSize: 13, fontWeight: 700, color: "#333", marginBottom: 2 }}>
                          {reservationData.rentalType === "delivery"
                            ? translations.bookingDetails.locationTimeCard.deliveryLocationTime
                            : translations.bookingDetails.locationTimeCard.pickupLocationTime}
                        </div>
                        {(reservationData.rentalType === "delivery"
                          ? reservationData.deliveryLocation
                          : reservationData.car.location) && (
                          <div style={{ fontSize: 13, color: "#555", marginBottom: 2 }}>
                            {reservationData.rentalType === "delivery"
                              ? reservationData.deliveryLocation
                              : reservationData.car.location}
                          </div>
                        )}
                        <div style={{ fontSize: 13, color: "#176539", fontWeight: 600 }}>
                          <i className="bx bx-calendar-alt me-1" style={{ fontSize: 13 }} />
                          {fmtDate(reservationData.startDate)}
                          <i className="bx bx-time-five ms-2 me-1" style={{ fontSize: 13 }} />
                          {reservationData.pickupTime || translations.bookingDetails.locationTimeCard.timeNotSet}
                        </div>
                      </div>
                    </div>

                    {/* return row */}
                    <div className="d-flex gap-2 align-items-start">
                      <i className="bx bx-map-pin" style={{ fontSize: 18, color: "#176539", marginTop: 2, flexShrink: 0 }} />
                      <div>
                        <div style={{ fontSize: 13, fontWeight: 700, color: "#333", marginBottom: 2 }}>
                          {translations.bookingDetails.locationTimeCard.returnLocationTime}
                        </div>
                        {(reservationData.rentalType === "delivery"
                          ? (reservationData.sameReturnLocation ? reservationData.deliveryLocation : reservationData.returnLocation)
                          : (reservationData.sameReturnLocation ? reservationData.car.location : reservationData.returnLocation)) && (
                          <div style={{ fontSize: 13, color: "#555", marginBottom: 2 }}>
                            {reservationData.rentalType === "delivery"
                              ? (reservationData.sameReturnLocation ? reservationData.deliveryLocation : reservationData.returnLocation)
                              : (reservationData.sameReturnLocation ? reservationData.car.location : reservationData.returnLocation)}
                          </div>
                        )}
                        <div style={{ fontSize: 13, color: "#176539", fontWeight: 600 }}>
                          <i className="bx bx-calendar-alt me-1" style={{ fontSize: 13 }} />
                          {fmtDate(reservationData.returnDate)}
                          <i className="bx bx-time-five ms-2 me-1" style={{ fontSize: 13 }} />
                          {reservationData.returnTime || translations.bookingDetails.locationTimeCard.timeNotSet}
                        </div>
                      </div>
                    </div>
                    </div>{/* booking-sidebar-body */}
                  </div>{/* booking-sidebar-card */}
                </div>{/* booking-sidebar */}
              </div>{/* col-lg-4 */}
              <div className="col-lg-8">
                <div className="booking-information-main">
                  {/* reservation form starts */}
                  <form onSubmit={handleSubmit}>
                    <div className="booking-information-card">
                      <div className="booking-info-head justify-content-between">
                        <div className="d-flex align-items-center">
                          <span
                            style={{
                              display: "inline-flex", // keeps icon centred
                              alignItems: "center",
                              justifyContent: "center",
                              width: 32, // match your design
                              height: 32,
                              borderRadius: 6, // keep the rounded square
                              backgroundColor: "#176539", // ✅ green background
                              color: "#fff", // white icon stroke for contrast
                            }}
                          >
                            <i className="bx bx-add-to-queue" />
                          </span>

                          <h5>
                            {translations.bookingDetails.billingInfo.title}
                          </h5>
                        </div>
                        {/* {!isAuthenticated || !client ? (
                          <div className="d-flex align-items-center">
                            <h6>Returning customer?</h6>
                            <button
                              onClick={handleLoginRedirect}
                              className="btn btn-secondary ms-3"
                            >
                              <i className="bx bx-user me-2" />
                              Sign In
                            </button>
                          </div>
                        ) : null} */}
                      </div>
                      <div className="booking-info-body">
                        <div className="row">
                          {/* Driver's Name */}
                          <div className="col-md-4">
                            <div className="input-block">
                              <label className="form-label">
                                {
                                  translations.bookingDetails.billingInfo
                                    .driverFirstName
                                }{" "}
                                <span className="text-danger"> *</span>
                              </label>
                              <input
                                type="text"
                                className={`form-control ${touched.firstName && errors.firstName ? "is-invalid" : ""}`}
                                placeholder={
                                  translations.bookingDetails.placeholders
                                    .enterName
                                }
                                value={reservationData.firstName}
                                onChange={(e) =>
                                  handleFirstNameChange(e.target.value)
                                }
                                onBlur={() =>
                                  setTouched((t) => ({ ...t, firstName: true }))
                                } // ADD
                                required
                              />
                              {touched.firstName && errors.firstName && (
                                <div className="invalid-feedback d-block">
                                  {errors.firstName}
                                </div>
                              )}
                            </div>
                          </div>
                          {/* Driver's Surname */}
                          <div className="col-md-4">
                            <div className="input-block">
                              <label className="form-label">
                                {
                                  translations.bookingDetails.billingInfo
                                    .driverLastName
                                }{" "}
                                <span className="text-danger"> *</span>
                              </label>
                              <input
                                type="text"
                                className={`form-control ${touched.lastName && errors.lastName ? "is-invalid" : ""}`}
                                placeholder={
                                  translations.bookingDetails.placeholders
                                    .enterLastName
                                }
                                value={reservationData.lastName}
                                onChange={(e) =>
                                  handleLastNameChange(e.target.value)
                                }
                                onBlur={() =>
                                  setTouched((t) => ({ ...t, lastName: true }))
                                }
                              />
                              {touched.lastName && errors.lastName && (
                                <div className="invalid-feedback d-block">
                                  {errors.lastName}
                                </div>
                              )}
                            </div>
                          </div>

                          {/* Contact Phone Number */}
                          <div className="col-md-4">
                            <div className="input-block">
                              <label className="form-label">
                                {
                                  translations.bookingDetails.billingInfo
                                    .contactPhone
                                }{" "}
                                <span className="text-danger">*</span>
                              </label>

                              <div className="input-group" style={{ flexWrap: "nowrap" }}>
                                <Select
                                  options={phoneCountries.map((c) => ({
                                    value: c.iso,
                                    dialCode: c.dialCode,
                                    label: `${c.flag} +${c.dialCode}`,
                                    name: c.name,
                                  }))}
                                  value={(() => {
                                    const c = phoneCountries.find((c) => c.dialCode === phoneDialCode);
                                    return c ? { value: c.iso, dialCode: c.dialCode, label: `${c.flag} +${c.dialCode}`, name: c.name } : null;
                                  })()}
                                  onChange={(opt: any) => {
                                    if (!opt) return;
                                    const local = localDigitsAfterCC(reservationData.phoneNumber || "", phoneDialCode);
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
                                  styles={{
                                    menuPortal: (base: any) => ({ ...base, zIndex: 1060 }),
                                    container: (base: any) => ({ ...base, width: 105, flexShrink: 0 }),
                                    control: (base: any) => ({
                                      ...base,
                                      border: "1px solid #ced4da",
                                      borderRight: 0,
                                      borderRadius: "6px 0 0 6px",
                                      height: 40,
                                      minHeight: 40,
                                      fontSize: 14,
                                      boxShadow: "none",
                                      "&:hover": { borderColor: "#ced4da" },
                                      cursor: "pointer",
                                    }),
                                    dropdownIndicator: (base: any) => ({ ...base, padding: "0 4px" }),
                                    indicatorSeparator: () => ({ display: "none" }),
                                    singleValue: (base: any) => ({ ...base, fontSize: 14, overflow: "visible", whiteSpace: "nowrap" }),
                                    valueContainer: (base: any) => ({ ...base, padding: "0 4px", flexWrap: "nowrap", overflow: "visible" }),
                                    option: (base: any, state: any) => ({
                                      ...base,
                                      fontSize: 13,
                                      backgroundColor: state.isFocused ? "#f5f5f5" : "#fff",
                                      color: "#212529",
                                    }),
                                  }}
                                />
                                <input
                                  type="tel"
                                  className={`form-control ${touched.phoneNumber && errors.phoneNumber ? "is-invalid" : ""}`}
                                  style={{ borderRadius: "0 6px 6px 0", height: 40, fontSize: 14 }}
                                  value={localDigitsAfterCC(reservationData.phoneNumber || "", phoneDialCode)}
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
                                <div className="invalid-feedback d-block">
                                  {errors.phoneNumber}
                                </div>
                              )}
                            </div>
                          </div>

                          {/* Email  */}
                          <div className="col-md-4">
                            <div className="input-block">
                              <label className="form-label">
                                {translations.bookingDetails.billingInfo.email}{" "}
                                <span className="text-danger"> *</span>
                              </label>
                              <input
                                type="email"
                                required
                                pattern="^[^\s@]+@[^\s@]+\.[^\s@]+$"
                                className={`form-control ${touched.email && errors.email ? "is-invalid" : ""}`}
                                placeholder={
                                  translations.bookingDetails.placeholders
                                    .enterEmail
                                }
                                value={reservationData.email}
                                onChange={(e) =>
                                  handleEmailChange(e.target.value)
                                }
                                onBlur={() =>
                                  setTouched((t) => ({ ...t, email: true }))
                                }
                              />
                              {touched.email && errors.email && (
                                <div className="invalid-feedback d-block">
                                  {errors.email}
                                </div>
                              )}
                            </div>
                          </div>
                          {/* Country */}
                          <div className="col-md-4">
                            <div className="input-block">
                              <label className="form-label">
                                {
                                  translations.bookingDetails.billingInfo
                                    .country
                                }{" "}
                                <span className="text-danger"> *</span>
                              </label>
                              <Dropdown
                                value={reservationData.country}
                                onChange={(e) => {
                                  handleCountryChange(e.value);
                                }}
                                onBlur={() =>
                                  setTouched((t) => ({ ...t, country: true }))
                                } // ADD
                                options={country}
                                optionLabel="name"
                                placeholder={
                                  translations.bookingDetails.placeholders
                                    .selectCountry
                                }
                                className={`w-100 ${touched.country && errors.country ? "p-invalid" : ""}`}
                              />
                              {touched.country && errors.country && (
                                <div className="invalid-feedback d-block">
                                  {errors.country}
                                </div>
                              )}
                            </div>
                          </div>
                          {/* Pickup City */}
                          <div className="col-md-4">
                            <div className="input-block">
                              <label className="form-label">
                                {translations.bookingDetails.billingInfo.pickupCity}{" "}
                                <span className="text-danger"> *</span>
                              </label>
                              <Select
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
                                styles={{
                                  menuPortal: (base) => ({ ...base, zIndex: 1060 }),
                                  control: (base) => ({
                                    ...base,
                                    border: touched.city && errors.city ? "1px solid #dc3545" : "1px solid #ced4da",
                                    borderRadius: 6,
                                    minHeight: 40,
                                    fontSize: 14,
                                    boxShadow: "none",
                                    "&:hover": { borderColor: touched.city && errors.city ? "#dc3545" : "#000" },
                                  }),
                                  placeholder: (base) => ({ ...base, color: "#6c757d", fontSize: 14 }),
                                  option: (base, state) => ({
                                    ...base,
                                    fontSize: 14,
                                    backgroundColor: state.isFocused ? "#f5f5f5" : "#fff",
                                    color: "#212529",
                                  }),
                                }}
                              />
                              {touched.city && errors.city && (
                                <div className="invalid-feedback d-block">
                                  {errors.city}
                                </div>
                              )}
                            </div>
                          </div>
                          {/* City mismatch alert */}
                          {showCityMismatchAlert && (
                            <div className="col-md-12">
                              <div
                                style={{
                                  marginBottom: 14,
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
                                <div style={{ fontSize: 14, color: "#92400E", lineHeight: 1.4 }}>
                                  <strong>{translations.bookingDetails.cityMismatchAlert.title}</strong>
                                  <br />
                                  {translations.bookingDetails.cityMismatchAlert.body}
                                </div>
                              </div>
                            </div>
                          )}
                          {/* Driver Licence Age */}
                          <div className="col-md-4">
                            <div className="input-block">
                              <label className="form-label">
                                {translations.bookingDetails.billingInfo.driverLicenceAge}{" "}
                                <span className="text-danger"> *</span>
                              </label>
                              <select
                                className={`form-control ${touched.driverLicenceAge && errors.driverLicenceAge ? "is-invalid" : ""}`}
                                value={reservationData.driverLicenceAge}
                                onChange={(e) => handleDriverLicenceAgeChange(e.target.value)}
                                onBlur={() => setTouched(t => ({ ...t, driverLicenceAge: true }))}
                              >
                                <option value="">{translations.bookingDetails.billingInfo.driverLicenceAgePlaceholder}</option>
                                {(['less_than_2_years', '2_to_4_years', '5_years_plus'] as const).map(v => (
                                  <option key={v} value={v}>
                                    {(translations.bookingDetails.billingInfo.driverLicenceAgeOptions as Record<string, string>)[v]}
                                  </option>
                                ))}
                              </select>
                              {touched.driverLicenceAge && errors.driverLicenceAge && (
                                <div className="invalid-feedback d-block">{errors.driverLicenceAge}</div>
                              )}
                            </div>
                          </div>
                          {/* Terms and Conditions */}
                          <div className="col-md-12">
                            <div className="input-block">
                              <label className="custom_check d-inline-flex location-check m-0">
                                <span>
                                  {
                                    translations.bookingDetails.billingInfo
                                      .termsAndConditions
                                  }{" "}
                                  <Link to="/pages/terms-condition" target="_blank" className="text-primary">
                                    {
                                      translations.bookingDetails.billingInfo
                                        .generalTerms
                                    }
                                  </Link>
                                  .
                                </span>
                                <input
                                  type="checkbox"
                                  name="termsAccepted"
                                  checked={reservationData.termsAccepted}
                                  onChange={(e) => {
                                    handleTermsAcceptedChange(e.target.checked);
                                    if (!touched.termsAccepted)
                                      setTouched((t) => ({ ...t, termsAccepted: true }));
                                  }}
                                  onBlur={() =>
                                    setTouched((t) => ({ ...t, termsAccepted: true }))
                                  }
                                />
                                <span className="checkmark" />
                              </label>
                              {touched.termsAccepted && errors.termsAccepted && (
                                <div className="invalid-feedback d-block terms-required-error mt-1">
                                  {errors.termsAccepted}
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Rental Type & Delivery section */}
                    {deliveryFee !== null && (
                      <div className="booking-information-card">
                        <div className="booking-info-head">
                          <div className="d-flex align-items-center">
                            <span
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                justifyContent: "center",
                                width: 32,
                                height: 32,
                                borderRadius: 6,
                                backgroundColor: "#176539",
                                color: "#fff",
                              }}
                            >
                              <i className="bx bx-car" />
                            </span>
                            <h5>
                              {translations.bookingDetails.rentalType?.title ||
                                "Rental Type"}
                            </h5>
                          </div>
                        </div>
                        <div className="booking-info-body">
                          <div className="row">
                            <div className="col-12">
                              <div className="rental-type-options">
                                <label
                                  className="rental-option-card"
                                  style={{ borderRadius: "20px" }}
                                >
                                  <input
                                    type="radio"
                                    name="rentalType"
                                    value="pickup"
                                    checked={
                                      reservationData.rentalType === "pickup"
                                    }
                                    onChange={() => {
  setReservationData((prev) => {
    const currentTotal = prev.totalPrice || 0;
    const currentDelivery =
      prev.rentalType === "delivery" && deliveryFee ? Number(deliveryFee) : 0;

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
                                  <div className="option-content">
                                    <i className="bx bx-store" />
                                    <div style={{ fontSize: "14px" }}>
                                      <h6>
                                        {translations.bookingDetails.rentalType
                                          ?.selfPickup || "Self Pickup"}
                                      </h6>
                                      <p>
                                        {translations.bookingDetails.rentalType
                                          ?.selfPickupDesc ||
                                          "Pick up the car from agency location"}
                                      </p>
                                    </div>
                                  </div>
                                </label>

                                <label
                                  className="rental-option-card"
                                  style={{ borderRadius: "20px" }}
                                >
                                  <input
                                    type="radio"
                                    name="rentalType"
                                    value="delivery"
                                    checked={
                                      reservationData.rentalType === "delivery"
                                    }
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
                                  <div className="option-content">
                                    <i className="bx bx-map-pin" />
                                    <div style={{ fontSize: "14px" }}>
                                      <h6>
                                        {translations.bookingDetails.rentalType
                                          ?.delivery || "Delivery"}
                                      </h6>
                                      <p>
                                        {translations.bookingDetails.rentalType
                                          ?.deliveryDesc ||
                                          "We deliver the car to your location"}
                                      </p>
                                    </div>
                                  </div>
                                </label>
                              </div>

                              {/* Delivery Location Input - only if delivery is selected */}
                              {reservationData.rentalType === "delivery" && (
                                <div className="mt-3">
                                  <label className="form-label">
                                    {translations.bookingDetails.delivery
                                      ?.address || "Delivery Address"}
                                    <span className="text-danger"> *</span>
                                  </label>
                                  <input
                                    type="text"
                                    className={`form-control ${touched.deliveryLocation && errors.deliveryLocation ? "is-invalid" : ""}`}
                                    placeholder={
                                      translations.bookingDetails.placeholders
                                        ?.addressPlaceholder ||
                                      "Enter delivery address"
                                    }
                                    value={deliveryLocation}
                                    onChange={(e) => {
                                      setDeliveryLocation(e.target.value);
                                      if (e.target.value) setErrors((prev) => ({ ...prev, deliveryLocation: undefined }));
                                    }}
                                    onBlur={() =>
                                      setTouched((t) => ({
                                        ...t,
                                        deliveryLocation: true,
                                      }))
                                    }
                                  />
                                  {touched.deliveryLocation &&
                                    errors.deliveryLocation && (
                                      <div className="invalid-feedback d-block">
                                        {errors.deliveryLocation}
                                      </div>
                                    )}

                                  {/* City limitation notice */}
                                  <div
                                    className="alert mt-2 mb-0"
                                    style={{
                                      backgroundColor: "#f0f7f3",
                                      border: "1px solid #c6e7d4",
                                      borderRadius: 8,
                                      padding: "12px 16px",
                                    }}
                                  >
                                    <div className="d-flex align-items-start">
                                      <i
                                        className="bx bx-info-circle me-2"
                                        style={{
                                          fontSize: 18,
                                          color: "#176539",
                                          marginTop: 2,
                                        }}
                                      />
                                      <div style={{ fontSize: 14 }}>
                                        <strong style={{ color: "#176539" }}>
                                          {translations.bookingDetails.delivery
                                            ?.cityLimitNotice ||
                                            "Delivery Zone"}
                                        </strong>
                                        <p
                                          className="mb-0"
                                          style={{ marginTop: 2 }}
                                        >
                                          {translations.bookingDetails.delivery
                                            ?.cityLimit ||
                                            "Delivery is limited to"}
                                          :{" "}
                                          <strong>
                                            {reservationData.car.city}
                                          </strong>
                                        </p>
                                      </div>
                                    </div>
                                  </div>
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Payment — a choice only while cash on delivery is on;
                        otherwise a secure-payment reassurance block. */}
                    <div className="booking-information-card">
                      <div className="booking-info-head justify-content-between">
                        <div className="d-flex align-items-center">
                          <span className="booking-info-icon">
                            <i
                              className={
                                CASH_ON_DELIVERY_ENABLED
                                  ? "bx bx-dollar-circle"
                                  : "bx bx-lock-alt"
                              }
                            />
                          </span>
                          <h5>
                            {CASH_ON_DELIVERY_ENABLED
                              ? translations.bookingDetails.paymentType.title
                              : translations.bookingDetails.securePayment.title}
                          </h5>
                        </div>
                      </div>
                      <div className="payment-method-types">
                        {CASH_ON_DELIVERY_ENABLED && (
                        <div className="rental-type-options">
                          <label
                            className="rental-option-card"
                            style={{
                              borderRadius: "20px",
                              opacity: cardDisabled ? 0.5 : 1,
                              cursor: cardDisabled ? "not-allowed" : "pointer",
                            }}
                          >
                            <input
                              type="radio"
                              name="paymentType"
                              value="card"
                              disabled={cardDisabled}
                              checked={paymentType === "card"}
                              onChange={() => {
                                if (cardDisabled) return;
                                setPaymentType("card");
                                setReservationData((d) => ({
                                  ...d,
                                  paymentMethod: "online_payment",
                                }));
                              }}
                            />
                            <div className="option-content">
                              <i className="bx bx-credit-card" />
                              <div style={{ fontSize: "14px" }}>
                                <h6>{translations.bookingDetails.paymentType.creditCard}</h6>
                                <p>
                                  {cardDisabled
                                    ? translations.bookingDetails.paymentType.comingSoon
                                    : translations.bookingDetails.paymentType.creditCardDesc}
                                </p>
                              </div>
                            </div>
                          </label>

                          <label
                            className="rental-option-card"
                            style={{ borderRadius: "20px" }}
                          >
                            <input
                              type="radio"
                              name="paymentType"
                              value="cash"
                              checked={paymentType === "cash"}
                              onChange={() => {
                                setPaymentType("cash");
                                setReservationData((d) => ({
                                  ...d,
                                  paymentMethod: "cash_on_delivery",
                                }));
                              }}
                            />
                            <div className="option-content">
                              <i className="bx bx-money" />
                              <div style={{ fontSize: "14px" }}>
                                <h6>{translations.bookingDetails.paymentType.cashOnDelivery}</h6>
                                <p>{translations.bookingDetails.paymentType.cashOnDeliveryDesc}</p>
                              </div>
                            </div>
                          </label>
                        </div>
                        )}

                        {/* Secure-payment reassurance — replaces the payment
                            choice when the checkout is online-only. States what
                            is charged, when, and by whom. */}
                        {!CASH_ON_DELIVERY_ENABLED && (
                          <div className="secure-payment-block">
                            {finalSubtotal > 0 && (
                              <div className="secure-payment-amount">
                                <span className="amount-label">
                                  {
                                    translations.bookingDetails.securePayment
                                      .amountLabel
                                  }
                                </span>
                                <span className="amount-value">
                                  {fmtPrice(
                                    computeOnlineSplit(
                                      finalSubtotal,
                                      onlinePaymentPercent
                                    ).onlineMad
                                  )}
                                </span>
                              </div>
                            )}

                            <ul className="secure-payment-points">
                              <li>
                                <i className="bx bx-shield-quarter" />
                                <div>
                                  <strong>
                                    {
                                      translations.bookingDetails.securePayment
                                        .holdTitle
                                    }
                                  </strong>
                                  <span>
                                    {
                                      translations.bookingDetails.securePayment
                                        .holdText
                                    }
                                  </span>
                                </div>
                              </li>
                              <li>
                                <i className="bx bx-refresh" />
                                <div>
                                  <strong>
                                    {
                                      translations.bookingDetails.securePayment
                                        .releaseTitle
                                    }
                                  </strong>
                                  <span>
                                    {
                                      translations.bookingDetails.securePayment
                                        .releaseText
                                    }
                                  </span>
                                </div>
                              </li>
                              <li>
                                <i className="bx bx-lock-alt" />
                                <div>
                                  <strong>
                                    {
                                      translations.bookingDetails.securePayment
                                        .secureTitle
                                    }
                                  </strong>
                                  <span>
                                    {
                                      translations.bookingDetails.securePayment
                                        .secureText
                                    }
                                  </span>
                                </div>
                              </li>
                            </ul>

                            <div className="secure-payment-brands">
                              <span className="brands-label">
                                {
                                  translations.bookingDetails.securePayment
                                    .acceptedCards
                                }
                              </span>
                              <CardBrands />
                              <span className="stripe-badge">
                                <i className="bx bx-lock-alt" />
                                {
                                  translations.bookingDetails.securePayment
                                    .poweredByStripe
                                }
                              </span>
                            </div>
                          </div>
                        )}

                        {CASH_ON_DELIVERY_ENABLED && paymentType === "cash" && (
                          <div className="cash-delivery-notice">
                            <i className="bx bx-error-alt notice-icon"></i>
                            <div className="notice-content">
                              <div className="notice-title">
                                {translations.bookingDetails.cashNotice.title}
                              </div>
                              <p className="notice-text">
                                {
                                  translations.bookingDetails.cashNotice
                                    .description
                                }
                              </p>
                            </div>
                          </div>
                        )}

                        {/* Partial online-payment disclosure — only when the
                            platform charges less than 100% of the total online. */}
                        {isOnlineCheckout(paymentType) &&
                          onlinePaymentPercent < 100 &&
                          finalSubtotal > 0 && (
                            <div className="cash-delivery-notice">
                              <i className="bx bx-info-circle notice-icon"></i>
                              <div className="notice-content">
                                <div className="notice-title">
                                  {
                                    translations.bookingDetails.partialNotice
                                      .title
                                  }
                                </div>
                                <p className="notice-text">
                                  {translations.bookingDetails.partialNotice.description
                                    .replace("{pct}", String(onlinePaymentPercent))
                                    .replace(
                                      "{amount}",
                                      fmtPrice(
                                        computeOnlineSplit(
                                          finalSubtotal,
                                          onlinePaymentPercent
                                        ).onlineMad
                                      )
                                    )
                                    .replace(
                                      "{remaining}",
                                      fmtPrice(
                                        computeOnlineSplit(
                                          finalSubtotal,
                                          onlinePaymentPercent
                                        ).onSiteMad
                                      )
                                    )}
                                </p>
                              </div>
                            </div>
                          )}
                      </div>
                    </div>

                    {/* API error banner */}
                    {apiError && (
                      <div
                        className="alert alert-danger d-flex align-items-center gap-2 mb-3"
                        role="alert"
                        style={{ borderRadius: 10 }}
                      >
                        <i className="bx bx-error-circle fs-5" />
                        <span>{apiError}</span>
                      </div>
                    )}

                    {/* Navigation Buttons */}
                    <div
                      className="booking-info-btns d-flex justify-content-end"
                      style={{
                        position: "relative",
                        isolation: "isolate",
                        zIndex: 2,
                      }}
                    >
                      <Link
                        to={`${routes.listingDetails}/${reservationData.car._id}?${searchParams}`}
                        className="btn btn-secondary"
                        aria-disabled={isSubmitting}
                        onClick={(e) => {
                          if (isSubmitting) e.preventDefault();
                        }}
                      >
                        {
                          translations.bookingDetails.navigation
                            .backToCarDetails
                        }
                      </Link>
                      <button
                        onClick={handleConfirmAndPay}
                        className="btn btn-primary continue-book-btn"
                        type="button"
                        disabled={isSubmitting}
                        aria-busy={isSubmitting}
                        style={
                          isSubmitting
                            ? { opacity: 0.8, cursor: "not-allowed" }
                            : undefined
                        }
                      >
                        {!isOnlineCheckout(paymentType)
                          ? translations.bookingDetails.navigation
                              .confirmBooking
                          : finalSubtotal > 0
                          ? translations.bookingDetails.navigation.payAmount.replace(
                              "{amount}",
                              fmtPrice(
                                computeOnlineSplit(
                                  finalSubtotal,
                                  onlinePaymentPercent
                                ).onlineMad
                              )
                            )
                          : translations.bookingDetails.navigation
                              .continueBooking}
                      </button>
                    </div>
                  </form>{" "}
                </div>
              </div>
            </div>
          </div>
        </div>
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
        onClose={() => setPaymentModal((m) => ({ ...m, open: false }))}
        onPaid={() => {
          setPaymentModal({ open: false });
          navigate(routes.bookingSuccess);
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