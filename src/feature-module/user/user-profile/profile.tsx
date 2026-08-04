import React, { useState, useEffect, useCallback, useMemo } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import Header2 from "../../common/header2";
import Footer from "../../common/footer";
import "../../../style/scss/pages/profile.scss";
import { useAuth } from "../../../core/context/AuthContext";
import { useLanguage } from "../../../core/context/LanguageContext";
import { all_routes } from "../../router/all_routes";
import axiosInstance from "../../../core/services/axiosInstance";
import { ACTIVITIES_ENABLED } from "../../../core/featureFlags";
import EditProfileModal from "./EditProfileModal";
import {
  IconBell, IconCar, IconChat, IconCheck, IconClose, IconGrid, IconHeart,
  IconHeartFilled, IconHistory, IconKey, IconLanguages, IconPencil, IconPhone,
  IconPin, IconPlus, IconShield, IconStar, IconStarOutline,
} from "./profileIcons";

const SUPPORT_PHONE = "+212675888161";
const SUPPORT_WHATSAPP =
  "https://wa.me/212708282195?text=Bonjour%20CarDND%2C%20j%E2%80%99ai%20besoin%20d%E2%80%99aide%20avec%20ma%20r%C3%A9servation.";

const LANGUAGE_LEVELS = ["natif", "courant", "intermediaire", "debutant"] as const;
type LanguageLevel = (typeof LANGUAGE_LEVELS)[number];
type Language = { name: string; level: LanguageLevel };

type Vehicle = {
  _id: string;
  name?: string;
  city?: string;
  images?: string[];
  transmission?: string;
  category?: string | { name?: string };
  pricePerDay?: number;
  price?: number;
};

type Trip = {
  _id: string;
  car?: Vehicle;
  bike?: Vehicle;
  activity?: unknown;
  supplyType?: "car" | "bike" | "activity";
  startDate: string;
  returnDate: string;
  status: string;
};

/** Statuts de réservation → libellé + ton de la pastille, côté client. */
const TRIP_STATUS: Record<string, { key: string; tone: "accent" | "neutral" }> = {
  confirmed: { key: "confirmed", tone: "accent" },
  pending: { key: "pending", tone: "neutral" },
  pending_validation: { key: "pending", tone: "neutral" },
  awaiting_response: { key: "pending", tone: "neutral" },
  wait_requested: { key: "pending", tone: "neutral" },
  broadcast: { key: "pending", tone: "neutral" },
  awaiting_payment: { key: "awaitingPayment", tone: "neutral" },
  completed: { key: "completed", tone: "neutral" },
  cancelled: { key: "cancelled", tone: "neutral" },
  cancelled_agency: { key: "cancelled", tone: "neutral" },
  declined: { key: "declined", tone: "neutral" },
  failed: { key: "declined", tone: "neutral" },
  no_show: { key: "declined", tone: "neutral" },
};

/**
 * Chemin d'image véhicule → URL absolue.
 * Même convention que `reservationsHistory.tsx` : les images sont servies par le
 * conteneur API sous `/api<path>`, sauf lorsqu'elles sont déjà absolues.
 */
const vehicleImage = (images?: string[]): string | null => {
  const first = images?.[0];
  if (!first) return null;
  return first.startsWith("http") ? first : `${axiosInstance.defaults.baseURL}/api${first}`;
};

const Profile = () => {
  const routes = all_routes;
  const { translations } = useLanguage();
  const { isAuthenticated, client, updateClient, refreshClientData } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const t = translations?.Profile ?? {};
  const currentClient: any = client;

  const [showEditModal, setShowEditModal] = useState(false);
  /**
   * Une photo peut exister en base sans être servie : les fichiers sont écrits sur le
   * disque éphémère du conteneur, donc une autre réplique (ou un redéploiement) répond
   * 404. Sans garde-fou la page afficherait une image cassée au lieu de l'initiale.
   */
  const [avatarFailed, setAvatarFailed] = useState(false);

  /* ── redirection des visiteurs non connectés ─────────────────────────────── */
  useEffect(() => {
    if (!isAuthenticated || !client) {
      navigate("/", { replace: true, state: { from: location } });
    }
  }, [isAuthenticated, client, navigate, location]);

  /* ── /me est la source de vérité de ce qui est affiché ───────────────────── */
  useEffect(() => {
    if (isAuthenticated) refreshClientData();
  }, [isAuthenticated]); // eslint-disable-line

  /* ── statistiques ────────────────────────────────────────────────────────── */
  const [stats, setStats] = useState({
    totalReservations: 0,
    totalReviews: 0,
    overallRating: 0,
    loading: true,
  });

  useEffect(() => {
    if (!isAuthenticated) return;
    let cancelled = false;

    (async () => {
      try {
        const { data } = await axiosInstance.get("/api/stats/client/dashboard");
        if (cancelled) return;
        setStats({
          totalReservations: data?.summary?.totalReservations || 0,
          totalReviews: data?.summary?.totalReviews || 0,
          overallRating: data?.summary?.overallRating || 0,
          loading: false,
        });
      } catch {
        // Les compteurs ne sont pas essentiels : la page reste lisible à zéro.
        if (!cancelled) setStats((p) => ({ ...p, loading: false }));
      }
    })();

    return () => { cancelled = true; };
  }, [isAuthenticated]);

  /* ── statut partenaire (bouton « Tableau de bord » vs « Devenir partenaire ») ── */
  const [partnerStatus, setPartnerStatus] = useState<string>("none");
  const [dashboardUrl, setDashboardUrl] = useState<string | null>(null);
  const [partnerLoading, setPartnerLoading] = useState(true);

  useEffect(() => {
    if (!isAuthenticated) return;
    let cancelled = false;

    (async () => {
      try {
        const { data } = await axiosInstance.get("/api/client/auth/partner/status");
        if (cancelled) return;
        setPartnerStatus(data?.partnerStatus || "none");
        setDashboardUrl(data?.dashboardUrl || null);
      } catch {
        // En cas d'échec on retombe sur « Devenir partenaire », jamais sur un lien mort.
      } finally {
        if (!cancelled) setPartnerLoading(false);
      }
    })();

    return () => { cancelled = true; };
  }, [isAuthenticated]);

  const isAgencyAdmin = partnerStatus === "approved" && Boolean(dashboardUrl) && !partnerLoading;

  /* ── voyages (3 plus récents) ────────────────────────────────────────────── */
  const [trips, setTrips] = useState<Trip[]>([]);
  const [tripsLoading, setTripsLoading] = useState(true);

  useEffect(() => {
    if (!isAuthenticated) return;
    let cancelled = false;

    (async () => {
      try {
        const { data } = await axiosInstance.get("/api/stats/client/reservations");
        if (cancelled) return;
        const list: Trip[] = Array.isArray(data?.data) ? data.data : [];
        // L'endpoint fusionne véhicules ET activités. Les activités sont retirées du
        // lancement public (voir core/featureFlags) : on ne les affiche que si le
        // drapeau est levé.
        const visible = list.filter((r) =>
          ACTIVITIES_ENABLED ? true : r.supplyType !== "activity" && !r.activity
        );
        visible.sort(
          (a, b) => new Date(b.startDate).getTime() - new Date(a.startDate).getTime()
        );
        setTrips(visible.slice(0, 3));
      } catch {
        if (!cancelled) setTrips([]);
      } finally {
        if (!cancelled) setTripsLoading(false);
      }
    })();

    return () => { cancelled = true; };
  }, [isAuthenticated]);

  /* ── favoris (3 premiers) ────────────────────────────────────────────────── */
  const [favorites, setFavorites] = useState<Vehicle[]>([]);
  const [favoritesLoading, setFavoritesLoading] = useState(true);

  useEffect(() => {
    if (!isAuthenticated) return;
    let cancelled = false;

    (async () => {
      try {
        const { data } = await axiosInstance.get("/api/wishlist");
        if (cancelled) return;
        setFavorites((Array.isArray(data) ? data : []).slice(0, 3));
      } catch {
        if (!cancelled) setFavorites([]);
      } finally {
        if (!cancelled) setFavoritesLoading(false);
      }
    })();

    return () => { cancelled = true; };
  }, [isAuthenticated]);

  /* ── langues parlées (édition en place) ──────────────────────────────────── */
  const languages: Language[] = useMemo(
    () => (Array.isArray(currentClient?.languages) ? currentClient.languages : []),
    [currentClient]
  );
  const [langDraft, setLangDraft] = useState("");
  const [levelDraft, setLevelDraft] = useState<LanguageLevel>("courant");
  const [langSaving, setLangSaving] = useState(false);
  const [langError, setLangError] = useState("");

  const saveLanguages = useCallback(
    async (next: Language[]) => {
      setLangSaving(true);
      setLangError("");
      try {
        // Requête JSON : le middleware multer de la route laisse passer tout ce qui
        // n'est pas du multipart, et l'API ne touche qu'aux champs présents.
        const { data } = await axiosInstance.post("/api/client/auth/profile/update", {
          languages: next,
        });
        if (data?.client) updateClient(data.client);
        return true;
      } catch (err: any) {
        setLangError(
          err?.response?.data?.message ?? t?.languages?.error ?? "Enregistrement impossible."
        );
        return false;
      } finally {
        setLangSaving(false);
      }
    },
    [updateClient, t]
  );

  const addLanguage = async () => {
    const name = langDraft.trim();
    if (!name) return;
    if (languages.length >= 8) {
      setLangError(t?.languages?.max ?? "8 langues au maximum.");
      return;
    }
    if (languages.some((l) => l.name.toLocaleLowerCase() === name.toLocaleLowerCase())) {
      setLangError(t?.languages?.duplicate ?? "Cette langue est déjà dans la liste.");
      return;
    }
    const ok = await saveLanguages([...languages, { name, level: levelDraft }]);
    if (ok) setLangDraft("");
  };

  const removeLanguage = (index: number) =>
    saveLanguages(languages.filter((_, i) => i !== index));

  /* ── dérivés d'affichage ─────────────────────────────────────────────────── */
  const username = currentClient?.clientname || t?.member || "Membre";

  const monthsOnPlatform = useMemo(() => {
    if (!currentClient?.createdAt) return 1;
    const join = new Date(currentClient.createdAt);
    if (Number.isNaN(join.getTime())) return 1;
    const now = new Date();
    const months =
      (now.getFullYear() - join.getFullYear()) * 12 + (now.getMonth() - join.getMonth());
    return Math.max(months, 1);
  }, [currentClient]);

  const memberSince = useMemo(() => {
    if (!currentClient?.createdAt) return null;
    const join = new Date(currentClient.createdAt);
    if (Number.isNaN(join.getTime())) return null;
    return join.toLocaleDateString("fr-MA", { month: "long", year: "numeric" });
  }, [currentClient]);

  const avatarUrl = useMemo(() => {
    const picture = currentClient?.profilePicture;
    if (!picture) return null;
    if (picture.startsWith("http")) return picture;
    return `${axiosInstance.defaults.baseURL}/uploads/profile-pictures/${picture}`;
  }, [currentClient]);

  useEffect(() => { setAvatarFailed(false); }, [avatarUrl]);

  /**
   * Complétion du profil.
   *
   * La maquette affichait un bandeau « Profil vérifié ». Aucun champ de vérification
   * n'existe en base : rien n'est réellement vérifié. Le bandeau dit donc ce qui est
   * vrai — ce que le membre a renseigné — et chaque élément manquant ouvre la modale.
   * Seule l'adresse issue d'un fournisseur (Google/Apple) est annoncée « confirmée »,
   * parce que celui-ci l'a effectivement validée.
   */
  const emailConfirmed = ["google", "apple", "google+local"].includes(
    currentClient?.authProvider
  );

  const completionItems = useMemo(
    () => [
      { id: "email", label: emailConfirmed ? t?.completion?.emailConfirmed : t?.completion?.email, done: Boolean(currentClient?.email) },
      { id: "photo", label: t?.completion?.photo, done: Boolean(currentClient?.profilePicture) },
      { id: "phone", label: t?.completion?.phone, done: Boolean(currentClient?.phoneNumber) },
      { id: "birth", label: t?.completion?.birthDate, done: Boolean(currentClient?.dateOfBirth) },
      { id: "bio", label: t?.completion?.bio, done: Boolean(currentClient?.bio) },
      { id: "langs", label: t?.completion?.languages, done: languages.length > 0 },
    ],
    [currentClient, languages, emailConfirmed, t]
  );

  const completedCount = completionItems.filter((i) => i.done).length;

  const formatTripDates = (start: string, end: string) => {
    const opts: Intl.DateTimeFormatOptions = { day: "numeric", month: "short" };
    const s = new Date(start);
    const e = new Date(end);
    if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime())) return "—";
    return `${s.toLocaleDateString("fr-MA", opts)} – ${e.toLocaleDateString("fr-MA", {
      ...opts,
      year: "numeric",
    })}`;
  };

  const faqs: Array<{ q: string; a: string }> = Array.isArray(t?.faqs) ? t.faqs : [];

  if (!isAuthenticated || !client) return null; // évite le clignotement pendant la redirection

  const quickActions = [
    { to: routes.listingGrid, icon: <IconCar />, label: t?.quick?.browse, sub: t?.quick?.browseSub },
    { to: routes.userreservations, icon: <IconHistory />, label: t?.quick?.trips, sub: t?.quick?.tripsSub },
    { to: routes.userWishlist, icon: <IconHeart />, label: t?.quick?.favorites, sub: t?.quick?.favoritesSub },
    { to: routes.userReviews, icon: <IconStarOutline />, label: t?.quick?.reviews, sub: t?.quick?.reviewsSub },
  ];

  return (
    <>
      <Header2 />

      <div className="cd-profile">
        {/* ══ HÉROS ══ */}
        <section className="cd-profile__hero">
          <div className="cd-profile__shell cd-hero">
            <div className="cd-hero__avatar">
              {avatarUrl && !avatarFailed ? (
                <img
                  className="cd-hero__img"
                  src={avatarUrl}
                  alt={username}
                  onError={() => setAvatarFailed(true)}
                />
              ) : (
                <div className="cd-hero__fallback" aria-hidden="true">
                  {username.charAt(0).toUpperCase()}
                </div>
              )}
            </div>

            <div className="cd-hero__identity">
              <div className="cd-hero__kicker">{t?.kicker ?? "Profil membre"}</div>
              <h1 className="cd-hero__name">{username}</h1>

              <div className="cd-hero__meta">
                <span className="cd-hero__metaItem">
                  <IconPin />
                  {t?.country ?? "Maroc"}
                </span>

                {stats.totalReviews > 0 && (
                  <>
                    <span className="cd-hero__sep" />
                    <span className="cd-hero__metaItem">
                      <IconStar />
                      <strong>{stats.overallRating.toFixed(1).replace(".", ",")}</strong>
                      <span>
                        · {stats.totalReviews}{" "}
                        {stats.totalReviews > 1 ? t?.reviewsPlural ?? "avis" : t?.reviewsSingular ?? "avis"}
                      </span>
                    </span>
                  </>
                )}

                {memberSince && (
                  <>
                    <span className="cd-hero__sep" />
                    <span className="cd-tag cd-tag--accent">
                      {(t?.memberSince ?? "Membre depuis")} {memberSince}
                    </span>
                  </>
                )}
              </div>

              {currentClient?.bio && <p className="cd-hero__bio">{currentClient.bio}</p>}

              <div className="cd-hero__actions">
                <button
                  type="button"
                  className="cd-btn cd-btn--primary"
                  onClick={() => setShowEditModal(true)}
                >
                  <IconPencil />
                  {t?.editButton ?? "Modifier le profil"}
                </button>

                {isAgencyAdmin ? (
                  <a
                    className="cd-btn"
                    href={dashboardUrl as string}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <IconGrid />
                    {t?.dashboard ?? "Tableau de bord"}
                  </a>
                ) : (
                  <Link className="cd-btn" to={routes.becamePartner}>
                    <IconKey size={16} />
                    {t?.joinUs ?? "Devenir partenaire"}
                  </Link>
                )}
              </div>
            </div>

            <div className="cd-hero__stats">
              <div className="cd-hero__stat">
                <div className="cd-hero__statNum">
                  {stats.loading ? "…" : stats.totalReservations}
                </div>
                <div className="cd-hero__statLbl">{t?.Reservations ?? "Réservations"}</div>
              </div>
              <div className="cd-hero__stat">
                <div className="cd-hero__statNum">{stats.loading ? "…" : stats.totalReviews}</div>
                <div className="cd-hero__statLbl">{t?.Reviews ?? "Avis"}</div>
              </div>
              <div className="cd-hero__stat">
                <div className="cd-hero__statNum">{monthsOnPlatform}</div>
                <div className="cd-hero__statLbl">{t?.Months ?? "Mois sur Cardnd"}</div>
              </div>
            </div>
          </div>
        </section>

        {/* ══ ACCÈS RAPIDE ══ */}
        <section className="cd-profile__shell cd-section">
          <div className="cd-section__head">
            <h2 className="cd-section__title">{t?.quick?.title ?? "Accès rapide"}</h2>
            <span className="cd-section__hint">{t?.quick?.hint}</span>
          </div>

          <div className="cd-quick">
            {quickActions.map((action) => (
              <Link key={action.to} to={action.to} className="cd-quick__item">
                <span className="cd-quick__icon">{action.icon}</span>
                <span className="cd-quick__body">
                  <span className="cd-quick__label">{action.label}</span>
                  <span className="cd-quick__sub">{action.sub}</span>
                </span>
              </Link>
            ))}

            {isAgencyAdmin ? (
              <a
                href={dashboardUrl as string}
                target="_blank"
                rel="noreferrer"
                className="cd-quick__item cd-quick__item--accent"
              >
                <span className="cd-quick__icon"><IconGrid size={24} /></span>
                <span className="cd-quick__body">
                  <span className="cd-quick__label">{t?.quick?.dashboard}</span>
                  <span className="cd-quick__sub">{t?.quick?.dashboardSub}</span>
                </span>
              </a>
            ) : (
              <Link to={routes.becamePartner} className="cd-quick__item cd-quick__item--accent">
                <span className="cd-quick__icon"><IconKey /></span>
                <span className="cd-quick__body">
                  <span className="cd-quick__label">{t?.quick?.host}</span>
                  <span className="cd-quick__sub">{t?.quick?.hostSub}</span>
                </span>
              </Link>
            )}
          </div>
        </section>

        {/* ══ COMPLÉTION DU PROFIL ══ */}
        <section className="cd-profile__shell cd-section">
          <div className="cd-card cd-completion">
            <div className="cd-completion__head">
              <span className="cd-completion__badge"><IconShield /></span>
              <div>
                <div className="cd-completion__title">
                  {t?.completion?.title ?? "Profil complété"}{" "}
                  <span className="cd-completion__sub">
                    {completedCount}/{completionItems.length}
                  </span>
                </div>
                <div className="cd-completion__sub">
                  {completedCount === completionItems.length
                    ? t?.completion?.done
                    : t?.completion?.hint}
                </div>
              </div>
            </div>

            <div className="cd-completion__chips">
              {completionItems.map((item) =>
                item.done ? (
                  <span key={item.id} className="cd-tag cd-tag--accent cd-completion__chip">
                    <IconCheck />
                    {item.label}
                  </span>
                ) : (
                  <button
                    key={item.id}
                    type="button"
                    className="cd-tag cd-tag--muted cd-completion__chip cd-completion__chip--todo"
                    onClick={() => setShowEditModal(true)}
                  >
                    <IconPlus size={13} />
                    {item.label}
                  </button>
                )
              )}
            </div>
          </div>
        </section>

        {/* ══ GRILLE PRINCIPALE ══ */}
        <section className="cd-profile__shell cd-section cd-main">
          <div className="cd-col">
            {/* À propos */}
            <div>
              <div className="cd-section__head">
                <h2 className="cd-section__title">{t?.Aboutme ?? "À propos de moi"}</h2>
                <button type="button" className="cd-link" onClick={() => setShowEditModal(true)}>
                  {t?.edit ?? "Modifier"}
                </button>
              </div>
              <div className="cd-card">
                {currentClient?.bio ? (
                  <p className="cd-about">{currentClient.bio}</p>
                ) : (
                  <p className="cd-about cd-about--empty">{t?.bioEmpty}</p>
                )}
              </div>
            </div>

            {/* Mes voyages */}
            <div className="cd-section">
              <div className="cd-section__head">
                <h2 className="cd-section__title">{t?.trips?.title ?? "Mes voyages"}</h2>
                <Link className="cd-link" to={routes.userreservations}>
                  {t?.trips?.all ?? "Tout l'historique"} →
                </Link>
              </div>

              <div className="cd-card cd-trips">
                {tripsLoading ? (
                  <div style={{ padding: "10px 0" }}>
                    <div className="cd-skel cd-skel--row" />
                    <div className="cd-skel cd-skel--row" />
                  </div>
                ) : trips.length === 0 ? (
                  <div className="cd-empty">
                    <div className="cd-empty__title">{t?.trips?.emptyTitle}</div>
                    <div>{t?.trips?.emptyText}</div>
                    <Link className="cd-btn cd-btn--primary" to={routes.listingGrid}>
                      {t?.quick?.browse ?? "Explorer les voitures"}
                    </Link>
                  </div>
                ) : (
                  <table>
                    <thead>
                      <tr>
                        <th>{t?.trips?.vehicle ?? "Véhicule"}</th>
                        <th>{t?.trips?.city ?? "Ville"}</th>
                        <th>{t?.trips?.dates ?? "Dates"}</th>
                        <th className="cd-trips__status">{t?.trips?.status ?? "Statut"}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {trips.map((trip) => {
                        const vehicle = trip.car || trip.bike;
                        const image = vehicleImage(vehicle?.images);
                        const status = TRIP_STATUS[trip.status] ?? { key: "pending", tone: "neutral" as const };
                        return (
                          <tr key={trip._id}>
                            <td data-label={t?.trips?.vehicle}>
                              <div className="cd-trips__vehicle">
                                {image ? (
                                  <img className="cd-trips__thumb" src={image} alt="" loading="lazy" />
                                ) : (
                                  <span className="cd-trips__thumb" aria-hidden="true" />
                                )}
                                <div>
                                  <div className="cd-trips__name">
                                    {vehicle?.name ?? t?.trips?.vehicle}
                                  </div>
                                  {trip.bike && (
                                    <div className="cd-trips__sub">{t?.trips?.bike ?? "Moto"}</div>
                                  )}
                                </div>
                              </div>
                            </td>
                            <td data-label={t?.trips?.city}>{vehicle?.city ?? "—"}</td>
                            <td data-label={t?.trips?.dates}>
                              {formatTripDates(trip.startDate, trip.returnDate)}
                            </td>
                            <td data-label={t?.trips?.status} className="cd-trips__status">
                              <span className={`cd-tag cd-tag--${status.tone}`}>
                                {t?.trips?.statuses?.[status.key] ?? status.key}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )}
              </div>
            </div>

            {/* Mes favoris */}
            <div className="cd-section">
              <div className="cd-section__head">
                <h2 className="cd-section__title">{t?.favorites?.title ?? "Mes favoris"}</h2>
                <Link className="cd-link" to={routes.userWishlist}>
                  {t?.favorites?.all ?? "Voir tout"} →
                </Link>
              </div>

              {favoritesLoading ? (
                <div className="cd-favs">
                  <div className="cd-skel cd-skel--card" />
                  <div className="cd-skel cd-skel--card" />
                  <div className="cd-skel cd-skel--card" />
                </div>
              ) : favorites.length === 0 ? (
                <div className="cd-card cd-empty">
                  <div className="cd-empty__title">{t?.favorites?.emptyTitle}</div>
                  <div>{t?.favorites?.emptyText}</div>
                  <Link className="cd-btn cd-btn--primary" to={routes.listingGrid}>
                    {t?.quick?.browse ?? "Explorer les voitures"}
                  </Link>
                </div>
              ) : (
                <div className="cd-favs">
                  {favorites.map((vehicle) => {
                    const image = vehicleImage(vehicle.images);
                    const price = vehicle.pricePerDay ?? vehicle.price;
                    return (
                      <Link
                        key={vehicle._id}
                        // La route est `/listings/listing-details/:id` (paramètre de
                        // chemin) et la page résout aussi bien une voiture qu'une moto.
                        to={`${routes.listingDetails}/${vehicle._id}`}
                        className="cd-card cd-favs__card"
                      >
                        <div className="cd-favs__media">
                          {image && (
                            <img className="cd-favs__img" src={image} alt="" loading="lazy" />
                          )}
                          <span className="cd-favs__heart" aria-hidden="true">
                            <IconHeartFilled />
                          </span>
                        </div>
                        <div className="cd-favs__body">
                          <div className="cd-favs__name">{vehicle.name}</div>
                          <div className="cd-favs__city">{vehicle.city}</div>
                          {typeof price === "number" && (
                            <div className="cd-favs__price">
                              <strong>{price} MAD</strong>
                              <span> / {t?.favorites?.perDay ?? "jour"}</span>
                            </div>
                          )}
                        </div>
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* ── colonne latérale ── */}
          <aside className="cd-aside">
            {/* Langues parlées */}
            <div className="cd-card cd-langs">
              <div className="cd-langs__head">
                <IconLanguages />
                <h3 className="cd-langs__title">{t?.languages?.title ?? "Langues parlées"}</h3>
              </div>

              {languages.length === 0 ? (
                <div className="cd-langs__empty">{t?.languages?.empty}</div>
              ) : (
                <div className="cd-langs__list">
                  {languages.map((lang, index) => (
                    <div className="cd-langs__row" key={`${lang.name}-${index}`}>
                      <span className="cd-langs__name">{lang.name}</span>
                      <span className="cd-langs__right">
                        <span className="cd-tag cd-tag--accent">
                          {t?.languages?.levels?.[lang.level] ?? lang.level}
                        </span>
                        <button
                          type="button"
                          className="cd-langs__remove"
                          onClick={() => removeLanguage(index)}
                          disabled={langSaving}
                          aria-label={`${t?.languages?.remove ?? "Retirer"} ${lang.name}`}
                        >
                          <IconClose />
                        </button>
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {langError && <div className="cd-langs__error">{langError}</div>}

              <div className="cd-langs__form">
                <input
                  className="cd-input"
                  value={langDraft}
                  onChange={(e) => setLangDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addLanguage();
                    }
                  }}
                  placeholder={t?.languages?.placeholder ?? "Ajouter une langue…"}
                  maxLength={40}
                  aria-label={t?.languages?.placeholder ?? "Ajouter une langue"}
                />
                <select
                  className="cd-input cd-input--select"
                  value={levelDraft}
                  onChange={(e) => setLevelDraft(e.target.value as LanguageLevel)}
                  aria-label={t?.languages?.level ?? "Niveau"}
                >
                  {LANGUAGE_LEVELS.map((level) => (
                    <option key={level} value={level}>
                      {t?.languages?.levels?.[level] ?? level}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                className="cd-btn cd-btn--primary cd-btn--block"
                onClick={addLanguage}
                disabled={langSaving || !langDraft.trim()}
              >
                <IconPlus />
                {langSaving ? t?.languages?.saving ?? "Enregistrement…" : t?.languages?.add ?? "Ajouter la langue"}
              </button>
            </div>

            {/* Besoin d'aide + FAQ */}
            <div className="cd-card cd-support cd-section">
              <div className="cd-support__head">
                <IconBell />
                <h3 className="cd-support__title">{t?.needHelp ?? "Besoin d'aide ?"}</h3>
              </div>
              <p className="cd-support__text">{t?.supportDesc}</p>

              <div className="cd-support__actions">
                <a className="cd-btn cd-btn--primary cd-btn--block" href={`tel:${SUPPORT_PHONE}`}>
                  <IconPhone />
                  {t?.callButton ?? "Appeler"} +212 675 888 161
                </a>
                <a
                  className="cd-btn cd-btn--block"
                  href={SUPPORT_WHATSAPP}
                  target="_blank"
                  rel="noreferrer"
                >
                  <IconChat />
                  {t?.whatsappButton ?? "WhatsApp"}
                </a>
              </div>

              {faqs.length > 0 && (
                <>
                  <div className="cd-support__rule" />
                  <div className="cd-support__faqTitle">{t?.faqTitle ?? "Questions fréquentes"}</div>
                  {faqs.map((faq, index) => (
                    <details className="cd-faq" key={index}>
                      <summary>{faq.q}</summary>
                      <p>{faq.a}</p>
                    </details>
                  ))}
                </>
              )}
            </div>
          </aside>
        </section>
      </div>

      <Footer />

      <EditProfileModal
        isOpen={showEditModal}
        onClose={() => setShowEditModal(false)}
        client={currentClient}
        onUpdate={(updated: any) => {
          updateClient(updated);
          setAvatarFailed(false);
        }}
      />
    </>
  );
};

export default Profile;
