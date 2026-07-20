import React from "react";
import { useLanguage } from "../../core/context/LanguageContext";
import "./OnlinePaymentAnnouncementModal.css";

interface OnlinePaymentAnnouncementModalProps {
  show: boolean;
  onClose: () => void;
}

const OnlinePaymentAnnouncementModal: React.FC<OnlinePaymentAnnouncementModalProps> = ({
  show,
  onClose,
}) => {
  const { translations } = useLanguage();
  const t = translations.onlinePaymentPopup || {};

  if (!show) return null;

  return (
    <div
      className="cardnd-opa-backdrop"
      onClick={onClose}
    >
      <div
        className="cardnd-opa-dialog"
        role="dialog"
        aria-modal="true"
        aria-label={t.title || "Nouveau : paiement en ligne"}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="cardnd-opa-logo">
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
          <div className="cardnd-opa-word">Cardnd</div>
        </div>

        <div className="cardnd-opa-content">
          <button
            className="cardnd-opa-close"
            aria-label={t.close || "Fermer"}
            onClick={onClose}
          >
            &#10005;
          </button>
          <span className="cardnd-opa-tag">
            {t.tag || "Nouveau — paiement en ligne"}
          </span>
          <h2 className="cardnd-opa-title">
            {t.title || "Votre voiture, réservée."}
            <br />
            {t.titleLine2 || "Avant même votre arrivée."}
          </h2>
          <p className="cardnd-opa-text">
            {t.description ||
              "Payez une petite partie en ligne pour réserver. Le reste ? À l'agence, clés en main, contrat signé."}
          </p>
        </div>
      </div>
    </div>
  );
};

export default OnlinePaymentAnnouncementModal;
