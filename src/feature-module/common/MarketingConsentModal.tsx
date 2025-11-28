import React, { useState } from "react";
import BASE_URL from "../../config";
import { useLanguage } from "../../core/context/LanguageContext";

interface MarketingConsentModalProps {
  show: boolean;
  onAccept: () => void;
  onDismiss: () => void;
}

const MarketingConsentModal: React.FC<MarketingConsentModalProps> = ({
  show,
  onAccept,
  onDismiss,
}) => {
  const [loading, setLoading] = useState(false);
  const { translations } = useLanguage();
  if (!show) return null;

  const handleAccept = async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem('jwt_token');      
      const response = await fetch(`${BASE_URL}/api/client/auth/marketing-consent`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${token}`
        },
        body: JSON.stringify({ marketingConsent: true }),
      });
      
      const data = await response.json();
      if (response.ok) {
        console.log('[Marketing Modal] Successfully updated consent');
        onAccept();
      } else {
        console.error("[Marketing Modal] Failed to update consent:", data);
        onAccept();
      }
    } catch (error) {
      console.error("[Marketing Modal] Error updating consent:", error);
      onAccept();
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 9999,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "16px",
      }}
      onClick={onDismiss}
    >
      {/* Backdrop with blur */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          backgroundColor: "rgba(0, 0, 0, 0.10)",
          backdropFilter: "blur(4px)",
          animation: "fadeIn 0.25s ease-out",
        }}
      />

      {/* Modal Card */}
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          position: "relative",
          backgroundColor: "#ffffff",
          borderRadius: "20px",
          maxWidth: "440px",
          width: "100%",
          padding: "36px 32px",
          boxShadow: "0 25px 50px -12px rgba(0, 0, 0, 0.15)",
          animation: "slideUp 0.3s ease-out",
        }}
      >
        {/* Logo */}
        <div
          style={{
            textAlign: "center",
            marginBottom: "24px",
          }}
        >
          <img
            src="/assets/img/logon.svg"
            alt="Cardnd Logo"
            style={{
              height: "50px",
              width: "auto",
              maxWidth: "100%",
            }}
          />
        </div>

        {/* Title */}
        <h2
          style={{
            fontSize: "22px",
            fontWeight: "700",
            color: "#1e293b",
            textAlign: "center",
            marginBottom: "12px",
            lineHeight: "1.3",
          }}
        >
          {translations.marketingConsent?.title || "Ne manquez aucune promotion !"}
        </h2>

        {/* Description */}
        <p
          style={{
            fontSize: "15px",
            color: "#64748b",
            textAlign: "center",
            marginBottom: "32px",
            lineHeight: "1.6",
          }}
        >
          {translations.marketingConsent?.description ||
            "Acceptez de recevoir nos offres exclusives et promotions par email. Vous pouvez vous désinscrire à tout moment."}
        </p>

        {/* Buttons */}
        <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
          {/* Accept Button */}
          <button
            onClick={handleAccept}
            disabled={loading}
            style={{
              backgroundColor: loading ? "#94a3b8" : "#0A7A3C",
              color: "#fff",
              border: "none",
              borderRadius: "12px",
              padding: "16px 24px",
              fontSize: "16px",
              fontWeight: "600",
              cursor: loading ? "not-allowed" : "pointer",
              transition: "all 0.2s ease",
              boxShadow: loading ? "none" : "0 4px 12px rgba(10, 122, 60, 0.3)",
            }}
            onMouseOver={(e) => {
              if (!loading) {
                e.currentTarget.style.backgroundColor = "#096633";
                e.currentTarget.style.transform = "translateY(-2px)";
                e.currentTarget.style.boxShadow = "0 6px 16px rgba(10, 122, 60, 0.4)";
              }
            }}
            onMouseOut={(e) => {
              if (!loading) {
                e.currentTarget.style.backgroundColor = "#0A7A3C";
                e.currentTarget.style.transform = "translateY(0)";
                e.currentTarget.style.boxShadow = "0 4px 12px rgba(10, 122, 60, 0.3)";
              }
            }}
          >
            {loading
              ? translations.marketingConsent?.accepting || "Enregistrement..."
              : translations.marketingConsent?.acceptButton || "Oui, je veux recevoir les offres"}
          </button>

          {/* Dismiss Button */}
          <button
            onClick={onDismiss}
            disabled={loading}
            style={{
              backgroundColor: "transparent",
              color: "#64748b",
              border: "none",
              borderRadius: "12px",
              padding: "12px 24px",
              fontSize: "15px",
              fontWeight: "500",
              cursor: loading ? "not-allowed" : "pointer",
              transition: "all 0.2s ease",
            }}
            onMouseOver={(e) => {
              if (!loading) {
                e.currentTarget.style.backgroundColor = "#f1f5f9";
              }
            }}
            onMouseOut={(e) => {
              if (!loading) {
                e.currentTarget.style.backgroundColor = "transparent";
              }
            }}
          >
            {translations.marketingConsent?.dismissButton || "Peut-être plus tard"}
          </button>
        </div>

        {/* Privacy Notice */}
        <p
          style={{
            fontSize: "12px",
            color: "#94a3b8",
            textAlign: "center",
            marginTop: "20px",
            lineHeight: "1.5",
          }}
        >
          {translations.marketingConsent?.privacy ||
            "Vos données sont protégées. Consultez notre "}
          <a
            href="/pages/privacy-policy"
            target="_blank"
            rel="noopener noreferrer"
            style={{
              color: "#0A7A3C",
              textDecoration: "underline",
            }}
          >
            {translations.marketingConsent?.privacyLink || "Politique de Confidentialité"}
          </a>
        </p>
      </div>


      <style>{`
        @keyframes fadeIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        
        @keyframes slideUp {
          from {
            opacity: 0;
            transform: translateY(20px) scale(0.95);
          }
          to {
            opacity: 1;
            transform: translateY(0) scale(1);
          }
        }

        @media (max-width: 640px) {
          [style*="padding: 36px 32px"] {
            padding: 28px 24px !important;
          }
          
          [style*="fontSize: 22px"] {
            font-size: 20px !important;
          }
        }
      `}</style>
    </div>
  );
};

export default MarketingConsentModal;