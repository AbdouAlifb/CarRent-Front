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
  /** Afficher le bouton « Continuer en invité ». false = compte obligatoire (activités). */
  allowGuest?: boolean;
};

// Règle simple: ≥8 caractères et ≥1 lettre
const PASSWORD_RULE = /^(?=.*[A-Za-z]).{8,}$/;

const humanizeError = (err: any): string => {
  const code: string | undefined = err?.response?.data?.code || err?.code;
  const status: number | undefined = err?.response?.status || err?.status;
  const apiMsg =
    err?.response?.data?.message ||
    err?.response?.data?.error ||
    err?.message ||
    "";
  const msg = String(apiMsg);

  // Prefer the backend's stable error code — robust against message wording changes.
  switch (code) {
    case "EMAIL_EXISTS":
      return "Cet e-mail est déjà utilisé. Connectez-vous, ou utilisez une autre adresse.";
    case "ACCOUNT_NOT_FOUND":
      return "Aucun compte n'est associé à cet e-mail. Vérifiez l'adresse ou créez un compte.";
    case "INVALID_CREDENTIALS":
      return "E-mail ou mot de passe incorrect.";
    case "GOOGLE_AUTH_ACCOUNT":
      return "Ce compte utilise la connexion Google. Connectez-vous avec Google.";
  }

  // Fallbacks by message content (kept in sync with the API's wording).
  if (/email\s*already\s*(exists|registered)|déjà\s*utilis/i.test(msg)) {
    return "Cet e-mail est déjà utilisé. Connectez-vous, ou utilisez une autre adresse.";
  }
  if (/invalid\s*credentials|unauthorized|wrong\s*(password|email)/i.test(msg)) {
    return "E-mail ou mot de passe incorrect.";
  }
  if (/client\s*not\s*found|account\s*not\s*found|does\s*not\s*exist/i.test(msg)) {
    return "Aucun compte n'est associé à cet e-mail. Vérifiez l'adresse ou créez un compte.";
  }
  if (/password.*(8|caract)|(8|huit).*(characters|caract)/i.test(msg)) {
    return "Le mot de passe doit contenir au moins 8 caractères.";
  }
  if (/invalid\s*email|email\s*format/i.test(msg)) {
    return "Format d'e-mail invalide.";
  }
  if (/network\s*error|failed to fetch|timeout/i.test(msg)) {
    return "Erreur réseau. Vérifiez votre connexion et réessayez.";
  }
  if (status === 429) {
    return "Trop de tentatives. Patientez un instant puis réessayez.";
  }
  if (typeof status === "number" && status >= 500) {
    return "Une erreur serveur est survenue. Veuillez réessayer dans un instant.";
  }
  return msg || "Une erreur est survenue. Veuillez réessayer.";
};

const AuthGate: React.FC<Props> = ({ onSuccess, onDismiss, allowGuest = true }) => {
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
  const [marketingConsent, setMarketingConsent] = useState(true);


  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    if (authMethod !== "email") return;

    if (mode === "signup") {
      if (!PASSWORD_RULE.test(password)) {
        toast.error(
          "Le mot de passe doit contenir au moins 8 caractères dont au moins une lettre."
        );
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
        await register(clientname.trim(), email.trim(), password, marketingConsent);
        await login(email.trim(), password);
      }
      onSuccess();
    } catch (err: any) {
      toast.error(humanizeError(err));
      // Guide the user: signing up with an existing e-mail → switch to sign-in (e-mail stays
      // filled) so they can just log in instead of being stuck.
      const code = err?.response?.data?.code || err?.code;
      if (mode === "signup" && code === "EMAIL_EXISTS") {
        setMode("signin");
        setPassword("");
      }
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
    --brand-hover:#096633;
    --text:#0f172a;
    --muted:#64748b;
    --border:#e2e8f0;
    --panel:#ffffff;
    --subtle:#f8fafc;
    --input-bg:#ffffff;
    max-width: 480px;
    margin: 0 auto;
    padding: 20px;
        width : 100%;
  }

  .auth-panel{
    background: var(--panel);
    overflow: hidden;
  }

  .auth-head{
    padding: 24px 24px 20px;
    border-bottom: 1px solid var(--border);
  }

  .auth-title{ 
    margin:0; 
    font-weight:700; 
    color:var(--text); 
    font-size: 22px;
    line-height: 1.3;
  }
  
  .auth-sub{ 
    margin:6px 0 0; 
    color:var(--muted); 
    font-size:14px;
    line-height: 1.5;
  }

  .auth-body{ 
    padding: 24px;
  }

  /* Google button wrapper */
  .google-wrap{ 
    display:flex; 
    flex-direction:column; 
    align-items:stretch; 
    gap:12px;
    margin-bottom: 20px;
  }
  
  .gwrap{ 
    display:flex; 
    justify-content:center;
    width: 100%;
  }
  
  .gwrap > div {
    width: 100% !important;
  }
  
  .gwrap iframe {
    width: 100% !important;
  }

  .hint{ 
    color:var(--muted); 
    font-size:13px; 
    text-align:center;
    line-height: 1.4;
  }

  /* Divider */
  .login-or {
    display: flex;
    align-items: center;
    text-align: center;
    margin: 20px 0;
  }
  
  .or-line {
    flex: 1;
    height: 1px;
    background: var(--border);
  }
  
  .span-or-log {
    padding: 0 16px;
    color: var(--muted);
    font-size: 13px;
    font-weight: 500;
  }

  /* Mode toggle tabs */
  .mode-toggle{ 
    display:flex; 
    gap:8px; 
    margin-bottom:20px;
    background: var(--subtle);
    padding: 4px;
    border-radius: 12px;
  }
  
  .mode-toggle .btn{ 
    flex: 1;
    border-radius: 8px; 
    padding: 10px 16px; 
    font-weight: 600;
    font-size: 14px;
    border: none;
    background: transparent;
    color: var(--muted);
    transition: all 0.2s;
  }
  
  .mode-toggle .btn-success{ 
    background: var(--brand) !important;
    color: white !important;
    box-shadow: 0 1px 2px rgba(0,0,0,.05);
  }

  /* Form styling */
  .auth-form{ 
    display:grid; 
    gap: 16px;
  }
  
  .input-block {
    display: grid;
    gap: 8px;
  }
  
  .auth-form .form-label{ 
    font-weight: 600; 
    color: var(--text); 
    font-size: 14px;
    margin: 0;
  }
  
  .auth-form .form-control{
    border: 1px solid var(--border);
    border-radius: 10px;
    padding: 11px 14px;
    font-size: 14px;
    background: var(--input-bg);
    transition: all 0.2s;
  }
  
  .auth-form .form-control:focus{ 
    border-color: var(--brand);
    outline: 0;
    box-shadow: 0 0 0 3px rgba(10,122,60,.1);
  }
  
  .pass-group{ 
    position: relative;
  }
  
  .pass-group .pass-input {
    padding-right: 40px;
  }
  
  .pass-group .toggle-password{
    position: absolute;
    right: 14px;
    top: 50%;
    transform: translateY(-50%);
    color: var(--muted);
    cursor: pointer;
    transition: color 0.2s;
  }
  
  .pass-group .toggle-password:hover {
    color: var(--text);
  }

  /* Footer actions */
  .foot-row{
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 12px;
    margin-top: 16px;
    padding-top: 16px;
    border-top: 1px solid var(--border);
  }
  
  .guest-btn{
    background: transparent;
    border: 1px solid var(--border);
    color: var(--muted);
    border-radius: 8px;
    padding: 8px 14px;
    font-weight: 500;
    font-size: 13px;
    transition: all 0.2s;
    cursor: pointer;
  }
  
  .guest-btn:hover{
    background: var(--subtle);
    border-color: var(--muted);
    color: var(--text);
  }

  .text-center {
    margin-top:7px;
    font-size: 14px;
    color:var(--muted);
  }
  
  .alink{
    color: #127384;
    font-size: 15px;
    cursor: pointer;
    transition: color 0.2s;
  }
  
  .alink:hover {
    text-decoration: underline;
  }

  /* Password hint */
  .auth-form small {
    color: var(--muted);
    font-size: 12px;
    margin-top: -8px;
  }
    .text-danger {
  color: #ef4444;
}

.mode-toggle .btn-outline-success {
  color: var(--text);
  background: transparent;
}

.mode-toggle .btn-outline-success:hover:not(:disabled) {
  background: rgba(10,122,60,.08);
}

.btn.w-100 {
  width: 100%;
}

.custom_check {
    display: flex;
    align-items: flex-start;
    cursor: pointer;
    font-size: 14px;
    line-height: 1.5;
  }
`}</style>

      <div className="auth-panel">
        <div className="auth-head">
          <div>
            <h5 className="auth-title">
              {mode === "signin"
                ? (translations?.SignIn?.signIn ?? "Se connecter")
                : (translations?.SignIn?.Register ?? "Créer un compte")}
            </h5>
            <div className="auth-sub">
              {mode === "signin"
                ? translations?.SignIn?.connectToContinue
                : translations?.SignIn?.createToContinue}
            </div>
          </div>
        </div>

        <div className="auth-body">
          {/* GOOGLE en premier */}
          {authMethod === "oauth" && (
            <>
              <div className="google-wrap">
                <div className="gwrap">
                  <GoogleLogin
                    onSuccess={async (res) => {
                      if (!res.credential) return;
                      try {
                        await loginWithGoogle(res.credential);
                        onSuccess();
                      } catch {
                        toast.error(
                          "Échec de la connexion Google. Veuillez réessayer."
                        );
                      }
                    }}
                    onError={() => {
                      toast.error(
                        "Échec de la connexion Google. Veuillez réessayer."
                      );
                    }}
                  />
                </div>
              </div>

              <div className="login-or">
                <span className="or-line" />
                <span className="span-or-log">{translations.SignIn.or}</span>
                <span className="or-line" />
              </div>

              <button
                type="button"
                className="btn btn-outline-light w-100 btn-size mt-1"
                onClick={() => setAuthMethod("email")}
              >
                {translations.SignIn.signInwithemail}
              </button>

              <div className="text-center dont-have" style={{marginTop : "20px"}}>
                {translations.SignIn.donthaveanAcoount}{" "}
                <span
                  className="alink"
                  onClick={() => {
                    setAuthMethod("email");
                    setMode("signup");
                  }}
                >
                  {translations.SignIn.Register}
                </span>
              </div>

              {allowGuest && (
                <div className="foot-row">
                  <button
                    type="button"
                    className="guest-btn"
                    onClick={() => onDismiss?.()}
                    aria-label="Continuer en invité"
                  >
                    {translations.SignIn.Guest}
                  </button>
                </div>
              )}
            </>
          )}

          {/* Alternative e-mail */}
          {authMethod === "email" && (
            <>
              <form className="auth-form" onSubmit={submit}>
                {mode === "signup" && (
                  <div className="input-block">
                    <label className="form-label">
                      {translations?.SignIn?.Name ?? "Nom complet"}{" "}
                      <span className="text-danger">*</span>
                    </label>
                    <input
                      className="form-control"
                      value={clientname}
                      onChange={(e) => setClientname(e.target.value)}
                      placeholder={
                        translations?.SignIn?.NamePlaceholder ??
                        "Votre nom complet"
                      }
                      disabled={loading}
                      autoComplete="name"
                    />
                  </div>
                )}

                <div className="input-block">
                  <label className="form-label">
                    {translations?.SignIn?.Email ?? "E-mail"}{" "}
                    <span className="text-danger">*</span>
                  </label>
                  <input
                    type="email"
                    className="form-control"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={
                      translations?.SignIn?.EmailPlaceholder ??
                      "vous@exemple.com"
                    }
                    disabled={loading}
                    autoComplete={mode === "signin" ? "email" : "new-email"}
                    inputMode="email"
                  />
                </div>

                <div className="input-block">
                  <label className="form-label">
                    {translations?.SignIn?.Password ?? "Mot de passe"}{" "}
                    <span className="text-danger">*</span>
                  </label>
                  <div className="pass-group">
                    <input
                      type={showPass ? "text" : "password"}
                      className="form-control pass-input"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={
                        translations?.SignIn?.PasswordPlaceholder ?? "••••••••"
                      }
                      disabled={loading}
                      autoComplete={
                        mode === "signin" ? "current-password" : "new-password"
                      }
                      minLength={8}
                    />
                    <span
                      className={`fas toggle-password ${showPass ? "fa-eye" : "fa-eye-slash"}`}
                      onClick={() => !loading && setShowPass(!showPass)}
                      role="button"
                      aria-label={
                        showPass
                          ? "Masquer le mot de passe"
                          : "Afficher le mot de passe"
                      }
                    />
                  </div>
                  {mode === "signup" && (
                    <small> {translations.SignIn.hint}</small>
                  )}
                </div>

                {mode === "signup" && (
                  <div className="input-block">
                    <label className="custom_check">
                      <input 
                          type="checkbox" 
                          checked={marketingConsent}
                          onChange={(e) => setMarketingConsent(e.target.checked)}
                        />
                        <span className="checkmark" />
                        <span style={{ marginLeft: '8px' }}></span>
                      <span>
                        {translations.SignIn.marketingConsent || "I agree to receive marketing communications and promotional offers"}
                      </span>
                    </label>
                  </div>
                )}

                <button
                  type="submit"
                  className="btn btn-outline-light w-100 btn-size mt-1"
                  disabled={loading}
                >
                  {loading
                    ? "Veuillez patienter…"
                    : mode === "signin"
                      ? (translations?.SignIn?.signIn ?? "Se connecter")
                      : (translations?.SignIn?.Register ?? "S'inscrire")}
                </button>

                {mode === "signin" ? (
                  <div className="text-center dont-have">
                    {translations.SignIn.donthaveanAcoount}{" "}
                    <span className="alink" onClick={() => setMode("signup")}>
                      {translations.SignIn.Register}
                    </span>
                  </div>
                ) : (
                  <div className="text-center dont-have">
                    {translations.SignIn.alreadyhave}{" "}
                    <span className="alink" onClick={() => setMode("signin")}>
                      {translations.SignIn.signIn}
                    </span>
                  </div>
                )}
                <div className="foot-row">
                  {allowGuest && (
                    <button
                      type="button"
                      className="guest-btn"
                      onClick={() => onDismiss?.()}
                      aria-label="Continuer en invité"
                    >
                      {translations.SignIn.Guest}
                    </button>
                  )}
                  <span
                    className="alink"
                    onClick={() => {
                      setAuthMethod("oauth");
                      setMode("signin");
                    }}
                  >
                    {translations.SignIn.BackOptions}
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
