import React, { useState, useEffect } from "react";
import Header2 from "../../common/header2";
import "../../../style/scss/pages/profile.scss";
import { useAuth } from "../../../core/context/AuthContext";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { all_routes } from "../../router/all_routes";
import { useLanguage } from "../../../core/context/LanguageContext";
import Footer from "../../common/footer";
import axios from "axios";
import BASE_URL from "../../../config"; // ← adjust if needed
import EditProfileModal from "./EditProfileModal";

/** Design tokens */
const PRIMARY = "#065A2B";
const PRIMARY_DARK = "#04421F";

/** Layout (desktop defaults) */
const pageWrap: React.CSSProperties = {
  maxWidth: 1200,
  margin: "24px auto 80px",
  padding: "0 16px",
};
const grid: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "minmax(280px, 360px) 1px 1fr",
  gap: 24,
};
const divider: React.CSSProperties = {
  width: 1,
  background: "linear-gradient(#e5e7eb, #f3f4f6)",
  borderRadius: 1,
};

/** Cards & UI */
const card: React.CSSProperties = {
  background: "#fff",
  border: "1px solid #e5e7eb",
  borderRadius: 16,
  boxShadow: "0 8px 24px rgba(0,0,0,.07)",
};
const leftCard: React.CSSProperties = {
  ...card,
  position: "sticky",
  top: 96,
  padding: 16,
};
const rightHeaderRow: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  marginBottom: 12,
};
const aboutTitle: React.CSSProperties = {
  fontSize: 28,
  fontWeight: 800 as const,
};
const editBtn: React.CSSProperties = {
  padding: "8px 14px",
  borderRadius: 999,
  border: `1px solid ${PRIMARY}`,
  background: "#fff",
  color: PRIMARY,
  fontWeight: 700,
  fontSize: 14,
  lineHeight: "20px",
  cursor: "pointer",
};

/** Typography */
const sectionTitle: React.CSSProperties = {
  fontSize: 18,
  fontWeight: 700 as const,
  margin: "4px 0 12px",
};
const muted: React.CSSProperties = { color: "#6b7280" };

/** Buttons */
const btnRow: React.CSSProperties = {
  display: "flex",
  gap: 10,
  flexWrap: "wrap",
  marginTop: 10,
};
const btn: React.CSSProperties = {
  padding: "10px 14px",
  borderRadius: 10,
  fontWeight: 600,
  fontSize: 14,
  lineHeight: "20px",
  cursor: "pointer",
  border: "1px solid #d1d5db",
  background: "#fff",
};
const btnPrimary: React.CSSProperties = {
  ...btn,
  background: PRIMARY,
  color: "#fff",
  borderColor: PRIMARY_DARK,
  boxShadow: "0 4px 12px rgba(6,90,43,0.25)",
};

/** Support */
const pill: React.CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  gap: 8,
  padding: "10px 12px",
  borderRadius: 12,
  border: "1px dashed #cbd5e1",
  background: "#f8fafc",
};

/** FAQ */
const faqCard: React.CSSProperties = { ...card, padding: 16, marginTop: 16 };
const detailsStyle: React.CSSProperties = {
  borderBottom: "1px solid #f1f5f9",
  padding: "12px 0",
};
const summaryStyle: React.CSSProperties = {
  cursor: "pointer",
  listStyle: "none",
  fontWeight: 600,
};

/** Avatar / Badge */
const avatarWrap: React.CSSProperties = {
  position: "relative",
  width: 96,
  height: 96,
};
const avatarCircle: React.CSSProperties = {
  width: 96,
  height: 96,
  borderRadius: "50%",
  background: "#111827",
  color: "#fff",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  fontSize: 42,
  fontWeight: 800 as const,
};
const avatarImg: React.CSSProperties = {
  width: 96,
  height: 96,
  borderRadius: "50%",
      border: '1px solid #d1d5db',
  objectFit: "cover",
  display: "block",
};
const badge: React.CSSProperties = {
  position: "absolute",
  right: -4,
  bottom: -2,
  width: 24,
  height: 24,
  borderRadius: "50%",
  background: PRIMARY,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  boxShadow: "0 2px 6px rgba(0,0,0,.2)",
};

/** Right card internals */
const profileShell: React.CSSProperties = { ...card, padding: 20 };
const row: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "auto 1fr",
  alignItems: "center",
  gap: 20,
};
const infoCol: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: 16,
};
const userNameStyle: React.CSSProperties = {
  fontSize: 28,
  fontWeight: 800 as const,
  margin: 0,
};
const userLocStyle: React.CSSProperties = { ...muted, marginTop: 2 };
const statsCol: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "1fr 1px 1fr 1px 1fr",
  alignItems: "stretch",
  gap: 12,
};
const statCell: React.CSSProperties = {
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
};
const vSep: React.CSSProperties = { width: 1, background: "#e5e7eb" };
const statNum: React.CSSProperties = { fontSize: 22, fontWeight: 800 as const };
const statLbl: React.CSSProperties = { ...muted, fontSize: 13 };

/** --- Responsive helper (unchanged from your current file) --- */
const useMediaQuery = (query: string) => {
  const getMatch = () =>
    typeof window !== "undefined" ? window.matchMedia(query).matches : false;
  const [matches, setMatches] = useState<boolean>(getMatch);
  useEffect(() => {
    if (typeof window === "undefined") return;
    const m = window.matchMedia(query);
    const handler = () => setMatches(m.matches);
    if (m.addEventListener) m.addEventListener("change", handler);
    else m.addListener(handler);
    return () => {
      if (m.removeEventListener) m.removeEventListener("change", handler);
      else m.removeListener(handler);
    };
  }, [query]);
  return matches;
};

/** Component */
const Profile = () => {
  const routes = all_routes;
  const { translations } = useLanguage();
  const { isAuthenticated, client, updateClient } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [showEditModal, setShowEditModal] = useState(false);
  const [currentClient, setCurrentClient] = useState(client);

  useEffect(() => {
    setCurrentClient(client);
  }, [client]);

  const handleClientUpdate = (updatedClient: any) => {
    console.log("Handling client update:", updatedClient);
    setCurrentClient(updatedClient);
    if (updateClient) {
      updateClient(updatedClient);
    }
  };

  // responsive flags
  const isTablet = useMediaQuery("(max-width: 960px)");
  const isMobile = useMediaQuery("(max-width: 640px)");
  const AVATAR = isMobile ? 72 : 96;

  // --- Partner status (copied from header logic) ---
  const [partnerStatus, setPartnerStatus] = useState<
    "none" | "requested" | "approved" | "rejected"
  >("none");
  const [dashboardUrl, setDashboardUrl] = useState<string | null>(null);
  const [statusLoading, setStatusLoading] = useState<boolean>(false);

  useEffect(() => {
    const loadPartnerStatus = async () => {
      if (!isAuthenticated || !client) return;
      setStatusLoading(true);
      try {
        const token = localStorage.getItem("jwt_token");
        if (!token) {
          setStatusLoading(false);
          return;
        }
        const { data } = await axios.get(
          `${BASE_URL}/api/client/auth/partner/status`,
          {
            headers: { Authorization: `Bearer ${token}` },
          }
        );
        setPartnerStatus(data.partnerStatus);
        setDashboardUrl(data.dashboardUrl);
      } catch (e) {
        console.error("[Profile] partner status fetch failed", e);
      } finally {
        setStatusLoading(false);
      }
    };
    loadPartnerStatus();
  }, [isAuthenticated, client]);

  const [stats, setStats] = useState({
    totalReservations: 0,
    totalReviews: 0,
    statusCounts: { pending: 0, confirmed: 0, cancelled: 0, declined: 0 },
    loading: true,
    error: null as string | null,
  });
  const [monthsOnPlatform, setMonthsOnPlatform] = useState(0);

  /** Redirect unauthenticated users safely */
  useEffect(() => {
    if (!isAuthenticated || !client) {
      navigate("/", { replace: true, state: { from: location } });
    }
  }, [isAuthenticated, client, navigate, location]);

  useEffect(() => {
    if (isAuthenticated && client) {
      fetchClientStats();
      calculateMonthsOnPlatform();
    }
  }, [isAuthenticated, client]);

  useEffect(() => {
    setCurrentClient(client);
  }, [client]);

  const fetchClientStats = async () => {
    try {
      setStats((p) => ({ ...p, loading: true, error: null }));
      const token = localStorage.getItem("jwt_token");
      if (!token) throw new Error("No authentication token found");

      const apiUrl = process.env.REACT_APP_API_URL || "http://localhost:5001";
      const url = `${apiUrl}/api/stats/client/dashboard`;

      const response = await fetch(url, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
      });
      if (!response.ok)
        throw new Error(`HTTP ${response.status}: ${await response.text()}`);

      const data = await response.json();
      if (data && data.summary) {
        setStats({
          totalReservations: data.summary.totalReservations || 0,
          totalReviews: data.summary.totalReviews || 0,
          statusCounts: data.summary.statusCounts || {
            pending: 0,
            confirmed: 0,
            cancelled: 0,
            declined: 0,
          },
          loading: false,
          error: null,
        });
      } else {
        throw new Error("Invalid data structure received from API");
      }
    } catch (e: any) {
      setStats((p) => ({ ...p, loading: false, error: e.message || "Error" }));
    }
  };

  const calculateMonthsOnPlatform = () => {
    if (!client?.createdAt) return setMonthsOnPlatform(1);
    const join = new Date(client.createdAt);
    const now = new Date();
    const months =
      (now.getFullYear() - join.getFullYear()) * 12 +
      (now.getMonth() - join.getMonth());
    setMonthsOnPlatform(Math.max(months, 1));
  };

  const getProfilePictureUrl = (profilePicture: string | undefined): string | null => {
  if (!profilePicture) return null;
  if (profilePicture.startsWith('http')) {
    return profilePicture;
  }
  const apiUrl = process.env.REACT_APP_API_URL || "http://localhost:5001";
  return `${apiUrl}/uploads/profile-pictures/${profilePicture}`;
};


  const getAvatarLetter = (name?: string) =>
    name ? name.charAt(0).toUpperCase() : "A";
  const formatLocation = () => "Morocco";

  const username =
    isAuthenticated && currentClient
      ? currentClient.clientname
      : "No User Found";
  const userLocation = isAuthenticated && client ? formatLocation() : "";

  /** Try common fields that Google OAuth / your API might return */
const getAvatarUrl = (u: any): string | null => {
  const profilePicture = u?.profilePicture ||
    u?.avatarUrl ||
    u?.avatar ||
    u?.imageUrl ||
    u?.image ||
    u?.photoURL ||
    u?.photo ||
    u?.picture ||
    u?.profilePic ||
    u?.profile_picture ||
    u?.profileImageUrl ||
    null;
    
  return getProfilePictureUrl(profilePicture);
};

  const avatarUrl = currentClient ? getAvatarUrl(currentClient) : null;

  /** FAQ (FR) */
  const faqs = [
    {
      q: "Quels documents sont requis ?",
      a: "Carte d’identité ou passeport, permis de conduire valide et carte bancaire au nom du conducteur (ou dépôt en espèces si l’agence l’autorise).",
    },
    {
      q: "Le dépôt de garantie est-il débité ?",
      a: "Généralement, il est pré-autorisé (bloqué) et libéré après le retour si aucun dommage/contravention n’est constaté.",
    },
    {
      q: "Kilométrage et carburant",
      a: "Sauf mention contraire : kilométrage illimité et restitution avec le même niveau de carburant.",
    },
    {
      q: "Assurance et franchise",
      a: "Couverture de base fournie par l’agence. Une franchise peut s’appliquer. Des options pour réduire la franchise peuvent être proposées.",
    },
    {
      q: "Annulation",
      a: "Selon la politique de l’agence (souvent gratuite jusqu’à 24–48h). Les conditions exactes s’affichent avant paiement.",
    },
    {
      q: "Conducteur additionnel",
      a: "Souvent possible avec permis valide ; peut entraîner des frais.",
    },
    {
      q: "Livraison et reprise",
      a: "Souvent disponible (aéroport, hôtel, domicile). Indiquez l’adresse pendant la réservation pour voir disponibilités et frais.",
    },
    {
      q: "Modes de paiement",
      a: "Espèces, carte bancaire ou en ligne (selon l’agence). Frais de service affichés clairement.",
    },
    {
      q: "Âge minimum",
      a: "En général 21 ans (variable selon modèle/agence).",
    },
  ];

  if (!isAuthenticated || !client) return null; // prevent flash while redirecting

  // responsive tweaks
  // const isTablet = useMediaQuery("(max-width: 960px)");
  // const isMobile = useMediaQuery("(max-width: 640px)");

  return (
    <>
      <Header2 />
      <div
        style={{
          ...pageWrap,
          ...(isMobile ? { margin: "12px auto 64px" } : {}),
        }}
      >
        <div
          style={{
            ...grid,
            ...(isTablet ? { gridTemplateColumns: "1fr", gap: 16 } : {}),
          }}
        >
          {/* LEFT : support & FAQ */}
          <aside
            style={{
              ...leftCard,
              ...(isTablet ? { position: "static", top: "auto" } : {}),
              ...(isMobile ? { padding: 12 } : {}),
            }}
          >
            <div style={{ marginBottom: 16 }}>
              <div
                style={{
                  ...sectionTitle,
                  ...(isMobile ? { fontSize: 16 } : {}),
                }}
              >
                Besoin d’aide ?
              </div>
              <div style={{ ...muted, marginBottom: 8 }}>
                Notre équipe vous accompagne 7j/7 pour toute question sur une
                réservation.
              </div>
              <div style={btnRow}>
                <a
                  href="tel:+212675888161"
                  style={{
                    ...btnPrimary,
                    ...(isMobile ? { width: "100%" } : {}),
                  }}
                >
                  Appeler +212 675 888 161
                </a>
                <a
                  href="https://wa.me/212708129950?text=Bonjour%20CarDND%2C%20j%E2%80%99ai%20besoin%20d%E2%80%99aide%20avec%20ma%20r%C3%A9servation."
                  target="_blank"
                  rel="noreferrer"
                  style={{ ...btn, ...(isMobile ? { width: "100%" } : {}) }}
                >
                  WhatsApp +212 708 129 950
                </a>
              </div>
              <div style={{ marginTop: 12 }}>
                <span style={pill}>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                    <path
                      d="M12 2l9 4v6c0 5-3.8 9.7-9 10-5.2-.3-9-5-9-10V6l9-4z"
                      fill={PRIMARY}
                    />
                    <path
                      d="M7 12l3 3 7-7"
                      stroke="#fff"
                      strokeWidth="2"
                      strokeLinecap="round"
                    />
                  </svg>
                  Support fiable et transparent
                </span>
              </div>
            </div>

            <div style={{ ...faqCard, ...(isMobile ? { padding: 12 } : {}) }}>
              <div
                style={{
                  ...sectionTitle,
                  ...(isMobile ? { fontSize: 16 } : {}),
                }}
              >
                Questions fréquentes
              </div>
              {faqs.map((f, idx) => (
                <details
                  key={idx}
                  style={{
                    ...detailsStyle,
                    ...(isMobile ? { padding: "10px 0" } : {}),
                  }}
                >
                  <summary
                    style={{
                      ...summaryStyle,
                      ...(isMobile ? { fontSize: 14 } : {}),
                    }}
                  >
                    {f.q}
                  </summary>
                  <div style={{ ...muted, marginTop: 8 }}>{f.a}</div>
                </details>
              ))}
            </div>
          </aside>

          {/* DIVIDER */}
          <div
            style={{ ...divider, ...(isTablet ? { display: "none" } : {}) }}
          />

          {/* RIGHT : header + profile card */}
          <main style={{ minWidth: 0 }}>
            <div style={rightHeaderRow}>
              <h1
                style={{ ...aboutTitle, ...(isMobile ? { fontSize: 22 } : {}) }}
              >
                {translations?.Profile?.Aboutme ?? "About me"}
              </h1>

              <button
                type="button"
                style={{
                  ...editBtn,
                  ...(isMobile ? { padding: "6px 12px" } : {}),
                }}
                onClick={() => setShowEditModal(true)}
              >
                Edit
              </button>
            </div>

            {/* Profile card */}
            <section
              style={{ ...profileShell, ...(isMobile ? { padding: 14 } : {}) }}
            >
              <div
                style={{
                  ...row,
                  ...(isTablet ? { gridTemplateColumns: "1fr", gap: 14 } : {}),
                }}
              >
                {/* left info (avatar + name) */}
                <div style={{ ...infoCol, ...(isMobile ? { gap: 12 } : {}) }}>
                  <div
                    style={{
                      ...avatarWrap,
                      ...(isMobile ? { width: AVATAR, height: AVATAR } : {}),
                    }}
                  >
                    {avatarUrl ? (
                      <img
                        src={avatarUrl}
                        alt={username}
                        style={{
                          ...avatarImg,
                          ...(isMobile
                            ? { width: AVATAR, height: AVATAR }
                            : {}),
                        }}
                      />
                    ) : (
                      <div
                        style={{
                          ...avatarCircle,
                          ...(isMobile
                            ? { width: AVATAR, height: AVATAR, fontSize: 34 }
                            : {}),
                        }}
                      >
                        {getAvatarLetter(username)}
                      </div>
                    )}
                    <div
                      style={{
                        ...badge,
                        ...(isMobile ? { width: 20, height: 20 } : {}),
                      }}
                    >
                      <svg
                        width={isMobile ? 12 : 14}
                        height={isMobile ? 12 : 14}
                        viewBox="0 0 16 16"
                        fill="none"
                      >
                        <path
                          d="M13.854 4.146a.5.5 0 0 1 0 .708l-7 7a.5.5 0 0 1-.708 0l-3-3a.5.5 0 1 1 .708-.708L6 10.293l6.646-6.647a.5.5 0 0 1 .708 0z"
                          fill="#fff"
                        />
                      </svg>
                    </div>
                  </div>
                  <div>
                    <h2
                      style={{
                        ...userNameStyle,
                        ...(isMobile ? { fontSize: 22 } : {}),
                      }}
                    >
                      {username}
                    </h2>
                    <p style={userLocStyle}>{userLocation}</p>
                  </div>
                </div>

                {/* right stats */}
                <div
                  style={{
                    ...statsCol,
                    ...(isTablet
                      ? { gridTemplateColumns: "1fr 1fr 1fr", gap: 8 }
                      : {}),
                  }}
                >
                  <div style={statCell}>
                    <span
                      style={{
                        ...statNum,
                        ...(isMobile ? { fontSize: 18 } : {}),
                      }}
                    >
                      {stats.loading ? "…" : stats.totalReservations}
                    </span>
                    <span style={statLbl}>
                      {translations?.Profile?.Reservations ?? "Reservations"}
                    </span>
                  </div>
                  <div
                    style={{
                      ...vSep,
                      ...(isTablet ? { display: "none" } : {}),
                    }}
                  />
                  <div style={statCell}>
                    <span
                      style={{
                        ...statNum,
                        ...(isMobile ? { fontSize: 18 } : {}),
                      }}
                    >
                      {stats.loading ? "…" : stats.totalReviews}
                    </span>
                    <span style={statLbl}>
                      {translations?.Profile?.Reviews ?? "Reviews"}
                    </span>
                  </div>
                  <div
                    style={{
                      ...vSep,
                      ...(isTablet ? { display: "none" } : {}),
                    }}
                  />
                  <div style={statCell}>
                    <span
                      style={{
                        ...statNum,
                        ...(isMobile ? { fontSize: 18 } : {}),
                      }}
                    >
                      {monthsOnPlatform}
                    </span>
                    <span style={statLbl}>
                      {(translations?.Profile?.Months ?? "Months on") +
                        " Cardnd"}
                    </span>
                  </div>
                </div>
              </div>

              {/* quick links — now using the same conditional logic as header */}
              <div
                style={{
                  marginTop: 20,
                  display: "flex",
                  gap: 12,
                  flexWrap: "wrap",
                }}
              >
                {partnerStatus === "approved" &&
                dashboardUrl &&
                !statusLoading ? (
                  <a
                    href={dashboardUrl}
                    target="_blank"
                    rel="noreferrer"
                    style={{
                      ...btnPrimary,
                      ...(isMobile ? { width: "100%" } : {}),
                    }}
                  >
                    {translations?.nav?.dashboard || "Mode Agence"}
                  </a>
                ) : (
                  <Link
                    to={routes.becamePartner}
                    className="detail-text become-partner"
                    style={{
                      ...btnPrimary,
                      ...(isMobile ? { width: "100%" } : {}),
                    }}
                  >
                    {translations?.nav?.becamePartner ??
                      translations?.Profile?.Partner ??
                      "Become a partner"}
                  </Link>
                )}

                <Link
                  to={"/"}
                  style={{ ...btn, ...(isMobile ? { width: "100%" } : {}) }}
                >
                  Explorer les voitures
                </Link>
              </div>
            </section>

            {/* Extra details under card */}
            <section
              style={{
                marginTop: 16,
                ...card,
                ...(isMobile ? { padding: 12 } : { padding: 16 }),
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <div className="detail-icon">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                    <path
                      d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z"
                      fill={PRIMARY}
                    />
                  </svg>
                </div>
                <span style={{ fontWeight: 600 }}>
                  {translations?.Profile?.Language ?? "Language"}
                </span>
              </div>
            </section>
            {/* <div>
              {currentClient?.phoneNumber && (
                <p style={userLocStyle}>{currentClient.phoneNumber}</p>
              )}
              {currentClient?.dateOfBirth && (
                <p style={userLocStyle}>
                  {new Date(currentClient.dateOfBirth).toLocaleDateString()}
                </p>
              )}
            </div> */}
          </main>
        </div>
      </div>
      <Footer />
      <EditProfileModal
        isOpen={showEditModal}
        onClose={() => setShowEditModal(false)}
        client={currentClient}
        onUpdate={handleClientUpdate}
      />
    </>
  );
};

export default Profile;
