import React, { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../core/context/AuthContext";
import Header2 from "../common/header2";
import Footer from "../common/footer";
import axiosInstance from "../../core/services/axiosInstance";
import { getStoredToken } from "../../core/utils/jwt";
import { applyClientRatings, indexRatingsByCarId } from "./clientRatings";
import {
  RESERVATIONS_PER_PAGE,
  clampPage,
  pageCount,
  pageSlice,
  pageWindow,
} from "./pagination";
import { all_routes } from "../router/all_routes";
import "../../style/scss/pages/reservations-history.scss";
import { useLanguage } from "../../core/context/LanguageContext";
import RatingModal from "../common/RatingModal";
import ActivityRatingModal from "../activities/ActivityRatingModal";
import ExtendReservationModal from "./ExtendReservationModal";
import CancelReservationModal from "./CancelReservationModal";
import { useChatInbox } from "./contexts/ChatInboxContext";
import { useCurrency } from "../../core/context/CurrencyContext";
import { formatAmount } from "../../core/utils/currencyFormat";
import PaymentModal from "../booking/PaymentModal";
import { isCartReservation, canResumeCart, resumeErrorKey } from "./abandonedCart";
import "./chat-agency.css";

// Type definitions
interface Car {
  _id: string;
  name: string;
  brand?: string | { _id?: string; name?: string };
  subBrand?: string | { _id?: string; name?: string };
  images?: string[];
  city: string;
}

interface ExtensionRequest {
  originalReturnDate: string;
  originalReturnTime: string;
  requestedReturnDate: string;
  requestedReturnTime: string;
  status: "pending" | "accepted" | "rejected";
  originalTotalPrice: number;
  requestedTotalPrice: number;
  priceDifference: number;
  requestedAt: string;
  clientReason?: string;
  rejectionReason?: string;
  reviewedAt?: string;
  adminModifiedReturnDate?: string;
  adminModifiedReturnTime?: string;
}

interface ActivitySummary {
  _id: string;
  title: string;
  city?: string;
  images?: Array<{ url: string }>;
}

interface Reservation {
  _id: string;
  car?: Car;
  bike?: Car; // Bike uses same interface structure
  // Activities vertical
  activity?: ActivitySummary;
  activitySlot?: string;
  supplyType?: "car" | "bike" | "activity";
  activityDetails?: {
    slotDate?: string;
    slotStartTime?: string;
    slotEndTime?: string;
    participantCount?: { adults?: number; children?: number };
  };
  startDate: string;
  returnDate: string;
  totalPrice: number;
  paymentMethod: "online_payment" | "cash_on_delivery";
  status:
    | "pending" | "pending_validation"
    | "awaiting_response" | "wait_requested" | "broadcast"
    | "confirmed" | "completed"
    | "cancelled" | "cancelled_agency"
    | "declined" | "failed"
    | "awaiting_payment" | "no_show" | "abandoned";
  hasRating?: boolean;
  extensionRequested?: boolean;
  extensionRequest?: ExtensionRequest;
  clientCancellationReason?: string;
  clientCancellationNote?: string;
  userRating?: {
    _id: string;
    service: number;
    carCondition: number;
    valueForMoney: number;
    carPerformance: number;
    cleanliness: number;
    comment: string;
  };
}

interface ApiResponse {
  success: boolean;
  count: number;
  data: Reservation[];
  message?: string;
}

/* ── Action-pill icons ────────────────────────────────────────────────────
   One card can carry anywhere from zero to four actions (review / contact /
   extend / cancel, or resume-payment / delete for a cart). Stacked full-width
   buttons made that swing wildly visible as card-height variance across the
   grid; a row of compact pills keeps every action visible — none hidden
   behind a menu — while capping how much vertical space they can ever take. */
const PillIcon = {
  star: (
    <svg viewBox="0 0 24 24" fill="currentColor" width={13} height={13}>
      <path d="M12 3l2.6 5.6 6 .8-4.4 4.2 1.1 6-5.3-3-5.3 3 1.1-6L3.4 9.4l6-.8z" />
    </svg>
  ),
  check: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" width={13} height={13}>
      <path d="m2 12 4 4L14 6" />
      <path d="m11 15 1.5 1.5L22 6" />
    </svg>
  ),
  card: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" width={13} height={13}>
      <rect x={2} y={5} width={20} height={14} rx={2} />
      <path d="M2 10h20" />
    </svg>
  ),
  trash: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" width={13} height={13}>
      <path d="M3 6h18M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
    </svg>
  ),
  chat: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" width={13} height={13}>
      <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
    </svg>
  ),
  calendarPlus: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" width={13} height={13}>
      <rect x={3} y={4} width={18} height={18} rx={2} />
      <path d="M3 10h18M8 2v4M16 2v4M12 14v6M9 17h6" />
    </svg>
  ),
  clock: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" width={13} height={13}>
      <circle cx={12} cy={12} r={9} />
      <path d="M12 7v5l3 3" />
    </svg>
  ),
  cancel: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" width={13} height={13}>
      <circle cx={12} cy={12} r={9} />
      <path d="m15 9-6 6M9 9l6 6" />
    </svg>
  ),
};

/** One action button in the pill strip. `tone` picks the visual weight — a
 * card's single most useful action should read as `primary`, everything else
 * as `outline`, and anything already done / not applicable as `muted`. */
type PillTone = "primary" | "outline" | "danger" | "muted" | "success";
function ActionPill({
  tone,
  icon,
  children,
  onClick,
  disabled,
  className,
}: {
  tone: PillTone;
  icon: React.ReactNode;
  children: React.ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <button
      type="button"
      className={`action-pill action-pill--${tone}${className ? ` ${className}` : ""}`}
      onClick={onClick}
      disabled={disabled}
    >
      <span className="action-pill-icon">{icon}</span>
      {children}
    </button>
  );
}

/**
 * What an activity booking cost the client, in the currency their card was billed.
 * Reads `payment.amount`/`payment.currency` stamped at charge time; falls back to the
 * MAD total for cash-era, unpaid and legacy rows.
 */
const activityPaidLabel = (reservation: any): string => {
  const p = reservation?.payment;
  const amount = Number(p?.amount);
  // 'requires_capture' = authorised but NOT charged (the organiser has yet to confirm).
  // Same figure, different promise — the badge beside it says which.
  if (["succeeded", "requires_capture"].includes(p?.status) && Number.isFinite(amount) && amount > 0) {
    return formatAmount(amount, String(p.currency || "MAD"));
  }
  return `${reservation.totalPrice} MAD`;
};

const ReservationsHistory: React.FC = () => {
  const navigate = useNavigate();
  const { isAuthenticated, client } = useAuth();
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const { translations } = useLanguage();
  const { conversations, openThread } = useChatInbox();
  const { currency } = useCurrency();

  // ── Unfinished carts: resume payment / clear off the list ──────────────────
  /** Stripe popup for a resumed cart. Mirrors the checkout's own modal usage. */
  const [resumeModal, setResumeModal] = useState<{
    open: boolean;
    clientSecret?: string;
    paymentIntentId?: string;
    amountOnline?: number;
    amountCurrency?: string;
    totalPrice?: number;
    startDate?: string;
    pickupTime?: string;
    carLabel?: string;
  }>({ open: false });
  /** Reservation id currently being resumed — drives the per-card spinner. */
  const [resumingId, setResumingId] = useState<string | null>(null);
  /** Per-card error text, keyed by reservation id: a failure belongs on its own card. */
  const [cartErrors, setCartErrors] = useState<Record<string, string>>({});
  const [cartToDelete, setCartToDelete] = useState<Reservation | null>(null);
  const [deleting, setDeleting] = useState(false);

  /**
   * The agency thread that belongs to one booking, or null.
   *
   * The client never CREATES an agency thread — the diffusion confirm hook does, so
   * this only ever looks one up. A confirmed booking with no thread is a real state
   * (a booking confirmed before the channel shipped), and the button is hidden
   * rather than offering an action that would fail.
   */
  const agencyThreadFor = (reservationId: string) =>
    conversations.find(
      (c) =>
        c.channel === "agency" &&
        String(c.reservation?._id || c.reservation) === String(reservationId)
    ) || null;

  const [showRatingModal, setShowRatingModal] = useState(false);
  const [selectedReservationForRating, setSelectedReservationForRating] =
    useState<Reservation | null>(null);

  const [showExtendModal, setShowExtendModal] = useState(false);
  const [selectedReservationForExtend, setSelectedReservationForExtend] =
    useState<Reservation | null>(null);

  const [showCancelModal, setShowCancelModal] = useState(false);
  const [selectedReservationForCancel, setSelectedReservationForCancel] =
    useState<Reservation | null>(null);

  // Redirect if not authenticated
  useEffect(() => {
    if (!isAuthenticated || !client) {
      navigate("/", { replace: true });
    }
  }, [isAuthenticated, client, navigate]);

  // Fetch reservations on mount
  useEffect(() => {
    if (isAuthenticated && client) {
      console.log("Client loaded:", client);
      fetchReservations();
    } else {
      console.log("Waiting for authentication or client data...", {
        isAuthenticated,
        client,
      });
    }
  }, [isAuthenticated, client]);

/**
 * Fill in `hasRating` / `userRating` for car bookings, in ONE request.
 *
 * This used to be an N+1: one `GET /api/cars/:carId/ratings` per reservation. That
 * endpoint is not "ratings for this car" — it resolves the car's agency, loads every
 * car that agency owns, then every rating on all of them. Ten bookings meant ten of
 * those, which is what made this page slow.
 *
 * `GET /api/ratings/client` returns only this client's own ratings, so one call
 * answers the question for every booking at once.
 *
 * ⚠️ Behaviour change: the old code matched purely on clientId against an
 * agency-wide list, so rating ANY car of an agency marked EVERY car of that agency
 * as rated. Matching on carId here is correct, and bookings wrongly shown as rated
 * will now correctly offer the review prompt again.
 */
const hydrateVehicleRatings = async (): Promise<void> => {
  try {
    const { data } = await axiosInstance.get(`/api/ratings/client`);
    const byCarId = indexRatingsByCarId(data);
    if (byCarId.size === 0) return;

    setReservations((current) => applyClientRatings(current, byCarId) as Reservation[]);
  } catch {
    // Non-fatal: the bookings are already on screen. A failed rating lookup just
    // leaves the review buttons in their default (unrated) state.
  }
};

const fetchReservations = async (): Promise<void> => {
  try {
    setLoading(true);
    setError(null);

    // Ensure token is included else go to login page
    // `/login` is not a route — `all_routes.login` is `/authentication/login`, and the
    // `path: "*"` catch-all silently swallowed the old value into a homepage redirect.
    const token = getStoredToken();
    if (!token) {
      navigate(all_routes.login, {
        replace: true,
        state: { from: window.location.pathname },
      });
      return;
    }

    const response = await axiosInstance.get<ApiResponse>(
      `/api/stats/client/reservations`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }
    );

    if (response.data.success) {
      const reservationsData = response.data.data || [];

      if (!Array.isArray(reservationsData)) {
        setReservations([]);
        return;
      }

      // Sort by createdAt (newest first) — works for both vehicles and activities
      const sortedReservations = [...reservationsData].sort(
        (a, b) =>
          new Date((b as any).createdAt).getTime() - new Date((a as any).createdAt).getTime()
      );

      // Activity ratings travel inline with the reservation, so they resolve now.
      // Vehicle ratings need a second call — paint the list first rather than making
      // the whole page wait on it (see hydrateVehicleRatings).
      const withActivityRatings: Reservation[] = sortedReservations.map((reservation) =>
        reservation.supplyType === 'activity'
          ? {
              ...reservation,
              hasRating: !!(reservation as any).activityRating?.createdAt,
              userRating: undefined,
            }
          : reservation
      );

      setReservations(withActivityRatings);
      setLoading(false);

      await hydrateVehicleRatings();
    } else {
      throw new Error(
        response.data.message || "Failed to fetch reservations"
      );
    }
  } catch (err: any) {
    if (err.response?.status === 401) {
      // Usually unreachable: the axiosInstance 401 interceptor already wipes the
      // session and hard-redirects. Kept as a correct fallback rather than a
      // silent bounce to the homepage via the `*` catch-all.
      navigate(all_routes.login, {
        replace: true,
        state: { from: window.location.pathname },
      });
      return;
    }
    
    const errorMessage =
      err.response?.data?.message ||
      err.message ||
      "Failed to load reservations";
    setError(errorMessage);
  } finally {
    setLoading(false);
  }
};

  const formatDate = (date: string): string => {
    return new Date(date).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  };

  const calculateDays = (startDate: string, returnDate: string): number => {
    const start = new Date(startDate);
    const end = new Date(returnDate);
    const diffTime = Math.abs(end.getTime() - start.getTime());
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return Math.max(diffDays, 1);
  };

  const IMAGE_FALLBACK = "https://placehold.co/400x300/e5e7eb/6b7280?text=No+Image";

  /** A stored URL can still 404 (moved/deleted upload) — the browser then paints
   *  its native broken-image glyph + the `alt` text, which bleeds out from under
   *  the status badge. Swap to the same placeholder `getCarImage` already uses
   *  for "no image at all", and never retry (an inline handler would loop). */
  const handleImageError = (e: React.SyntheticEvent<HTMLImageElement>) => {
    const img = e.currentTarget;
    if (img.src !== IMAGE_FALLBACK) img.src = IMAGE_FALLBACK;
  };

  const getCarImage = (car: Car): string => {
    if (!car?.images || car.images.length === 0) {
      return IMAGE_FALLBACK;
    }

    const firstImage = car.images[0];

    if (firstImage.startsWith("http")) {
      return firstImage;
    }

    return `${axiosInstance.defaults.baseURL}/api${firstImage}`;
  };

  const getPaymentMethodLabel = (
    method: "online_payment" | "cash_on_delivery"
  ): string => {
    return method === "online_payment"
      ? translations.reservationsHistory.paymentMethod.online
      : translations.reservationsHistory.paymentMethod.cash;
  };

  const getStatusLabel = (status: Reservation["status"]): string => {
    // Fall back to the raw status rather than rendering an empty badge. Three
    // statuses (abandoned / awaiting_payment / no_show) reached this page with
    // no key at all and drew a blank pill; they have keys now, and this keeps
    // the next new backend status from doing the same.
    return translations.reservationsHistory.status[status] || status;
  };

  const getStatusColor = (status: Reservation["status"]): string => {
    const colors: Record<Reservation["status"], string> = {
      pending:             "status-pending",
      pending_validation:  "status-pending",
      awaiting_response:   "status-pending",
      wait_requested:      "status-pending",
      broadcast:           "status-pending",
      confirmed:           "status-confirmed",
      completed:           "status-completed",
      cancelled:           "status-cancelled",
      cancelled_agency:    "status-cancelled",
      failed:              "status-cancelled",
      declined:            "status-declined",
      awaiting_payment:    "status-pending",
      no_show:             "status-cancelled",
      // An unfinished checkout is neither pending nor cancelled — nothing is
      // running and nothing was called off. Its own neutral treatment.
      abandoned:           "status-cart",
    };
    return colors[status] || "status-pending";
  };

  const handleReviewClick = (reservation: Reservation) => {
    setSelectedReservationForRating(reservation);
    if (reservation.supplyType === 'activity') {
      setShowActivityRatingModal(true);
    } else {
      setShowRatingModal(true);
    }
  };

  // ── Paging ──────────────────────────────────────────────────────────────────
  const [page, setPage] = useState(1);
  const totalPages = pageCount(reservations.length);
  const pagedReservations = pageSlice(reservations, page);
  const listTopRef = useRef<HTMLDivElement | null>(null);

  // Cancelling a booking (or any refetch) can shrink the list under the current
  // page — land on the new last page instead of an empty one.
  useEffect(() => {
    setPage((current) => clampPage(current, reservations.length));
  }, [reservations.length]);

  const goToPage = (next: number) => {
    setPage(clampPage(next, reservations.length));
    // Without this the user changes page and stays looking at the bottom of the
    // list, which reads as "nothing happened".
    listTopRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const [showActivityRatingModal, setShowActivityRatingModal] = useState(false);

  const handleRatingSubmitted = () => {
    fetchReservations();
  };

  const handleOpenExtendModal = (reservation: Reservation) => {
    // Allow extension for both PENDING and CONFIRMED reservations
    if (['pending', 'confirmed'].includes(reservation.status) && !reservation.extensionRequested) {
      setSelectedReservationForExtend(reservation);
      setShowExtendModal(true);
    }
  };

  const handleExtensionSuccess = () => {
    fetchReservations();
  };

  const isReservationCompleted = (reservation: Reservation): boolean => {
    if (reservation.supplyType === 'activity') {
      const slotDate = new Date((reservation as any).activityDetails?.slotDate || 0);
      return reservation.status === 'completed' || (reservation.status === 'confirmed' && slotDate < new Date());
    }
    const returnDate = new Date(reservation.returnDate);
    const now = new Date();
    return reservation.status === "completed" && returnDate < now;
  };

  /**
   * Resume an unfinished checkout: the backend puts the cart back to
   * `awaiting_payment` and hands back a FRESH clientSecret (the original intent
   * was cancelled when the cart was swept and can never be confirmed again),
   * then the same Stripe popup the checkout uses takes over.
   *
   * The price is whatever was frozen on the cart — the backend never reprices —
   * so the client pays exactly what they were quoted.
   */
  const handleResumeCart = async (reservation: Reservation) => {
    setResumingId(reservation._id);
    setCartErrors((prev) => {
      const next = { ...prev };
      delete next[reservation._id];
      return next;
    });

    try {
      const { data } = await axiosInstance.patch(
        `/api/reservations/${reservation._id}/resume-payment`,
        { currency }
      );

      // A cart whose online share works out to zero is already finalized
      // server-side; there is nothing to pay, so just refresh the list.
      if (data?.zeroFee || !data?.clientSecret) {
        fetchReservations();
        return;
      }

      const car = reservation.car || reservation.bike;
      setResumeModal({
        open: true,
        clientSecret: data.clientSecret,
        paymentIntentId: data.paymentIntentId,
        amountOnline: data.amount,
        amountCurrency: (data.currency || "MAD").toUpperCase(),
        totalPrice: reservation.totalPrice,
        startDate: reservation.startDate,
        pickupTime: (reservation as any).pickupTime,
        carLabel: [
          typeof car?.brand === "object" ? car?.brand?.name : car?.brand,
          typeof car?.subBrand === "object" ? car?.subBrand?.name : car?.subBrand,
        ]
          .filter(Boolean)
          .join(" "),
      });
    } catch (err: any) {
      // The backend answers refusals with a code; each maps to its own message
      // so "dates dépassées" never reads as a generic failure.
      const key = resumeErrorKey(err?.response?.data?.code);
      setCartErrors((prev) => ({
        ...prev,
        [reservation._id]: translations.reservationsHistory.cart.errors[key],
      }));
      // A refusal usually means the row moved on server-side; re-read it so the
      // card stops offering an action that no longer applies.
      if (key !== "generic" && key !== "rateUnavailable") fetchReservations();
    } finally {
      setResumingId(null);
    }
  };

  /**
   * Clear an unfinished cart off the client's history.
   *
   * This HIDES the row (`clientHiddenAt`) — it is not deleted. The reservation
   * stays whole for support's "Paniers abandonnés" follow-up list. The backend
   * refuses anything that is not a cart or that carries money.
   */
  const handleDeleteCart = async () => {
    if (!cartToDelete) return;
    setDeleting(true);
    try {
      await axiosInstance.patch(`/api/reservations/${cartToDelete._id}/hide`);
      setCartToDelete(null);
      fetchReservations();
    } catch (err: any) {
      setCartErrors((prev) => ({
        ...prev,
        [cartToDelete._id]: translations.reservationsHistory.cart.errors.delete,
      }));
      setCartToDelete(null);
    } finally {
      setDeleting(false);
    }
  };

  const handleActivityCancel = async (reservationId: string) => {
    try {
      await axiosInstance.patch(`/api/client/activity-reservations/${reservationId}/cancel`);
      fetchReservations();
    } catch (err: any) {
      alert(err.response?.data?.message || "Erreur lors de l'annulation");
    }
  };

  const handleVoucherDownload = async (reservationId: string, voucherCode: string) => {
    try {
      const resp = await axiosInstance.get(
        `/api/client/activity-reservations/${reservationId}/voucher.pdf`,
        { responseType: 'blob' },
      );
      const url = URL.createObjectURL(new Blob([resp.data], { type: 'application/pdf' }));
      const a = document.createElement('a');
      a.href = url; a.download = `cardnd-voucher-${voucherCode}.pdf`; a.click();
      URL.revokeObjectURL(url);
    } catch {
      alert('Impossible de télécharger le voucher. Réessayez plus tard.');
    }
  };

  // Vehicle (car/bike) bon de réservation. Separate endpoint from the activity
  // voucher above — the voucher is only issued once an agency accepts.
  const handleReservationVoucherDownload = async (reservationId: string, voucherCode: string) => {
    try {
      const resp = await axiosInstance.get(
        `/api/reservations/${reservationId}/voucher.pdf`,
        { responseType: 'blob' },
      );
      const url = URL.createObjectURL(new Blob([resp.data], { type: 'application/pdf' }));
      const a = document.createElement('a');
      a.href = url; a.download = `bon-reservation-${voucherCode}.pdf`; a.click();
      URL.revokeObjectURL(url);
    } catch {
      alert('Impossible de télécharger le bon de réservation. Réessayez plus tard.');
    }
  };

  // Guard belongs here, AFTER every hook above is declared — not before. The
  // logout effect (line ~169) flips isAuthenticated to false while this page
  // is still mounted and navigate() to "/" hasn't committed yet, so this
  // component re-renders once more first. An early `return null` any earlier
  // than this skips whichever hooks are declared below it on that render,
  // which is exactly "Rendered fewer hooks than expected".
  if (!isAuthenticated || !client) return null;

  return (
    <>
      <Header2 />
      <div className="reservations-history-page">
        <div className="page-header">
          <h1 className="page-title">
            {translations.reservationsHistory.pageTitle}
          </h1>
          <p className="page-subtitle">
            {translations.reservationsHistory.pageSubtitle}
          </p>
        </div>

        {/* Anchor for the scroll-to-top on page change. */}
        <div ref={listTopRef} />

        {loading ? (
          <div className="loading-state">
            {translations.reservationsHistory.loading}
          </div>
        ) : error ? (
          <div className="empty-state">
            <p className="error-message">{error}</p>
          </div>
        ) : reservations.length === 0 ? (
          <div className="empty-state">
            <svg
              className="empty-icon"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={1.5}
                d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2"
              />
            </svg>
            <h3 className="empty-title">
              {translations.reservationsHistory.empty.title}
            </h3>
            <p className="empty-text">
              {translations.reservationsHistory.empty.description}
            </p>
            <button onClick={() => navigate("/")} className="btn-browse">
              {translations.reservationsHistory.empty.button}
            </button>
          </div>
        ) : (
          <div className="reservations-grid">
            {pagedReservations.map((reservation) => {
              const isCompleted = isReservationCompleted(reservation);

              // ── Activity reservation card ──
              if (reservation.supplyType === 'activity') {
                const act = (reservation as any).activity;
                const det = reservation.activityDetails;
                const slotDate = det?.slotDate ? formatDate(det.slotDate) : '—';
                const slotTime = det?.slotStartTime || '';
                const adults   = det?.participantCount?.adults || 0;
                const children = det?.participantCount?.children || 0;
                const imgUrl   = act?.images?.[0]?.url || 'https://placehold.co/400x300/e5e7eb/6b7280?text=Activité';
                const isCancellable = !['cancelled', 'completed', 'no_show'].includes(reservation.status);
                const hasVoucher = Boolean((reservation as any).voucher?.code)
                  && ['confirmed', 'completed'].includes(reservation.status);

                return (
                  <div key={reservation._id} className="reservation-card">
                    <div className="card-image-wrap">
                      <img src={imgUrl} alt={act?.title || 'Activité'} className="car-image" onError={handleImageError} />
                      <div className={`status-badge ${getStatusColor(reservation.status)}`}>
                        {getStatusLabel(reservation.status)}
                      </div>
                      {hasVoucher && (
                        <button
                          type="button"
                          className="voucher-download-btn"
                          title="Télécharger le voucher (PDF)"
                          aria-label="Télécharger le voucher (PDF)"
                          onClick={() => handleVoucherDownload(reservation._id, (reservation as any).voucher.code)}
                        >
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M15 5v2m0 4v2m0 4v2M5 5a2 2 0 00-2 2v3a2 2 0 110 4v3a2 2 0 002 2h14a2 2 0 002-2v-3a2 2 0 110-4V7a2 2 0 00-2-2H5z" />
                          </svg>
                        </button>
                      )}
                    </div>
                    <div className="card-body">
                      <h3 className="car-name">{act?.title || 'Activité'}</h3>
                      <p className="car-model">{act?.city || ''}</p>

                      <div className="info-row">
                        <svg className="info-icon" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                        </svg>
                        <span className="info-text">{slotDate}{slotTime ? ` — ${slotTime}` : ''}</span>
                      </div>

                      <div className="info-row">
                        <svg className="info-icon" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
                        </svg>
                        <span className="info-text">
                          {adults} adulte{adults !== 1 ? 's' : ''}
                          {children > 0 ? `, ${children} enfant${children !== 1 ? 's' : ''}` : ''}
                        </span>
                      </div>

                      <div className="card-divider" />

                      <div className="price-row">
                        {/* An activity charged in EUR/USD shows what the card was
                            actually billed, read from the STAMPED payment (never a live
                            conversion — a past booking must not drift with today's rate).
                            MAD rows and legacy rows fall back to the dirham total. */}
                        <div className="price-value">{activityPaidLabel(reservation)}</div>
                        <div className="payment-badge">
                          {(reservation as any).payment?.status === 'requires_capture'
                            ? 'Bloqué · non débité'
                            : getPaymentMethodLabel(reservation.paymentMethod)}
                        </div>
                      </div>

                      <div className="card-actions">
                        {isCompleted && !reservation.hasRating && (
                          <ActionPill tone="primary" icon={PillIcon.star} onClick={() => handleReviewClick(reservation)}>
                            {translations.reservationsHistory.reviewButton || 'Write a Review'}
                          </ActionPill>
                        )}
                        {isCompleted && reservation.hasRating && (
                          <ActionPill tone="success" icon={PillIcon.check} disabled>
                            {translations.reservationsHistory.reviewSubmitted || 'Review Submitted'}
                          </ActionPill>
                        )}

                        {isCancellable && (
                          <ActionPill
                            tone="danger"
                            icon={PillIcon.cancel}
                            onClick={() => { if (window.confirm('Annuler cette réservation ?')) handleActivityCancel(reservation._id); }}
                          >
                            Annuler la réservation
                          </ActionPill>
                        )}
                      </div>
                    </div>
                  </div>
                );
              }

              // ── Vehicle (car / bike) reservation card ──
              const car = reservation.car || reservation.bike;
              const days = calculateDays(reservation.startDate, reservation.returnDate);
              // An unfinished checkout: never sent to an agency, so none of the
              // booking actions below (review / extend / cancel / contact) apply.
              const isCart = isCartReservation(reservation);
              const cartResumable = isCart && canResumeCart(reservation.startDate);
              const cartError = cartErrors[reservation._id];

              return (
                <div
                  key={reservation._id}
                  className={`reservation-card${isCart ? " reservation-card--cart" : ""}`}
                >
                  <div className="card-image-wrap">
                    <img
                      src={getCarImage(car)}
                      alt={car?.name || "Vehicle"}
                      className="car-image"
                      onError={handleImageError}
                    />
                    <div className={`status-badge ${getStatusColor(reservation.status)}`}>
                      {getStatusLabel(reservation.status)}
                    </div>
                    {Boolean((reservation as any).voucher?.code)
                      && ['confirmed', 'completed'].includes(reservation.status) && (
                      <button
                        type="button"
                        className="voucher-download-btn"
                        title="Télécharger le bon de réservation (PDF)"
                        aria-label="Télécharger le bon de réservation (PDF)"
                        onClick={() => handleReservationVoucherDownload(reservation._id, (reservation as any).voucher.code)}
                      >
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M15 5v2m0 4v2m0 4v2M5 5a2 2 0 00-2 2v3a2 2 0 110 4v3a2 2 0 002 2h14a2 2 0 002-2v-3a2 2 0 110-4V7a2 2 0 00-2-2H5z" />
                        </svg>
                      </button>
                    )}
                  </div>

                  <div className="card-body">
                    <h3 className="car-name">
                      {typeof car?.brand === 'object' ? car?.brand?.name : (car?.brand || "Unknown")} {typeof car?.subBrand === 'object' ? car?.subBrand?.name : (car?.subBrand || "")}
                    </h3>
                    <p className="car-model">{car?.name || "Vehicle Model"} - {car?.city}</p>

                    <div className="info-row">
                      <svg className="info-icon" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                      </svg>
                      <span className="info-text">
                        {formatDate(reservation.startDate)} — {formatDate(reservation.returnDate)}
                      </span>
                    </div>

                    <div className="info-row">
                      <svg className="info-icon" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                      <span className="info-text">
                        {days} {days !== 1 ? translations.reservationsHistory.days : translations.reservationsHistory.day}
                      </span>
                    </div>

                    <div className="card-divider" />

                    <div className="price-row">
                      <div className="price-value">{reservation.totalPrice} MAD</div>
                      <div className="payment-badge">{getPaymentMethodLabel(reservation.paymentMethod)}</div>
                    </div>

                    {/* ── Unfinished checkout ───────────────────────────────
                        Two actions only: finish paying, or clear it away. It was
                        never sent to an agency, so reviewing / extending /
                        cancelling it are all meaningless here. */}
                    {isCart && (
                      <div className="cart-actions">
                        <p className="cart-notice">
                          {cartResumable
                            ? translations.reservationsHistory.cart.notice
                            : translations.reservationsHistory.cart.expiredNotice}
                        </p>

                        {cartError && (
                          <p className="cart-error" role="alert">
                            {cartError}
                          </p>
                        )}

                        <div className="pill-row">
                          {cartResumable && (
                            <ActionPill
                              tone="primary"
                              icon={PillIcon.card}
                              disabled={resumingId === reservation._id}
                              onClick={() => handleResumeCart(reservation)}
                            >
                              {resumingId === reservation._id
                                ? translations.reservationsHistory.cart.resuming
                                : translations.reservationsHistory.cart.resume}
                            </ActionPill>
                          )}

                          <ActionPill tone="outline" icon={PillIcon.trash} onClick={() => setCartToDelete(reservation)}>
                            {translations.reservationsHistory.cart.delete}
                          </ActionPill>
                        </div>
                      </div>
                    )}

                    {!isCart && (
                      <div className="card-actions">
                        {isCompleted && !reservation.hasRating && (
                          <ActionPill tone="primary" icon={PillIcon.star} onClick={() => handleReviewClick(reservation)}>
                            {translations.reservationsHistory.reviewButton || 'Write a Review'}
                          </ActionPill>
                        )}
                        {isCompleted && reservation.hasRating && (
                          <ActionPill tone="success" icon={PillIcon.check} disabled>
                            {translations.reservationsHistory.reviewSubmitted || 'Review Submitted'}
                          </ActionPill>
                        )}
                        {!isCompleted && (
                          <ActionPill tone="muted" icon={PillIcon.star} disabled>
                            {translations.reservationsHistory.reviewButton || 'Write a Review'}
                          </ActionPill>
                        )}

                        {/* Contacter l'agence — the client's way into the thread that
                            diffusion opened for this booking. Routed at the thread, not
                            at the inbox, so they never have to work out which agency. */}
                        {reservation.status === 'confirmed' && agencyThreadFor(reservation._id) && (
                          <ActionPill
                            tone="outline"
                            icon={PillIcon.chat}
                            onClick={() => openThread(agencyThreadFor(reservation._id)!._id)}
                          >
                            Contacter l&apos;agence
                          </ActionPill>
                        )}

                        {['pending', 'confirmed'].includes(reservation.status) && !reservation.extensionRequested && (
                          <ActionPill tone="primary" icon={PillIcon.calendarPlus} onClick={() => handleOpenExtendModal(reservation)}>
                            Extend Reservation
                          </ActionPill>
                        )}
                        {reservation.extensionRequested && reservation.extensionRequest?.status === 'pending' && (
                          <ActionPill tone="muted" icon={PillIcon.clock} disabled className="action-pill--pending">
                            Extension Pending
                          </ActionPill>
                        )}

                        {!["cancelled", "cancelled_agency", "declined", "failed", "completed"].includes(reservation.status) && (
                          <ActionPill
                            tone="danger"
                            icon={PillIcon.cancel}
                            onClick={() => { setSelectedReservationForCancel(reservation); setShowCancelModal(true); }}
                          >
                            Annuler la réservation
                          </ActionPill>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {!loading && !error && totalPages > 1 && (
          <nav
            className="reservations-pagination"
            aria-label={translations.reservationsHistory.pagination.label}
          >
            <p className="pagination-summary">
              {translations.reservationsHistory.pagination.summary
                .replace("{from}", String((page - 1) * RESERVATIONS_PER_PAGE + 1))
                .replace(
                  "{to}",
                  String(Math.min(page * RESERVATIONS_PER_PAGE, reservations.length))
                )
                .replace("{total}", String(reservations.length))}
            </p>

            <div className="pagination-controls">
              <button
                type="button"
                className="pagination-btn pagination-btn--nav"
                onClick={() => goToPage(page - 1)}
                disabled={page === 1}
              >
                {translations.reservationsHistory.pagination.previous}
              </button>

              {pageWindow(page, totalPages).map((token, index) =>
                token === null ? (
                  <span
                    key={`gap-${index}`}
                    className="pagination-ellipsis"
                    aria-hidden="true"
                  >
                    …
                  </span>
                ) : (
                  <button
                    key={token}
                    type="button"
                    className={`pagination-btn${token === page ? " is-active" : ""}`}
                    onClick={() => goToPage(token)}
                    aria-current={token === page ? "page" : undefined}
                  >
                    {token}
                  </button>
                )
              )}

              <button
                type="button"
                className="pagination-btn pagination-btn--nav"
                onClick={() => goToPage(page + 1)}
                disabled={page === totalPages}
              >
                {translations.reservationsHistory.pagination.next}
              </button>
            </div>
          </nav>
        )}
      </div>
      <Footer />

      {selectedReservationForRating && selectedReservationForRating.supplyType !== 'activity' && (
        <RatingModal
          show={showRatingModal}
          onHide={() => {
            setShowRatingModal(false);
            setSelectedReservationForRating(null);
          }}
          reservation={selectedReservationForRating}
          existingRating={selectedReservationForRating.userRating}
          onRatingSubmitted={handleRatingSubmitted}
        />
      )}

      {selectedReservationForRating && selectedReservationForRating.supplyType === 'activity' && (
        <ActivityRatingModal
          show={showActivityRatingModal}
          reservationId={selectedReservationForRating._id}
          activityTitle={selectedReservationForRating.activity?.title}
          onClose={() => {
            setShowActivityRatingModal(false);
            setSelectedReservationForRating(null);
          }}
          onSubmitted={handleRatingSubmitted}
        />
      )}

      {selectedReservationForExtend && (
        <ExtendReservationModal
          show={showExtendModal}
          onClose={() => {
            setShowExtendModal(false);
            setSelectedReservationForExtend(null);
          }}
          reservation={selectedReservationForExtend}
          onSuccess={handleExtensionSuccess}
        />
      )}

      {/* Resumed-cart payment. Same popup as the checkout — the reservation
          already exists, only the intent is new. `holdUntilConfirmation` because
          vehicles are manual-capture: confirming places a hold, and the money
          moves when an agency accepts. */}
      <PaymentModal
        open={resumeModal.open}
        clientSecret={resumeModal.clientSecret}
        paymentIntentId={resumeModal.paymentIntentId}
        amountOnline={resumeModal.amountOnline}
        amountCurrency={resumeModal.amountCurrency}
        totalPrice={resumeModal.totalPrice}
        startDate={resumeModal.startDate}
        pickupTime={resumeModal.pickupTime}
        carLabel={resumeModal.carLabel}
        holdUntilConfirmation
        onClose={() => {
          // Closing is not abandoning: the cart stays payable and the list is
          // re-read so the card reflects whatever actually happened.
          setResumeModal({ open: false });
          fetchReservations();
        }}
        onPaid={() => {
          setResumeModal({ open: false });
          fetchReservations();
        }}
      />

      {cartToDelete && (
        <div
          className="cart-confirm-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="cart-confirm-title"
          onClick={() => !deleting && setCartToDelete(null)}
        >
          <div className="cart-confirm" onClick={(e) => e.stopPropagation()}>
            <h3 className="cart-confirm-title" id="cart-confirm-title">
              {translations.reservationsHistory.cart.confirmTitle}
            </h3>
            <p className="cart-confirm-text">
              {translations.reservationsHistory.cart.confirmText}
            </p>
            <div className="cart-confirm-actions">
              <button
                type="button"
                className="btn-cart-confirm-cancel"
                disabled={deleting}
                onClick={() => setCartToDelete(null)}
              >
                {translations.reservationsHistory.cart.confirmCancel}
              </button>
              <button
                type="button"
                className="btn-cart-confirm-delete"
                disabled={deleting}
                onClick={handleDeleteCart}
              >
                {deleting
                  ? translations.reservationsHistory.cart.deleting
                  : translations.reservationsHistory.cart.confirmDelete}
              </button>
            </div>
          </div>
        </div>
      )}

      {showCancelModal && selectedReservationForCancel && (
        <CancelReservationModal
          reservationId={selectedReservationForCancel._id}
          startDate={selectedReservationForCancel.startDate}
          onClose={() => {
            setShowCancelModal(false);
            setSelectedReservationForCancel(null);
          }}
          onSuccess={() => {
            setShowCancelModal(false);
            setSelectedReservationForCancel(null);
            fetchReservations();
          }}
        />
      )}

    </>
  );
};

export default ReservationsHistory;
