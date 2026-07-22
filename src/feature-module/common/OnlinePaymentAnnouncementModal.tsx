import React from "react";
import { useLanguage } from "../../core/context/LanguageContext";
import "./OnlinePaymentAnnouncementModal.css";

interface OnlinePaymentAnnouncementModalProps {
  show: boolean;
  onClose: () => void;
  variant?: "vehicles" | "activities";
}

const OnlinePaymentAnnouncementModal: React.FC<OnlinePaymentAnnouncementModalProps> = ({
  show,
  onClose,
  variant = "vehicles",
}) => {
  const { translations } = useLanguage();
  const isActivities = variant === "activities";
  const t = isActivities
    ? translations.activitiesAnnouncementPopup || {}
    : translations.onlinePaymentPopup || {};

  if (!show) return null;

  return (
    <div
      className="cardnd-opa-backdrop"
      onClick={onClose}
    >
      <div
        className={`cardnd-opa-dialog${isActivities ? " cardnd-opa-dialog--activities" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-label={
          t.title ||
          (isActivities ? "Réservez votre expérience" : "Nouveau : paiement en ligne")
        }
        onClick={(e) => e.stopPropagation()}
      >
        <div className={`cardnd-opa-logo${isActivities ? " cardnd-opa-logo--activities" : ""}`}>
          {isActivities ? (
            <div className="cardnd-opa-activities-stage" aria-hidden="true">
              <div className="cardnd-opa-activities-cloud cardnd-opa-activities-cloud--one" />
              <div className="cardnd-opa-activities-cloud cardnd-opa-activities-cloud--two" />
              <div className="cardnd-opa-activities-sun" />

              <div className="cardnd-opa-balloon-arrival">
                <div className="cardnd-opa-balloon-float">
                  <svg className="cardnd-opa-balloon" viewBox="0 0 120 172">
                    <defs>
                      <clipPath id="cardnd-opa-balloon-envelope">
                        <path d="M60 8C90 8 110 32 110 62c0 30-26 56-50 70C36 118 10 92 10 62 10 32 30 8 60 8Z" />
                      </clipPath>
                    </defs>
                    <g clipPath="url(#cardnd-opa-balloon-envelope)">
                      <rect width="120" height="140" fill="#F4576A" />
                      <path d="M60 4C40 40 40 100 60 136 40 130 20 100 20 62 20 30 38 8 60 4Z" fill="#FFB84D" />
                      <path d="M60 4C80 40 80 100 60 136 80 130 100 100 100 62 100 30 82 8 60 4Z" fill="#FFB84D" />
                      <path d="M60 4C50 44 50 96 60 136 50 96 50 44 60 4Z" fill="#1F7A5A" stroke="#1F7A5A" strokeWidth="14" />
                    </g>
                    <path d="M60 8C90 8 110 32 110 62c0 30-26 56-50 70C36 118 10 92 10 62 10 32 30 8 60 8Z" fill="none" stroke="rgba(74,39,18,.2)" strokeWidth="2" />
                    <g className="cardnd-opa-balloon-mark" fill="none" stroke="#FFF" strokeLinecap="round">
                      <path d="M40 74Q60 44 80 74" strokeWidth="5" />
                      <circle cx="46" cy="78" r="9" strokeWidth="5" />
                      <circle cx="74" cy="78" r="9" strokeWidth="5" />
                    </g>
                    <path d="M46 128 52 150M74 128 68 150" stroke="#7A5A3A" strokeWidth="2" />
                    <rect x="50" y="150" width="20" height="14" rx="2" fill="#8A5329" />
                  </svg>
                </div>
              </div>

              <svg
                className="cardnd-opa-activities-dunes"
                viewBox="0 0 300 150"
                preserveAspectRatio="xMidYMax slice"
              >
                <path d="M0 96Q80 62 150 88t150-4v66H0Z" fill="#F0B24A" />
                <path d="M0 122Q90 96 170 116t130-4v38H0Z" fill="#E0912F" />
              </svg>

              <div className="cardnd-opa-camel-arrival">
                <img
                  className="cardnd-opa-camel"
                  src="/assets/img/activities/camel-walking.png"
                  alt=""
                />
              </div>

              <div className="cardnd-opa-activities-badge">
                <strong>−5%</strong>
                <span>{t.discountLabel || "sur la voiture"}</span>
              </div>
            </div>
          ) : (
            <div className="cardnd-opa-stage">
              <div className="cardnd-opa-ground" />
              <div className="cardnd-opa-roof">
                <svg viewBox="0 0 200 172" width="190" height="164" aria-hidden="true">
                  <path
                    d="M50 72 L72 30 Q79 16 96 16 L104 16 Q121 16 128 30 L150 72"
                    fill="none"
                    stroke="#14532D"
                    strokeWidth="13"
                    strokeLinecap="round"
                  />
                </svg>
              </div>
              <div className="cardnd-opa-wheel-l">
                <svg viewBox="0 0 80 80" width="76" height="76" aria-hidden="true">
                  <circle cx="40" cy="40" r="32" fill="none" stroke="#14532D" strokeWidth="13" />
                  <g className="cardnd-opa-spokes-l">
                    <line x1="40" y1="24" x2="40" y2="56" stroke="#14532D" strokeWidth="4" strokeLinecap="round" />
                    <line x1="24" y1="40" x2="56" y2="40" stroke="#14532D" strokeWidth="4" strokeLinecap="round" />
                  </g>
                </svg>
              </div>
              <div className="cardnd-opa-wheel-r">
                <svg viewBox="0 0 80 80" width="76" height="76" aria-hidden="true">
                  <circle cx="40" cy="40" r="32" fill="none" stroke="#14532D" strokeWidth="13" />
                  <g className="cardnd-opa-spokes-r">
                    <line x1="40" y1="24" x2="40" y2="56" stroke="#14532D" strokeWidth="4" strokeLinecap="round" />
                    <line x1="24" y1="40" x2="56" y2="40" stroke="#14532D" strokeWidth="4" strokeLinecap="round" />
                  </g>
                </svg>
              </div>
            </div>
          )}
          {!isActivities && <div className="cardnd-opa-word">Cardnd</div>}
        </div>

        <div className="cardnd-opa-content">
          <button
            type="button"
            className="cardnd-opa-close"
            aria-label={t.close || "Fermer"}
            onClick={onClose}
          >
            &#10005;
          </button>
          <span className="cardnd-opa-tag">
            {t.tag || (isActivities ? "Nouveau — expériences en ligne" : "Nouveau — paiement en ligne")}
          </span>
          <h2 className="cardnd-opa-title">
            {isActivities ? (
              <>
                <span className="cardnd-opa-activities-title-main">
                  {t.title || "Réservez votre expérience."}
                </span>
                <span className="cardnd-opa-activities-title-benefit">
                  {t.titleLine2 || "Roulez à −5 %."}
                </span>
              </>
            ) : (
              <>
                {t.title || "Votre voiture, réservée."}
                <br />
                {t.titleLine2 || "Avant même votre arrivée."}
              </>
            )}
          </h2>
          <p className="cardnd-opa-text">
            {t.description ||
              (isActivities
                ? "Payez votre expérience intégralement en ligne, puis profitez de 5 % de réduction sur la voiture Cardnd de votre choix."
                : "Payez une petite partie en ligne pour réserver. Le reste ? À l'agence, clés en main, contrat signé.")}
          </p>
        </div>
      </div>
    </div>
  );
};

export default OnlinePaymentAnnouncementModal;
