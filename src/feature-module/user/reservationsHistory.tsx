import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../core/context/AuthContext";
import Header2 from "../common/header2";
import Footer from "../common/footer";
import axiosInstance from "../../core/services/axiosInstance";
import "../../style/scss/pages/reservations-history.scss";
import { useLanguage } from "../../core/context/LanguageContext";
import RatingModal from "../common/RatingModal";
import ActivityRatingModal from "../activities/ActivityRatingModal";
import ExtendReservationModal from "./ExtendReservationModal";
import CancelReservationModal from "./CancelReservationModal";
import { useChatInbox } from "./contexts/ChatInboxContext";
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
    | "awaiting_payment" | "no_show";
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

const ReservationsHistory: React.FC = () => {
  const navigate = useNavigate();
  const { isAuthenticated, client } = useAuth();
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const { translations } = useLanguage();
  const { conversations, openThread } = useChatInbox();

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

const fetchReservations = async (): Promise<void> => {
  try {
    setLoading(true);
    setError(null);

    // Support both email/password login (clientId) and Google login (_id / id)
    const clientIdentifier =
      (client as any)?.clientId ||
      (client as any)?._id ||
      (client as any)?.id;

    // Ensure token is included else go to login page
    const token = localStorage.getItem("jwt_token");
    if (!token) {
      navigate("/login", { replace: true });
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

      // Check each reservation for existing ratings
      const reservationsWithRatings = await Promise.all(
        reservationsData.map(async (reservation) => {
          // Activity reservations carry their rating inline — no extra API call needed
          if (reservation.supplyType === 'activity') {
            return {
              ...reservation,
              hasRating: !!(reservation as any).activityRating?.createdAt,
              userRating: null,
            };
          }

          if (!reservation.car?._id) {
            return { ...reservation, hasRating: false, userRating: null };
          }

          try {
            const ratingsResponse = await axiosInstance.get(
              `/api/cars/${reservation.car._id}/ratings`
            );
            const ratings = ratingsResponse.data || [];
            const userRating = Array.isArray(ratings)
              ? ratings.find(
                  (rating: any) =>
                    rating.clientId === clientIdentifier ||
                    rating.clientId?._id === clientIdentifier
                )
              : null;
            return { ...reservation, hasRating: !!userRating, userRating: userRating || null };
          } catch {
            return { ...reservation, hasRating: false, userRating: null };
          }
        })
      );

      // Sort by createdAt (newest first) — works for both vehicles and activities
      const sortedReservations = reservationsWithRatings.sort(
        (a, b) =>
          new Date((b as any).createdAt).getTime() - new Date((a as any).createdAt).getTime()
      );
      setReservations(sortedReservations);
    } else {
      throw new Error(
        response.data.message || "Failed to fetch reservations"
      );
    }
  } catch (err: any) {
    if (err.response?.status === 401) {
      navigate("/login", { replace: true });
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

  const getCarImage = (car: Car): string => {
    if (!car?.images || car.images.length === 0) {
      return "https://placehold.co/400x300/e5e7eb/6b7280?text=No+Image";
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
    return translations.reservationsHistory.status[status];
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
    };
    return colors[status] || "status-pending";
  };

  if (!isAuthenticated || !client) return null;

  const handleReviewClick = (reservation: Reservation) => {
    setSelectedReservationForRating(reservation);
    if (reservation.supplyType === 'activity') {
      setShowActivityRatingModal(true);
    } else {
      setShowRatingModal(true);
    }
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
            {reservations.map((reservation) => {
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
                      <img src={imgUrl} alt={act?.title || 'Activité'} className="car-image" />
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
                        <div className="price-value">{reservation.totalPrice} MAD</div>
                        <div className="payment-badge">{getPaymentMethodLabel(reservation.paymentMethod)}</div>
                      </div>

                      {isCompleted && !reservation.hasRating && (
                        <button onClick={() => handleReviewClick(reservation)} className="btn-review"
                          style={{ marginTop: 12, width: '100%', padding: '10px', background: '#065a2b', color: '#fff', border: 'none', borderRadius: '8px', fontSize: '14px', fontWeight: 600, cursor: 'pointer' }}>
                          {translations.reservationsHistory.reviewButton || 'Write a Review'}
                        </button>
                      )}
                      {isCompleted && reservation.hasRating && (
                        <button disabled className="btn-review-submitted"
                          style={{ marginTop: 12, width: '100%', padding: '10px', background: '#d1fae5', color: '#065f46', borderRadius: '8px', fontSize: '14px', fontWeight: 600, cursor: 'default' }}>
                          {translations.reservationsHistory.reviewSubmitted || 'Review Submitted'}
                        </button>
                      )}

                      {isCancellable && (
                        <button className="btn-cancel-reservation"
                          onClick={() => { if (window.confirm('Annuler cette réservation ?')) handleActivityCancel(reservation._id); }}>
                          Annuler la réservation
                        </button>
                      )}
                    </div>
                  </div>
                );
              }

              // ── Vehicle (car / bike) reservation card ──
              const car = reservation.car || reservation.bike;
              const days = calculateDays(reservation.startDate, reservation.returnDate);

              return (
                <div key={reservation._id} className="reservation-card">
                  <div className="card-image-wrap">
                    <img
                      src={getCarImage(car)}
                      alt={car?.name || "Vehicle"}
                      className="car-image"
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

                    {isCompleted && !reservation.hasRating && (
                      <button onClick={() => handleReviewClick(reservation)} className="btn-review"
                        style={{ marginTop: 12, width: '100%', padding: '10px', background: '#065a2b', color: '#fff', border: 'none', borderRadius: '8px', fontSize: '14px', fontWeight: 600, cursor: 'pointer' }}>
                        {translations.reservationsHistory.reviewButton || 'Write a Review'}
                      </button>
                    )}
                    {isCompleted && reservation.hasRating && (
                      <button disabled className="btn-review-submitted"
                        style={{ marginTop: 12, width: '100%', padding: '10px', background: '#d1fae5', color: '#065f46', borderRadius: '8px', fontSize: '14px', fontWeight: 600, cursor: 'default' }}>
                        {translations.reservationsHistory.reviewSubmitted || 'Review Submitted'}
                      </button>
                    )}
                    {!isCompleted && (
                      <button disabled className="btn-review-disabled"
                        style={{ marginTop: 12, width: '100%', padding: '10px', background: '#e5e7eb', color: '#9ca3af', border: 'none', borderRadius: '8px', fontSize: '14px', fontWeight: 600, cursor: 'not-allowed', opacity: 0.6 }}>
                        {translations.reservationsHistory.reviewButton || 'Write a Review'}
                      </button>
                    )}

                    {/* Contacter l'agence — the client's way into the thread that
                        diffusion opened for this booking. Routed at the thread, not
                        at the inbox, so they never have to work out which agency. */}
                    {reservation.status === 'confirmed' && agencyThreadFor(reservation._id) && (
                      <button
                        type="button"
                        className="btn-contact-agency"
                        style={{ marginTop: 12, width: '100%' }}
                        onClick={() => openThread(agencyThreadFor(reservation._id)!._id)}
                      >
                        <i className="fa-solid fa-comments" /> Contacter l&apos;agence
                      </button>
                    )}

                    {['pending', 'confirmed'].includes(reservation.status) && !reservation.extensionRequested && (
                      <button onClick={() => handleOpenExtendModal(reservation)} className="btn-extend"
                        style={{ marginTop: 12, width: '100%', padding: '10px', background: '#065A2B', color: '#fff', border: 'none', borderRadius: '8px', fontSize: '14px', fontWeight: 600, cursor: 'pointer' }}>
                        Extend Reservation
                      </button>
                    )}
                    {reservation.extensionRequested && reservation.extensionRequest?.status === 'pending' && (
                      <button disabled className="btn-extend-pending"
                        style={{ marginTop: 12, width: '100%', padding: '10px', background: '#fbbf24', color: '#78350f', border: 'none', borderRadius: '8px', fontSize: '14px', fontWeight: 600, cursor: 'default' }}>
                        Extension Pending
                      </button>
                    )}

                    {!["cancelled", "cancelled_agency", "declined", "failed", "completed"].includes(reservation.status) && (
                      <button className="btn-cancel-reservation"
                        onClick={() => { setSelectedReservationForCancel(reservation); setShowCancelModal(true); }}>
                        Annuler la réservation
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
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
