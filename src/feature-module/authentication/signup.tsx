import React, { useState } from "react";
import ImageWithBasePath from "../../core/data/img/ImageWithBasePath";
import { Link } from "react-router-dom";
import { CornerDownLeft } from "react-feather";
import { all_routes } from "../router/all_routes";
import { useAuth } from "../../core/context/AuthContext";
import { toast, ToastContainer } from "react-toastify";
import { useNavigate, useLocation } from "react-router-dom";
import "react-toastify/dist/ReactToastify.css";
import { GoogleLogin } from "@react-oauth/google";
import { useLanguage } from "../../core/context/LanguageContext";

const routes = all_routes;

const SignUp = () => {
  const [isToggle, setIsToggle] = useState(false);
  const [showEmailForm, setShowEmailForm] = useState(false);
  const [clientname, setClientname] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const { login, register, loginWithGoogle } = useAuth();
  const [marketingConsent, setMarketingConsent] = useState(true);
  const [passwordError, setPasswordError] = useState("");
  const navigate = useNavigate();
  const location = useLocation();
  const { translations } = useLanguage();
  const queryParams = new URLSearchParams(location.search);
  const redirectTo = queryParams.get("redirectTo") || "/index";

  console.log("routdirect", redirectTo);
  console.log("Attempting to register:", { clientname, email, password });

  // Regex pour valider le mot de passe
  const passwordRegex = /^(?=.*[A-Z])(?=.*[0-9]).{8,}$/; // Au moins 8 caractères, une majuscule et un chiffre

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault(); // Prevent default form submission

    // Vérifier si le mot de passe est valide
    if (!passwordRegex.test(password)) {
      setPasswordError(
        "Le mot de passe doit contenir au moins 8 caractères, une lettre majuscule et un chiffre."
      );
      return;
    }

    try {
      await register(clientname, email, password, marketingConsent);
      toast.success("Registration successful!");
      console.log("Registration data:", { clientname, email, password });
      await login(email, password); // Assurez-vous que `login` est disponible dans `useAuth`
      toast.success("Login successful!");
      navigate(redirectTo);
      setClientname("");
      setEmail("");
      setPassword("");
    } catch (error: any) {
      console.error("Registration failed:", error);
      if (error.response && error.response.data) {
        // Show the error message returned from the server
        toast.error(error.response.data.message || "Registration failed!");
      } else {
        // General error message if no specific error returned
        toast.error(error.message || "Registration failed!");
      }
    }
  };

  return (
    <div>
      <ToastContainer
        position="top-right"
        autoClose={5000}
        hideProgressBar={false}
        newestOnTop={false}
        closeOnClick
        rtl={false}
        pauseOnFocusLoss
        draggable
        pauseOnHover
      />
      <div className="main-wrapper login-body">
        {/* Header */}
        <header className="log-header">
          <Link to={routes.homeOne}>
            <ImageWithBasePath
              className="img-fluid logo-dark"
              src="assets/img/logo.png"
              alt="Logo"
              width={130}
            />
          </Link>
        </header>
        {/* /Header */}
        <div className="login-wrapper">
          <div className="loginbox">
            <div className="login-auth">
              <div className="login-auth-wrap">
                <div className="sign-group">
                  {!showEmailForm ? (
                    <Link to={routes.homeOne} className="btn sign-up">
                      <span>
                        <CornerDownLeft />
                      </span>{" "}
                      {translations.SignIn.BackHome}
                    </Link>
                  ) : (
                    <Link
                      to="#"
                      className="btn sign-up"
                      onClick={(e) => {
                        e.preventDefault();
                        setShowEmailForm(false);
                      }}
                    >
                      <span>
                        <CornerDownLeft />
                      </span>{" "}
                       {translations.SignIn.BackOptions}
                    </Link>
                  )}
                </div>
                <h1> {translations.SignIn.signUp} </h1>
                <p className="account-subtitle">
                  {translations.SignIn.confirmation}
                </p>
                {!showEmailForm ? (
                  // Initial view with buttons
                  <>
                    <GoogleLogin
                      onSuccess={(credentialResponse) => {
                        loginWithGoogle(credentialResponse.credential!);
                        toast.success(translations.SignIn.googleSuccess);
                        navigate(redirectTo);
                      }}
                      onError={() =>
                        toast.error(translations.SignIn.googleError)
                      }
                    />

                    <div className="login-or">
                      <span className="or-line" />
                      <span className="span-or">or</span>
                    </div>

                    <button
                      type="button"
                      className="btn btn-outline-light w-100 btn-size"
                      onClick={() => setShowEmailForm(true)}
                    >
                      {translations.SignIn.signUp}
                    </button>

                    <div className="text-center dont-have">
                      {translations.SignIn.alreadyhave}{" "}
                      <Link to={routes.login}>
                        {translations.SignIn.signIn}
                      </Link>
                    </div>
                  </>
                ) : (
                  // Email/Password registration form
                  <form onSubmit={handleRegister}>
                    <div className="input-block">
                      <label className="form-label">
                        {translations.SignIn.Name}{" "}
                        <span className="text-danger">*</span>
                      </label>
                      <input
                        type="text"
                        className="form-control"
                        value={clientname}
                        onChange={(e) => setClientname(e.target.value)}
                        placeholder={translations.SignIn.NamePlaceholder}
                      />
                    </div>
                    <div className="input-block">
                      <label className="form-label">
                        {translations.SignIn.Email}{" "}
                        <span className="text-danger">*</span>
                      </label>
                      <input
                        type="email"
                        className="form-control"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder={translations.SignIn.EmailPlaceholder}
                      />
                    </div>
                    <div className="input-block">
                      <label className="form-label">
                        {translations.SignIn.Password}{" "}
                        <span className="text-danger">*</span>
                      </label>
                      <div className="pass-group">
                        <input
                          type={isToggle ? "text" : "password"}
                          className="form-control pass-input"
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder={translations.SignIn.PasswordPlaceholder}
                        />
                        <span
                          className={`fas toggle-password ${isToggle ? "fa-eye" : "fa-eye-slash"}`}
                          onClick={() => setIsToggle(!isToggle)}
                          style={{ cursor: "pointer" }}
                        />
                      </div>
                      {passwordError && (
                        <p className="text-danger">{passwordError}</p>
                      )}
                    </div>

                    <div className="input-block m-0 mt-2">
                      <label className="custom_check d-inline-flex">
                        <input 
                          type="checkbox" 
                          checked={marketingConsent}
                          onChange={(e) => setMarketingConsent(e.target.checked)}
                        />
                        <span className="checkmark" />
                        <span style={{ marginLeft: '8px' }}>
                          {translations.SignIn.marketingConsent || "I agree to receive marketing communications and promotional offers"}
                        </span>
                      </label>
                    </div>

                    <button
                      type="submit"
                      className="btn btn-outline-light w-100 btn-size mt-1"
                    >
                      {translations.SignIn.Register}
                    </button>
                  </form>
                )}
              </div>
            </div>
          </div>
        </div>
        {/* Footer */}
        <footer className="log-footer">
          <div className="container-fluid">
            <div className="copyright">
              <div className="copyright-text">
                <p>
                  © {translations.Footer.allRights}{" "}
                  <a
                    href="https://openlluna.com/"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    OPEN LLUNA
                  </a>
                  .
                </p>
              </div>
            </div>
          </div>
        </footer>
        {/* /Footer */}
      </div>
    </div>
  );
};

export default SignUp;
