import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { all_routes } from "../router/all_routes";
import ImageWithBasePath from "../../core/data/img/ImageWithBasePath";
import { useAuth } from "../../core/context/AuthContext";
import { useLanguage } from "../../core/context/LanguageContext";
import CategoryToggle from "./CategoryToggle";
import CurrencyToggle from "./CurrencyToggle";
import ActivitySearchNav from "../activities/ActivitySearchNav";
import "../../style/stylesheet/headerActivities.css";

const HeaderActivities = () => {
  const routes = all_routes;
  const { translations, selectedLanguage, setSelectedLanguage } = useLanguage();
  const [isScrolled, setIsScrolled] = useState(false);
  const { isAuthenticated, client, logout } = useAuth();

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 50);
    };
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const handleLogout = () => {
    logout();
  };

  return (
    <>
      <header className="header">
        <div className="container-fluid">
          <nav className="navbar navbar-expand-lg header-nav">
            <div className="navbar-header">
              <Link
                id="desktopLogo"
                to={routes.homeOne}
                className="navbar-brand logo"
                style={{ marginRight: 16 }}
              >
                <ImageWithBasePath
                  src="assets/img/logon.svg"
                  className="img-fluid"
                  alt="Logo"
                />
              </Link>

              <Link
                id="desktopLogoSmall"
                to={routes.homeOne}
                className="navbar-brand logo-small"
              >
                <ImageWithBasePath
                  src="assets/img/logo-smalln.png"
                  className="img-fluid"
                  alt="Logo"
                />
              </Link>
              <style>{`
               @media (min-width: 992px) {
                 #desktopLogo img {
                   height: 47px !important;
                   width: auto !important;
                   max-height: none !important;
                 }
                 #desktopLogoSmall img {
                   height: 48px !important;
                   width: auto !important;
                   max-height: none !important;
                 }
               }
             `}</style>
            </div>

            <div className="d-none d-lg-block" style={{
              position: 'absolute',
              left: '50%',
              top: '50%',
              transform: 'translate(-50%, -50%)',
            }}>
              <CategoryToggle />
            </div>

            <ul className="navbar-nav ms-auto d-none d-lg-flex">
              <CurrencyToggle />

              {(!isScrolled || isAuthenticated) && (
                <li
                  className="dropdown d-none d-lg-block"
                  style={{ position: "relative", marginRight: 12 }}
                >
                  <button
                    type="button"
                    className="dropdown-toggle"
                    data-bs-toggle="dropdown"
                    aria-expanded="false"
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      width: 44,
                      height: 44,
                      borderRadius: "9999px",
                      backgroundColor: "#F2F2F2",
                      border: "none",
                      padding: 0,
                      cursor: "pointer",
                    }}
                  >
                    <i className="fas fa-globe" style={{ fontSize: 18, color: "#000" }} />
                  </button>

                  <ul
                    className="dropdown-menu dropdown-menu-end mt-2 shadow-sm"
                    style={{ minWidth: 180, zIndex: 2000 }}
                  >
                    <li>
                      <button
                        className="dropdown-item"
                        onClick={() => setSelectedLanguage("en")}
                        style={{ fontWeight: selectedLanguage === "en" ? "bold" : "normal" }}
                      >
                        English
                      </button>
                    </li>
                    <li>
                      <button
                        className="dropdown-item"
                        onClick={() => setSelectedLanguage("fr")}
                        style={{ fontWeight: selectedLanguage === "fr" ? "bold" : "normal" }}
                      >
                        Français
                      </button>
                    </li>
                  </ul>
                </li>
              )}

              <li
                className="dropdown d-none d-lg-block"
                style={{ position: "relative", marginRight: 8 }}
              >
                <button
                  type="button"
                  className="dropdown-toggle"
                  data-bs-toggle="dropdown"
                  aria-expanded="false"
                  aria-label="Menu"
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    width: 44,
                    height: 44,
                    borderRadius: "9999px",
                    backgroundColor: "#F2F2F2",
                    border: "none",
                    padding: 0,
                    cursor: "pointer",
                  }}
                >
                  <i className="fas fa-bars" style={{ fontSize: 18, color: "#000" }} />
                </button>

                {!isAuthenticated && (
                  <ul
                    className="dropdown-menu dropdown-menu-end mt-2 shadow-sm"
                    style={{ zIndex: 2000 }}
                  >
                    <li>
                      <Link className="dropdown-item" to={routes.login}>
                        <i className="fa-regular fa-user me-2" /> {translations.nav.signIn}
                      </Link>
                    </li>
                    <li>
                      <Link className="dropdown-item" to={routes.register}>
                        <i className="fa-solid fa-lock me-2" /> {translations.nav.signUp}
                      </Link>
                    </li>
                  </ul>
                )}

                {isAuthenticated && client && (
                  <ul
                    className="dropdown-menu dropdown-menu-end mt-2 shadow-sm"
                    style={{ zIndex: 2000 }}
                  >
                    <li className="dropdown-header">{client.clientname}</li>
                    <li>
                      <Link className="dropdown-item" to="/user/user-wishlist">
                        <i className="fa-solid fa-heart me-2" /> {translations.nav.wishlist}
                      </Link>
                    </li>
                    <li>
                      <Link className="dropdown-item" to="/user/user-profile/profile">
                        <i className="fa-solid fa-user me-2" /> Profile
                      </Link>
                    </li>
                    <li>
                      <Link className="dropdown-item" to={routes.userreservations}>
                        <i className="fa-solid fa-clock-rotate-left me-2" /> My Reservations
                      </Link>
                    </li>
                    <li>
                      <hr className="dropdown-divider" />
                    </li>
                    <li>
                      <button className="dropdown-item" onClick={handleLogout}>
                        <i className="fa-solid fa-sign-out-alt me-2" /> {translations.nav.logout}
                      </button>
                    </li>
                  </ul>
                )}
              </li>
            </ul>
          </nav>
        </div>
        <div className="act-snav-wrapper">
          <ActivitySearchNav />
        </div>
      </header>
    </>
  );
};

export default HeaderActivities;
