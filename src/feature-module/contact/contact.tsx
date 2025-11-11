import React, { useEffect, useState, useCallback } from "react";
import AOS from "aos";
import "aos/dist/aos.css";
import { toast, ToastContainer } from "react-toastify";
import axios from "axios";
import BASE_URL from "../../config";
import "react-toastify/dist/ReactToastify.css";
import { Helmet } from "react-helmet";
import { useLanguage } from "../../core/context/LanguageContext";
import Header2 from "../common/header2";
import Footer from "../common/footer";

const APP_GREEN = "#065A2B";
const APP_RED = "#B91C1C"; // modal error color

/* ------------------------- Feedback Modal (FR) ------------------------- */
type FeedbackModalProps = {
  show: boolean;
  onClose: () => void;
  variant: "success" | "error";
  title: string;
  body: string;
};

const FeedbackModal: React.FC<FeedbackModalProps> = ({
  show,
  onClose,
  variant,
  title,
  body,
}) => {
  const [animate, setAnimate] = useState(false);
  const onKey = useCallback(
    (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    },
    [onClose]
  );

  useEffect(() => {
    if (!show) return;
    const t = setTimeout(() => setAnimate(true), 15);
    window.addEventListener("keydown", onKey);
    return () => {
      clearTimeout(t);
      setAnimate(false);
      window.removeEventListener("keydown", onKey);
    };
  }, [show, onKey]);

  if (!show) return null;

  const color = variant === "success" ? APP_GREEN : APP_RED;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="feedback-title"
      onClick={onClose}
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(0,0,0,0.35)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 9999,
        padding: 16,
        opacity: animate ? 1 : 0,
        transition: "opacity 220ms ease",
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: "100%",
          maxWidth: 460,
          background: "#fff",
          borderRadius: 16,
          overflow: "hidden",
          boxShadow: "0 10px 25px rgba(0,0,0,0.15), 0 4px 12px rgba(0,0,0,0.12)",
          transform: animate ? "translateY(0) scale(1)" : "translateY(12px) scale(0.98)",
          opacity: animate ? 1 : 0,
          transition: "opacity 240ms ease, transform 240ms ease",
        }}
      >
        {/* Header */}
        <div
          style={{
            background: color,
            padding: 28,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <div
            style={{
              width: 96,
              height: 96,
              borderRadius: "50%",
              border: "4px solid #fff",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            {variant === "success" ? (
              <svg
                width="58"
                height="58"
                viewBox="0 0 24 24"
                fill="none"
                stroke="#ffffff"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M20 6L9 17l-5-5" />
              </svg>
            ) : (
              <svg
                width="58"
                height="58"
                viewBox="0 0 24 24"
                fill="none"
                stroke="#ffffff"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M18 6L6 18M6 6l12 12" />
              </svg>
            )}
          </div>
        </div>

        {/* Body */}
        <div style={{ padding: "20px 24px 8px", textAlign: "center" }}>
          <h3 id="feedback-title" style={{ marginBottom: 8, color: "#111" }}>
            {title}
          </h3>
          <p style={{ margin: 0, color: "#444" }}>{body}</p>
        </div>

        {/* Footer */}
        <div
          style={{
            padding: "16px 24px 24px",
            display: "flex",
            justifyContent: "center",
          }}
        >
          <button
            type="button"
            onClick={onClose}
            style={{
              appearance: "none",
              border: "none",
              borderRadius: 999,
              padding: "10px 18px",
              fontWeight: 700,
              cursor: "pointer",
              background: color,
              color: "#fff",
            }}
          >
            Fermer
          </button>
        </div>
      </div>
    </div>
  );
};

/* ----------------------------- Page ----------------------------- */
type SubjectOption = { value: string; label: string };

const SUBJECT_OPTIONS: SubjectOption[] = [
  { value: "reservation_issue", label: "Problème de réservation" },
  { value: "payment_issue", label: "Problème de paiement" },
  { value: "cancel_modify", label: "Annulation ou modification de réservation" },
  { value: "availability_pricing", label: "Disponibilité & tarification" },
  { value: "insurance_damage", label: "Assurance / Dégâts / Caution" },
  { value: "agency_verification", label: "Vérification d’agence / Confiance" },
  { value: "tech_support", label: "Support technique (app / connexion)" },
  { value: "agency_onboarding", label: "Devenir agence partenaire" },
  { value: "partnership_press", label: "Partenariat / Presse" },
  { value: "other", label: "Autre" },
];

const Contact: React.FC = () => {
  const { translations } = useLanguage();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [subject, setSubject] = useState(""); // select value
  const [message, setMessage] = useState("");
  const [urgent, setUrgent] = useState(false);

  const [loading, setLoading] = useState(false);
  const [modal, setModal] = useState<{
    open: boolean;
    variant: "success" | "error";
    title: string;
    body: string;
  }>({
    open: false,
    variant: "success",
    title: "",
    body: "",
  });

  useEffect(() => {
    AOS.init({ duration: 1200, once: true });
  }, []);

  const openError = (body: string, title = "Informations manquantes") =>
    setModal({ open: true, variant: "error", title, body });

  const openSuccess = () =>
    setModal({
      open: true,
      variant: "success",
      title: "Super !",
      body:
        "Votre message a été envoyé avec succès. Notre équipe vous répondra très rapidement.",
    });

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (loading) return;

    // Client-side guard to avoid server errors if fields are empty.
    if (!message.trim()) {
      openError("Merci d’indiquer votre message.");
      return;
    }
    if (!subject) {
      openError("Veuillez sélectionner un sujet.");
      return;
    }
    if (!name.trim() || !email.trim()) {
      openError("Veuillez remplir les champs Nom et E-mail.");
      return;
    }

    setLoading(true);
    try {
      const finalSubject = `${urgent ? "[URGENT] " : ""}${
        SUBJECT_OPTIONS.find((o) => o.value === subject)?.label ||
        subject ||
        "Message"
      }`;

      const messageWithMeta = (phone ? `Téléphone: ${phone}\n\n` : "") + message;

      await axios.post(`${BASE_URL}/api/send-email`, {
        name,
        email,
        subject: finalSubject,
        message: messageWithMeta,
      });

      setName("");
      setEmail("");
      setPhone("");
      setSubject("");
      setMessage("");
      setUrgent(false);

      openSuccess();
    } catch (error) {
      console.error("There was an error sending the email!", error);
      toast.error("Échec de l’envoi du message.");
    } finally {
      setLoading(false);
    }
  };

  // Shared styles
  const cardStyle: React.CSSProperties = {
    background: "#fff",
    borderRadius: 12,
    border: "1px solid rgba(0,0,0,0.06)",
    boxShadow: "0 10px 22px rgba(0,0,0,0.06)",
  };

  const labelCss: React.CSSProperties = { fontWeight: 600, marginBottom: 6 };
  const inputCss: React.CSSProperties = {
    height: 44,
    borderRadius: 10,
    borderColor: "rgba(0,0,0,0.12)",
  };

  return (
    <div className="main-wrapper">
      <Header2 />

      {/* Error toasts only */}
      <ToastContainer />

      <Helmet>
        <title>{translations?.contact?.pageTitle || "Contactez-nous | Cardnd"}</title>
        <meta
          name="description"
          content={
            translations?.contact?.description ||
            "Besoin d’aide pour une réservation ou un paiement ? Contactez Cardnd."
          }
        />
        <link rel="canonical" href="https://cardnd.com/contact-us" />
      </Helmet>

      <section
        className="contact-section"
        style={{
          paddingTop: 40,
          paddingBottom: 60,
          background:
            "linear-gradient(180deg, rgba(6,90,43,0.04) 0%, rgba(6,90,43,0) 60%)",
        }}
      >
        <div className="container">
          <div className="row justify-content-center g-4">
            {/* ---------------- Left: Support Cards ---------------- */}
            <div className="col-lg-4 col-md-10" data-aos="fade-right">
              {/* Phone */}
              <div style={{ ...cardStyle, padding: 18, marginBottom: 16 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                  <div
                    style={{
                      width: 40,
                      height: 40,
                      borderRadius: 12,
                      background: APP_GREEN,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                    aria-hidden
                  >
                    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2">
                      <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.8 19.8 0 0 1-8.63-3.07A19.5 19.5 0 0 1 3.17 9.81 19.8 19.8 0 0 1 .1 1.18 2 2 0 0 1 2.11-.99h3a2 2 0 0 1 2 1.72c.12.9.3 1.78.56 2.64a2 2 0 0 1-.45 2.11L6.1 6.34a16 16 0 0 0 7.56 7.56l.85-1.12a2 2 0 0 1 2.11-.45c.86.26 1.74.44 2.64.56A2 2 0 0 1 22 16.92z" />
                    </svg>
                  </div>
                  <div>
                    <div style={{ fontWeight: 700, color: "#0f172a" }}>Assistance téléphonique</div>
                    <div style={{ fontSize: 12, color: "#64748b" }}>Réponse rapide</div>
                  </div>
                </div>
                <div style={{ marginTop: 12, display: "grid", gap: 6 }}>
                  <a href="tel:+212708129950" style={{ textDecoration: "none", color: "#0f172a", fontWeight: 600 }}>
                    +212-708129950
                  </a>
                  <div style={{ color: "#64748b", fontSize: 13 }}>
                    Appelez-nous pour une assistance urgente.
                  </div>
                </div>
              </div>

              {/* Email */}
              <div style={{ ...cardStyle, padding: 18 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                  <div
                    style={{
                      width: 40,
                      height: 40,
                      borderRadius: 12,
                      background: APP_GREEN,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                    aria-hidden
                  >
                    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2">
                      <path d="M4 4h16v16H4z" />
                      <path d="m22 6-10 7L2 6" />
                    </svg>
                  </div>
                  <div>
                    <div style={{ fontWeight: 700, color: "#0f172a" }}>Assistance e-mail</div>
                    <div style={{ fontSize: 12, color: "#64748b" }}>Réponse sous 24h</div>
                  </div>
                </div>
                <div style={{ marginTop: 12, display: "grid", gap: 6 }}>
                  <a
                    href="mailto:contact.cardnd@gmail.com"
                    style={{ textDecoration: "none", color: "#0f172a", fontWeight: 600 }}
                  >
                    contact.cardnd@gmail.com
                  </a>
                  <div style={{ color: "#64748b", fontSize: 13 }}>
                    Pour toute question ou suivi de dossier.
                  </div>
                </div>
              </div>
            </div>

            {/* ---------------- Right: Form ---------------- */}
            <div className="col-lg-8 col-md-10" data-aos="fade-left">
              <div style={{ ...cardStyle, padding: 24 }}>
                <h2 className="mb-2" style={{ fontWeight: 700 }}>Contactez-nous</h2>
                <p className="text-muted mb-4" style={{ fontSize: 14 }}>
                  Avez-vous un souci de réservation, de paiement ou de compte ? Envoyez-nous un message.
                </p>

                <form onSubmit={handleSubmit} noValidate>
                  <div className="row g-3">
                    <div className="col-md-6">
                      <label style={labelCss}>
                        {translations?.contact?.name || "Nom et prénom"} <span className="text-danger">*</span>
                      </label>
                      <input
                        type="text"
                        className="form-control"
                        style={inputCss}
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Ex. John Doe"
                        required
                      />
                    </div>

                    <div className="col-md-6">
                      <label style={labelCss}>
                        {translations?.contact?.email || "E-mail"} <span className="text-danger">*</span>
                      </label>
                      <input
                        type="email"
                        className="form-control"
                        style={inputCss}
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="name@example.com"
                        required
                      />
                    </div>

                    <div className="col-md-6">
                      <label style={labelCss}>Téléphone</label>
                      <input
                        type="tel"
                        className="form-control"
                        style={inputCss}
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="+212 6XX XX XX XX"
                      />
                    </div>

                    <div className="col-md-6">
                      <label style={labelCss}>
                        Sujet <span className="text-danger">*</span>
                      </label>
                      <select
                        className="form-select"
                        style={{ ...inputCss, height: 44 }}
                        value={subject}
                        onChange={(e) => setSubject(e.target.value)}
                        required
                      >
                        <option value="" disabled>
                          Sélectionnez un sujet
                        </option>
                        {SUBJECT_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="col-12">
                      <label style={labelCss}>
                        {translations?.contact?.comments || "Message"} <span className="text-danger">*</span>
                      </label>
                      <textarea
                        className="form-control"
                        rows={5}
                        value={message}
                        onChange={(e) => setMessage(e.target.value)}
                        placeholder="Décrivez votre demande en détail…"
                        required
                        style={{ borderRadius: 12, borderColor: "rgba(0,0,0,0.12)" }}
                      />
                    </div>

                    <div className="col-12">
                      <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 14 }}>
                        <input
                          type="checkbox"
                          checked={urgent}
                          onChange={(e) => setUrgent(e.target.checked)}
                        />
                        Ceci est un sujet urgent nécessitant une attention immédiate
                      </label>
                    </div>

                    <div className="col-12 d-flex justify-content-end">
                      <button
                        type="submit"
                        className="btn"
                        disabled={loading}
                        style={{
                          background: loading ? "#999" : APP_GREEN,
                          borderColor: APP_GREEN,
                          color: "#fff",
                          fontWeight: 700,
                          padding: "10px 18px",
                          borderRadius: 999,
                          minWidth: 160,
                          display: "inline-flex",
                          alignItems: "center",
                          justifyContent: "center",
                          gap: 8,
                        }}
                      >
                        {loading ? (
                          "Envoi…"
                        ) : (
                          <>
                            <svg
                              width="16"
                              height="16"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              aria-hidden="true"
                            >
                              <path d="M22 2L11 13" />
                              <path d="M22 2l-7 20-4-9-9-4 20-7z" />
                            </svg>
                            Envoyer le message
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </form>

                <hr className="mt-4 mb-3" />
                <div style={{ fontSize: 13, color: "#64748b" }}>
                  Besoin d’aide tout de suite ? Appelez-nous au{" "}
                  <a href="tel:+212708129950" style={{ color: APP_GREEN, fontWeight: 700 }}>
                    +212-708282195
                  </a>{" "}
                  ou écrivez à{" "}
                  <a href="mailto:contact.cardnd@gmail.com" style={{ color: APP_GREEN, fontWeight: 700 }}>
                    contact.cardnd@gmail.com
                  </a>.
                </div>
              </div>
            </div>
            {/* /Right */}
          </div>
        </div>
      </section>

      <Footer />

      {/* Feedback Modal: success or error */}
      <FeedbackModal
        show={modal.open}
        variant={modal.variant}
        title={modal.title}
        body={modal.body}
        onClose={() => setModal((m) => ({ ...m, open: false }))}
      />
    </div>
  );
};

export default Contact;
