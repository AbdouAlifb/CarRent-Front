import React, { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { toast, ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import { all_routes } from "../router/all_routes";
import { Rating } from "./types";
import BASE_URL from "../../config";
import { useAuth } from "../../core/context/AuthContext";
import axiosInstance from "../../core/services/axiosInstance";
import {
  ReviewFilter,
  agencyLine,
  categoryBreakdown,
  filterReviews,
  formatReviewDate,
  formatScore,
  memberSince,
  overallAverage,
  vehicleImagePath,
  vehicleLabel,
} from "./reviewsSummary";
import "./userreview.css";

// "Mes avis" — every review this client has written, on the UI designer's layout:
// hero, a summary card (overall score + the five per-criterion bars), filter chips
// and a two-up grid of review cards.
//
// Chrome: Header2 (the header WITHOUT the search bar) + this page + Footer. No
// breadcrumb — the hero is the page title — and no `DashboardMenu`: the tile row
// ("Tableau de bord / Mes réservations / …") was retired from this page by the PO on
// 2026-08-04. The route therefore lives in `router.tsx`, not in `usermodule`.
//
// It replaces a PrimeReact DataTable whose columns were in English and whose "Car
// Name" column showed `car.name` — a field that defaults to "Matricule" and holds the
// registration plate. Cards are titled with `brand subBrand` instead; the endpoint's
// populate was widened to carry that, plus the city and the agency name.
//
// The arithmetic lives in `reviewsSummary.ts` so it can be tested without booting the
// page. Everything else here is the same wiring as before: `GET /api/ratings/client`
// on mount, `DELETE /api/ratings/:id` behind a confirm, toast on both outcomes.
//
// Paging is client-side and grow-only ("Afficher plus d'avis"): the endpoint returns
// a client's whole (short) review list in one call and has no skip/limit.

const PAGE_SIZE = 6;

const FILTERS: { id: ReviewFilter; label: string }[] = [
  { id: "all", label: "Tous" },
  { id: "5", label: "5 étoiles" },
  { id: "4", label: "4 étoiles" },
  { id: "recent", label: "Plus récents" },
];

/* ------------------------------- Icons --------------------------------- */

const IconStar = ({ size = 15, filled = true }: { size?: number; filled?: boolean }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill={filled ? "#f0b429" : "none"}
    stroke={filled ? "#f0b429" : "#d6ddd8"}
    strokeWidth={1.4}
    aria-hidden="true"
  >
    <path d="M12 3l2.6 5.6 6 .8-4.4 4.2 1.1 6-5.3-3-5.3 3 1.1-6L3.4 9.4l6-.8z" />
  </svg>
);

const IconCalendar = () => (
  <svg
    width={16}
    height={16}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={1.5}
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M8 2v4M16 2v4M3 10h18M5 6h14a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2z" />
  </svg>
);

const IconTrash = () => (
  <svg
    width={13}
    height={13}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={1.7}
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M3 6h18M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
  </svg>
);

/** Five stars, filled up to the rounded score. */
const Stars = ({ score, size = 15 }: { score: number; size?: number }) => {
  const filled = Math.round(score || 0);
  return (
    <>
      {[1, 2, 3, 4, 5].map(i => (
        <IconStar key={i} size={size} filled={i <= filled} />
      ))}
    </>
  );
};

/* ------------------------------ Component ------------------------------- */

const UserReview = () => {
  const [userReviews, setUserReviews] = useState<Rating[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<ReviewFilter>("all");
  const [visible, setVisible] = useState<number>(PAGE_SIZE);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const { isAuthenticated, client } = useAuth();
  const navigate = useNavigate();

  // Logging out while on this page used to leave the client stuck here: the
  // request below still fired with no token, the backend 401'd, and — because
  // axiosInstance's interceptor only treats a 401 as "session died" when a
  // token WAS sent (see its comment) — that 401 just fell into the catch
  // block below as "Impossible de charger vos avis.". Same shape as the
  // reservations-history redirect: bounce home instead of showing an error
  // for a page that no longer applies.
  useEffect(() => {
    if (!isAuthenticated || !client) {
      navigate("/", { replace: true });
    }
  }, [isAuthenticated, client, navigate]);

  useEffect(() => {
    if (!isAuthenticated || !client) return;

    const fetchReviews = async () => {
      try {
        const response = await axiosInstance.get(`/api/ratings/client`);
        setUserReviews(Array.isArray(response.data) ? response.data : []);
      } catch (err) {
        console.error("Failed to fetch reviews:", err);
        setError("Impossible de charger vos avis.");
      } finally {
        setLoading(false);
      }
    };

    fetchReviews();
  }, [isAuthenticated, client]);

  const overall = useMemo(() => overallAverage(userReviews), [userReviews]);
  const breakdown = useMemo(() => categoryBreakdown(userReviews), [userReviews]);
  const filtered = useMemo(() => filterReviews(userReviews, filter), [userReviews, filter]);
  const shown = filtered.slice(0, visible);

  // A narrower filter must not leave the client staring at a "voir plus" button for
  // reviews that are no longer in the list.
  const selectFilter = (next: ReviewFilter) => {
    setFilter(next);
    setVisible(PAGE_SIZE);
  };

  const avatarUrl = useMemo(() => {
    const picture = client?.profilePicture;
    if (!picture) return null;
    if (picture.startsWith("http")) return picture;
    return `${axiosInstance.defaults.baseURL}/uploads/profile-pictures/${picture}`;
  }, [client]);

  const handleDeleteReview = async (reviewId: string) => {
    if (!window.confirm("Voulez-vous vraiment supprimer cet avis ?")) return;

    setDeletingId(reviewId);
    try {
      await axiosInstance.delete(`/api/ratings/${reviewId}`);
      setUserReviews(prev => prev.filter(review => review._id !== reviewId));
      toast.success("Avis supprimé.");
    } catch (err) {
      console.error("Failed to delete review:", err);
      toast.error("La suppression de l'avis a échoué.");
    } finally {
      setDeletingId(null);
    }
  };

  const heroSubtitle = [
    "Mes retours sur les véhicules et les agences après chaque location",
    memberSince(client?.createdAt) ? `membre depuis ${memberSince(client?.createdAt)}` : null,
  ]
    .filter(Boolean)
    .join(" · ");

  const initial = (client?.clientname || "").trim().charAt(0).toUpperCase() || "?";

  return (
    <>
      <ToastContainer />

      <div className="rv-page">
        {/* ══ Hero ══ */}
        <section className="rv-hero">
          <div className="rv-inner rv-hero-grid">
            <div className="rv-avatar-wrap">
              {avatarUrl ? (
                <img className="rv-avatar" src={avatarUrl} alt="" />
              ) : (
                <div className="rv-avatar rv-avatar-fallback" aria-hidden="true">
                  {initial}
                </div>
              )}
            </div>
            <div>
              <div className="rv-kicker">Mes avis</div>
              <h1 className="rv-title">Les avis que j&apos;ai laissés</h1>
              <p className="rv-subtitle">{heroSubtitle}</p>
            </div>
          </div>
        </section>

        {loading ? (
          <div className="rv-state">Chargement de vos avis…</div>
        ) : error ? (
          <div className="rv-state" data-error="true">
            {error}
          </div>
        ) : (
          <>
            {/* ══ Rating summary ══ */}
            {userReviews.length > 0 && (
              <section className="rv-summary-section">
                <div className="rv-inner">
                  <div className="rv-summary">
                    <div className="rv-overall">
                      <div className="rv-overall-score">{formatScore(overall)}</div>
                      <div className="rv-overall-stars">
                        <Stars score={overall || 0} size={18} />
                      </div>
                      <div className="rv-overall-label">
                        Note moyenne donnée ·{" "}
                        {userReviews.length === 1 ? "1 avis" : `${userReviews.length} avis`}
                      </div>
                    </div>

                    <div className="rv-summary-divider" />

                    <div className="rv-breakdown">
                      {breakdown.map(category => (
                        <div className="rv-bar-row" key={category.key}>
                          <span className="rv-bar-label">{category.label}</span>
                          <span className="rv-bar-track">
                            <span className="rv-bar-fill" style={{ width: category.pct }} />
                          </span>
                          <strong className="rv-bar-score">{formatScore(category.score)}</strong>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </section>
            )}

            {/* ══ Filter strip ══ */}
            <section className="rv-filter-section">
              <div className="rv-inner rv-filter-row">
                <h2 className="rv-list-title">
                  Tous les avis <span className="rv-list-count">· {userReviews.length}</span>
                </h2>
                <div className="rv-chips">
                  {FILTERS.map(chip => (
                    <button
                      type="button"
                      key={chip.id}
                      className="rv-chip"
                      data-active={filter === chip.id}
                      onClick={() => selectFilter(chip.id)}
                    >
                      {chip.label}
                    </button>
                  ))}
                </div>
              </div>
            </section>

            {/* ══ Reviews list ══ */}
            <section className="rv-list-section">
              <div className="rv-inner">
                <div className="rv-grid">
                  {shown.length === 0 && (
                    <div className="rv-empty">
                      <p className="rv-empty-title">
                        {userReviews.length === 0
                          ? "Vous n'avez encore laissé aucun avis."
                          : "Aucun avis ne correspond à ce filtre."}
                      </p>
                      <p style={{ margin: 0 }}>
                        {userReviews.length === 0
                          ? "Après une location terminée, vous pourrez noter le véhicule et l'agence."
                          : "Essayez un autre filtre pour retrouver vos avis."}
                      </p>
                    </div>
                  )}

                  {shown.map(review => {
                    const image = vehicleImagePath(review);
                    const carId = (review.carId as any)?._id;
                    const agency = agencyLine(review);

                    return (
                      <article className="rv-card" key={review._id}>
                        <div className="rv-card-head">
                          <span className="rv-card-img">
                            {image ? (
                              <img src={`${BASE_URL}/api${image}`} alt="" />
                            ) : (
                              <IconStar size={18} filled={false} />
                            )}
                          </span>
                          <div className="rv-card-id">
                            <div className="rv-card-vehicle">
                              {/* The car page is the natural destination, but only
                                  when the populate actually gave us an id.
                                  `/listings/listing-details/:id`, NOT `/cars/:id` —
                                  the old table linked to the latter, which has never
                                  been a route and so fell through `publicRoutes`'
                                  `*` catch-all onto the homepage. */}
                              {carId ? (
                                <Link to={`${all_routes.listingDetails}/${carId}`}>
                                  {vehicleLabel(review)}
                                </Link>
                              ) : (
                                vehicleLabel(review)
                              )}
                            </div>
                            {agency && <div className="rv-card-agency">{agency}</div>}
                          </div>
                          <div className="rv-card-stars">
                            <Stars score={review.averageRating} />
                          </div>
                        </div>

                        <p className="rv-card-text">{review.comment}</p>

                        <div className="rv-card-foot">
                          <span className="rv-card-icon">
                            <IconCalendar />
                          </span>
                          <span className="rv-card-date">
                            Avis publié le {formatReviewDate(review.createdAt)}
                          </span>
                          <button
                            type="button"
                            className="rv-delete"
                            onClick={() => handleDeleteReview(review._id)}
                            disabled={deletingId === review._id}
                          >
                            <IconTrash />
                            {deletingId === review._id ? "Suppression…" : "Supprimer"}
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>

                {filtered.length > shown.length && (
                  <div className="rv-more-wrap">
                    <button
                      type="button"
                      className="rv-more"
                      onClick={() => setVisible(v => v + PAGE_SIZE)}
                    >
                      Afficher plus d&apos;avis
                    </button>
                  </div>
                )}
              </div>
            </section>
          </>
        )}
      </div>
    </>
  );
};

export default UserReview;
