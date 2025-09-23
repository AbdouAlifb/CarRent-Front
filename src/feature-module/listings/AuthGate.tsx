// src/feature-module/listings/AuthGate.tsx
import React, { useState } from "react";
import { useAuth } from "../../core/context/AuthContext";
import { useLanguage } from "../../core/context/LanguageContext";
import { GoogleLogin } from "@react-oauth/google";
import { toast } from "react-toastify";

type Props = { onSuccess: () => void };

// Light rule: ≥8 chars and at least one letter (no uppercase/digit requirement)
const PASSWORD_RULE = /^(?=.*[A-Za-z]).{8,}$/;

const humanizeError = (err: any): string => {
  const apiMsg =
    err?.response?.data?.message ||
    err?.response?.data?.error ||
    err?.message ||
    "";

  const msg = String(apiMsg);

  if (/email\s*already\s*exists/i.test(msg)) {
    return "Email already exists. Try signing in or use another email.";
  }
  if (/invalid\s*credentials|unauthorized|wrong\s*(password|email)/i.test(msg)) {
    return "Incorrect email or password.";
  }
  if (/network\s*error|failed to fetch|timeout/i.test(msg)) {
    return "Network error. Please check your connection and try again.";
  }
  if (err?.response?.status === 429) {
    return "Too many attempts. Please wait and try again.";
  }
  return msg || "Something went wrong. Please try again.";
};

const AuthGate: React.FC<Props> = ({ onSuccess }) => {
  const { translations } = useLanguage();
  const { login, register, loginWithGoogle } = useAuth();

  // Primary: Google. Alternative: email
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

    if (authMethod !== "email") return; // should never happen, safety

    // Basic client-side checks
    if (mode === "signup") {
      if (!PASSWORD_RULE.test(password)) {
        toast.error("Password must be at least 8 characters and contain at least one letter.");
        return;
      }
      if (!clientname.trim()) {
        toast.error("Please enter your name.");
        return;
      }
    }
    if (!email.trim()) {
      toast.error("Please enter your email.");
      return;
    }
    if (!password) {
      toast.error("Please enter your password.");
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
    <div className="auth-gate">
      {/* Scoped styles */}
      <style>{`
        .auth-gate{
          --brand:#065A2B;
          --brand-600:#0A7A3C;
          --text:#0f172a;
          --muted:#6b7280;
        }
        .auth-card{
          background:#fff;
          border-radius:16px;
          box-shadow:0 18px 40px rgba(0,0,0,.12);
          overflow:hidden;
        }
        .auth-head{
          background:linear-gradient(180deg, rgba(6,90,43,.14), rgba(6,90,43,.04));
          padding:18px 18px 14px;
          display:flex; align-items:center; gap:10px;
          border-bottom:1px solid rgba(6,90,43,.12);
        }
        .auth-badge{
          width:36px; height:36px; border-radius:10px;
          display:grid; place-items:center;
          background:rgba(6,90,43,.12); color:var(--brand); font-weight:800;
        }
        .auth-title{ margin:0; font-weight:800; color:var(--text); }
        .auth-sub{ margin:2px 0 0; color:var(--muted); font-size:13px; }

        .auth-body{ padding:18px; }

        /* Toggle buttons (only visible in email mode) */
        .mode-toggle{
          display:flex; gap:8px; margin-bottom:14px;
        }
        .mode-toggle .btn{
          border-radius:9999px; padding:8px 14px; font-weight:600;
        }
        .mode-toggle .btn-success{
          background:var(--brand) !important; border-color:var(--brand) !important;
        }
        .mode-toggle .btn-outline-success{
          color:var(--brand); border-color:var(--brand);
        }
        .mode-toggle .btn-outline-success:hover{
          background:rgba(6,90,43,.08);
        }

        /* Inputs */
        .auth-form .form-label{ font-weight:600; color:#334155; font-size:13px; margin-bottom:6px; }
        .auth-form .form-control{
          border:1px solid #e2e8f0; border-radius:10px;
          padding:10px 12px; font-size:14px; box-shadow:none;
        }
        .auth-form .form-control:focus{
          border-color:var(--brand); outline:0; box-shadow:0 0 0 3px rgba(6,90,43,.15);
        }
        .pass-group{ position:relative; }
        .pass-group .toggle-password{
          position:absolute; right:10px; top:50%; transform:translateY(-50%);
          color:#64748b; cursor:pointer;
        }

        /* Primary CTA */
        .auth-submit{
          background:var(--brand) !important; border-color:var(--brand) !important;
          height:44px; border-radius:12px; font-weight:700;
        }
        .auth-submit:disabled{ opacity:.7; }

        /* Divider */
        .login-or{
          display:flex; align-items:center; gap:10px; margin:12px 0;
        }
        .login-or .or-line{ flex:1; height:1px; background:#e2e8f0; }
        .login-or .span-or-log{ color:#64748b; font-size:12px; font-weight:600; text-transform:uppercase; letter-spacing:.08em; }

        /* Google container */
        .gwrap{ display:flex; justify-content:center; }

        /* Link rows */
        .alt-row{
          margin-top:12px;
          display:flex; justify-content:center; gap:6px; color:#64748b; font-size:13px;
        }
        .alt-row .alink{
          color:var(--brand); font-weight:700; cursor:pointer;
        }

        /* Big Google CTA wrapper for prominence */
        .google-wrap{
          display:flex; flex-direction:column; align-items:center; gap:14px;
          padding:8px 0 4px;
        }
        .hint{
          color:#64748b; font-size:12px; text-align:center;
        }
      `}</style>

      <div className="auth-card">
        <div className="auth-head">
          <div className="auth-badge">🔒</div>
          <div>
            <h5 className="auth-title">
              {mode === "signin" ? (translations?.SignIn?.signIn ?? "Sign in") : (translations?.SignIn?.signUp ?? "Sign up")}
            </h5>
            <div className="auth-sub">
              {mode === "signin"
                ? "Connect to continue your reservation"
                : "Create an account to continue"}
            </div>
          </div>
        </div>

        <div className="auth-body">
          {/* ---------- OAUTH FIRST VIEW ---------- */}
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
                      toast.error("Google sign-in failed. Please try again.");
                    }}
                  />
                </div>
                <div className="hint">
                  Fast, secure, and no password to remember.
                </div>
              </div>

              <div className="alt-row">
                <span>Prefer email?</span>
                <span className="alink" onClick={() => setAuthMethod("email")}>
                  Use email & password
                </span>
              </div>
            </>
          )}

          {/* ---------- EMAIL ALTERNATIVE VIEW ---------- */}
          {authMethod === "email" && (
            <>
              {/* mode toggle (email-only) */}
              <div className="mode-toggle">
                <button
                  type="button"
                  className={`btn ${mode === "signin" ? "btn-success" : "btn-outline-success"}`}
                  onClick={() => setMode("signin")}
                  disabled={loading}
                >
                  {translations?.SignIn?.signIn ?? "Sign in"}
                </button>
                <button
                  type="button"
                  className={`btn ${mode === "signup" ? "btn-success" : "btn-outline-success"}`}
                  onClick={() => setMode("signup")}
                  disabled={loading}
                >
                  {translations?.SignIn?.signUp ?? "Sign up"}
                </button>
              </div>

              {/* form */}
              <form className="auth-form" onSubmit={submit} style={{ display: "grid", gap: 12 }}>
                {mode === "signup" && (
                  <div className="input-block">
                    <label className="form-label">{translations?.SignIn?.Name ?? "Name"}</label>
                    <input
                      className="form-control"
                      value={clientname}
                      onChange={(e) => setClientname(e.target.value)}
                      placeholder={translations?.SignIn?.NamePlaceholder ?? "Your full name"}
                      disabled={loading}
                    />
                  </div>
                )}

                <div className="input-block">
                  <label className="form-label">{translations?.SignIn?.Email ?? "Email"}</label>
                  <input
                    type="email"
                    className="form-control"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={translations?.SignIn?.EmailPlaceholder ?? "you@example.com"}
                    disabled={loading}
                  />
                </div>

                <div className="input-block">
                  <label className="form-label">{translations?.SignIn?.Password ?? "Password"}</label>
                  <div className="pass-group">
                    <input
                      type={showPass ? "text" : "password"}
                      className="form-control pass-input"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={translations?.SignIn?.PasswordPlaceholder ?? "••••••••"}
                      disabled={loading}
                    />
                    <span
                      className={`fas toggle-password ${showPass ? "fa-eye" : "fa-eye-slash"}`}
                      onClick={() => !loading && setShowPass(!showPass)}
                    />
                  </div>
                  {mode === "signup" && (
                    <small style={{ color: "#64748b" }}>
                      Password must be at least 8 characters and contain at least one letter.
                    </small>
                  )}
                </div>

                <button
                  type="submit"
                  className="btn btn-success w-100 auth-submit"
                  disabled={loading}
                >
                  {loading
                    ? "Please wait…"
                    : mode === "signin"
                    ? (translations?.SignIn?.signIn ?? "Sign in")
                    : (translations?.SignIn?.signUp ?? "Sign up")}
                </button>

                <div className="alt-row">
                  <span>Prefer Google?</span>
                  <span className="alink" onClick={() => setAuthMethod("oauth")}>
                    Continue with Google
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
