// src/feature-module/listings/AuthGate.tsx
import React, { useState } from "react";
import { useAuth } from "../../core/context/AuthContext";
import { useLanguage } from "../../core/context/LanguageContext";
import { GoogleLogin } from "@react-oauth/google";
import { toast } from "react-toastify";

type Props = {
  onSuccess: () => void;
  /** Fermer le modal sans friction (mode invité) */
  onDismiss?: () => void;
};

// Règle simple: ≥8 caractères et ≥1 lettre
const PASSWORD_RULE = /^(?=.*[A-Za-z]).{8,}$/;

const humanizeError = (err: any): string => {
  const apiMsg =
    err?.response?.data?.message ||
    err?.response?.data?.error ||
    err?.message ||
    "";

  const msg = String(apiMsg);

  if (/email\s*already\s*exists/i.test(msg)) {
    return "Cet e-mail est déjà utilisé. Essayez de vous connecter ou utilisez un autre e-mail.";
  }
  if (/invalid\s*credentials|unauthorized|wrong\s*(password|email)/i.test(msg)) {
    return "E-mail ou mot de passe incorrect.";
  }
  if (/network\s*error|failed to fetch|timeout/i.test(msg)) {
    return "Erreur réseau. Vérifiez votre connexion et réessayez.";
  }
  if (err?.response?.status === 429) {
    return "Trop de tentatives. Patientez un instant puis réessayez.";
  }
  return msg || "Une erreur est survenue. Veuillez réessayer.";
};

const AuthGate: React.FC<Props> = ({ onSuccess, onDismiss }) => {
  const { translations } = useLanguage();
  const { login, register, loginWithGoogle } = useAuth();

  // Principal : Google. Alternative : e-mail
  const [authMethod, setAuthMethod] = useState<"oauth" | "email">("oauth");
  const [mode, setMode] = useState<"signin" | "signup">("signin");

  const [email, setEmail] = useState("");
  const [clientname, setClientname] = useState("");
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    if (authMethod !== "email") return;

    if (mode === "signup") {
      if (!PASSWORD_RULE.test(password)) {
        toast.error("Le mot de passe doit contenir au moins 8 caractères dont au moins une lettre.");
        return;
      }
      if (!clientname.trim()) {
        toast.error("Veuillez saisir votre nom complet.");
        return;
      }
    }
    if (!email.trim()) {
      toast.error("Veuillez saisir votre e-mail.");
      return;
    }
    if (!password) {
      toast.error("Veuillez saisir votre mot de passe.");
      return;
    }

    setLoading(true);
    try {
      if (mode === "signin") {
        await login(email.trim(), password);
      } else {
        await register(clientname.trim(), email.trim(), password);
        await login(email.trim(), password);
      }
      onSuccess();
    } catch (err: any) {
      toast.error(humanizeError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-shell">
      {/* local styles only for this shell */}
      <style>{`
        .auth-shell{
          --brand:#0A7A3C;
          --brand-600:#0A7A3C;
          --text:#0f172a;
          --muted:#64748b;
          --panel:#ffffff;
          --subtle:#f6faf7;
          --ring: 0 18px 40px rgba(2, 6, 12, .16);
          max-width: 560px;
          margin: 0 auto;
        }

        /* SINGLE panel (no outer box) */
        .auth-panel{
          background: var(--panel);
          border: 1px solid rgba(2,6,12,.06);
          border-radius: 16px;
          box-shadow: var(--ring);
          overflow: clip;
        }

        .auth-head{
          background: linear-gradient(180deg, rgba(10,122,60,.10), rgba(10,122,60,.03));
          padding: 18px 18px 14px;
          display:flex; align-items:center; gap:12px;
          border-bottom: 1px solid rgba(2,6,12,.06);
        }
        .auth-badge{
          width: 36px; height: 36px; border-radius: 10px;
          display:grid; place-items:center;
          background: rgba(10,122,60,.14); color: var(--brand); font-weight: 800;
        }
        .auth-title{ margin:0; font-weight:800; color:var(--text); font-size: 18px; }
        .auth-sub{ margin:2px 0 0; color:var(--muted); font-size:13px; }

        .auth-body{ padding:18px; }

        /* benefits card */
        .benefits{
          display:grid; gap:10px;
          background: var(--subtle);
          border: 1px solid rgba(2,6,12,.06);
          border-radius: 12px;
          padding: 12px;
          margin-bottom: 14px;
        }
        .benefit-row{ display:flex; gap:10px; align-items:flex-start; color:#0f172a; }
        .benefit-ico{
          width:22px; height:22px; border-radius: 8px; display:grid; place-items:center;
          background:#eaf5ef; color:var(--brand); font-weight:900; flex:0 0 22px;
        }
        .benefit-txt{ font-size:13px; line-height:1.35; color:#334155; }
        .benefit-strong{ font-weight:700; color:#0f172a; }

        /* Google + hint */
        .google-wrap{ display:flex; flex-direction:column; align-items:center; gap:14px; padding: 6px 0 4px; }
        .gwrap{ display:flex; justify-content:center; }
        .hint{ color:var(--muted); font-size:12px; text-align:center; }

        /* email tabs */
        .mode-toggle{ display:flex; gap:8px; margin-bottom:12px; }
        .mode-toggle .btn{ border-radius: 9999px; padding:8px 14px; font-weight:600; }
        .mode-toggle .btn-success{ background: var(--brand) !important; border-color:var(--brand) !important; }
        .mode-toggle .btn-outline-success{ color: var(--brand); border-color: var(--brand); }
        .mode-toggle .btn-outline-success:hover{ background: rgba(10,122,60,.08); }

        /* inputs */
        .auth-form{ display:grid; gap: 12px; }
        .auth-form .form-label{ font-weight:600; color:#334155; font-size:13px; margin-bottom:6px; }
        .auth-form .form-control{
          border:1px solid #e2e8f0; border-radius:10px; padding:10px 12px; font-size:14px; box-shadow:none;
        }
        .auth-form .form-control:focus{ border-color:var(--brand); outline:0; box-shadow:0 0 0 3px rgba(10,122,60,.15); }
        .pass-group{ position:relative; }
        .pass-group .toggle-password{
          position:absolute; right:10px; top:50%; transform:translateY(-50%);
          color:#64748b; cursor:pointer;
        }

        /* CTAs */
        .auth-submit{
          background: var(--brand) !important; border-color: var(--brand) !important;
          height:44px; border-radius:12px; font-weight:700;
        }
        .auth-submit:disabled{ opacity:.7; }

        .foot-row{
          display:flex; justify-content:space-between; align-items:center; gap:8px; margin-top:12px;
        }
        .guest-btn{
          background:transparent; border:1px dashed #cbd5e1; color:#334155;
          border-radius:10px; padding:8px 12px; font-weight:600;
        }
        .guest-btn:hover{ background:#f8fafc; }
        .alink{ color:var(--brand); font-weight:700; cursor:pointer; }
      `}</style>

      <div className="auth-panel">
        <div className="auth-head">
          <div className="auth-badge" aria-hidden>🔒</div>
          <div>
            <h5 className="auth-title">
              {mode === "signin"
                ? (translations?.SignIn?.signIn ?? "Se connecter")
                : (translations?.SignIn?.signUp ?? "Créer un compte")}
            </h5>
            <div className="auth-sub">
              {mode === "signin"
                ? "Connectez-vous pour continuer votre réservation"
                : "Créez un compte pour continuer"}
            </div>
          </div>
        </div>

        <div className="auth-body">
          {/* Nudge non bloquant */}
          <div className="benefits" role="note" aria-label="Avantages du compte">
            <div className="benefit-row">
              <div className="benefit-ico">%</div>
              <div className="benefit-txt">
                <span className="benefit-strong">Remises exclusives</span> sur certaines voitures en étant connecté.
              </div>
            </div>
            <div className="benefit-row">
              <div className="benefit-ico">★</div>
              <div className="benefit-txt">
                <span className="benefit-strong">Points de fidélité</span> à chaque réservation — cumulez et utilisez plus tard.
              </div>
            </div>
            <div className="benefit-row">
              <div className="benefit-ico">⚡</div>
              <div className="benefit-txt">
                <span className="benefit-strong">Paiement plus rapide</span> avec vos informations enregistrées.
              </div>
            </div>
          </div>

          {/* GOOGLE en premier */}
          {authMethod === "oauth" && (
            <>
              <div className="google-wrap">
                <div className="gwrap">
                  <GoogleLogin
                    onSuccess={(res) => {
                      if (res.credential) {
                        loginWithGoogle(res.credential);
                        onSuccess();
                      }
                    }}
                    onError={() => {
                      toast.error("Échec de la connexion Google. Veuillez réessayer.");
                    }}
                  />
                </div>
                <div className="hint">Rapide, sécurisé, sans mot de passe à mémoriser.</div>
              </div>

              <div className="foot-row">
                <button
                  type="button"
                  className="guest-btn"
                  onClick={() => onDismiss?.()}
                  aria-label="Continuer en invité"
                >
                  Continuer en invité
                </button>
                <span className="alink" onClick={() => setAuthMethod("email")}>
                  Préférez l’e-mail ? Utiliser e-mail & mot de passe
                </span>
              </div>
            </>
          )}

          {/* Alternative e-mail */}
          {authMethod === "email" && (
            <>
              <div className="mode-toggle">
                <button
                  type="button"
                  className={`btn ${mode === "signin" ? "btn-success" : "btn-outline-success"}`}
                  onClick={() => setMode("signin")}
                  disabled={loading}
                  aria-pressed={mode === "signin"}
                >
                  {translations?.SignIn?.signIn ?? "Se connecter"}
                </button>
                <button
                  type="button"
                  className={`btn ${mode === "signup" ? "btn-success" : "btn-outline-success"}`}
                  onClick={() => setMode("signup")}
                  disabled={loading}
                  aria-pressed={mode === "signup"}
                >
                  {translations?.SignIn?.signUp ?? "Créer un compte"}
                </button>
              </div>

              <form className="auth-form" onSubmit={submit}>
                {mode === "signup" && (
                  <div className="input-block">
                    <label className="form-label">{translations?.SignIn?.Name ?? "Nom complet"}</label>
                    <input
                      className="form-control"
                      value={clientname}
                      onChange={(e) => setClientname(e.target.value)}
                      placeholder={translations?.SignIn?.NamePlaceholder ?? "Votre nom complet"}
                      disabled={loading}
                      autoComplete="name"
                    />
                  </div>
                )}

                <div className="input-block">
                  <label className="form-label">{translations?.SignIn?.Email ?? "E-mail"}</label>
                  <input
                    type="email"
                    className="form-control"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={translations?.SignIn?.EmailPlaceholder ?? "vous@exemple.com"}
                    disabled={loading}
                    autoComplete={mode === "signin" ? "email" : "new-email"}
                    inputMode="email"
                  />
                </div>

                <div className="input-block">
                  <label className="form-label">{translations?.SignIn?.Password ?? "Mot de passe"}</label>
                  <div className="pass-group">
                    <input
                      type={showPass ? "text" : "password"}
                      className="form-control pass-input"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={translations?.SignIn?.PasswordPlaceholder ?? "••••••••"}
                      disabled={loading}
                      autoComplete={mode === "signin" ? "current-password" : "new-password"}
                      minLength={8}
                    />
                    <span
                      className={`fas toggle-password ${showPass ? "fa-eye" : "fa-eye-slash"}`}
                      onClick={() => !loading && setShowPass(!showPass)}
                      role="button"
                      aria-label={showPass ? "Masquer le mot de passe" : "Afficher le mot de passe"}
                    />
                  </div>
                  {mode === "signup" && (
                    <small style={{ color: "#64748b" }}>
                      Au moins 8 caractères et une lettre.
                    </small>
                  )}
                </div>

                <button type="submit" className="btn btn-success w-100 auth-submit" disabled={loading}>
                  {loading
                    ? "Veuillez patienter…"
                    : mode === "signin"
                    ? (translations?.SignIn?.signIn ?? "Se connecter")
                    : (translations?.SignIn?.signUp ?? "Créer un compte")}
                </button>

                <div className="foot-row">
                  <button
                    type="button"
                    className="guest-btn"
                    onClick={() => onDismiss?.()}
                    aria-label="Continuer en invité"
                  >
                    Continuer en invité
                  </button>
                  <span className="alink" onClick={() => setAuthMethod("oauth")}>
                    Préférez Google ? Continuer avec Google
                  </span>
                </div>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default AuthGate;
