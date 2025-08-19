import React, { useEffect, useState } from "react"; //useState
import { Link } from "react-router-dom"; //useLocation
import { all_routes } from "../router/all_routes";
import ImageWithBasePath from "../../core/data/img/ImageWithBasePath";
// import { useDispatch, useSelector } from "react-redux";
// import { set_is_mobile_sidebar } from "../../core/data/redux/action";
import { useAuth } from "../../core/context/AuthContext";
import axios from "axios";
import BASE_URL from "../../config";
import { useLanguage } from "../../core/context/LanguageContext";
import SearchNav from "./searchNav";

const Header = () => {
  const routes = all_routes;
  // const location = useLocation();

  const { translations, selectedLanguage, setSelectedLanguage } = useLanguage();

  //track scroll position
  const [isScrolled, setIsScrolled] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      if (window.scrollY > 50) {
        setIsScrolled(true);
      } else {
        setIsScrolled(false);
      }
    };
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const toggleSearchVisibility = () => {
    setIsSearchVisible(!isSearchVisible);
  };

  // Destructure the authentication state and methods
  const { isAuthenticated, client, logout } = useAuth();

  // Handler for logout
  const handleLogout = () => {
    logout();
    // Optionally, navigate to a specific route after logout
  };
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
        const token = localStorage.getItem("jwt_token"); // single source of truth
        if (!token) {
          console.log("[Header] No token found, skipping status fetch");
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
        console.log(
          "[Header] partnerStatus =",
          data.partnerStatus,
          "dashboardUrl =",
          data.dashboardUrl
        );
      } catch (e) {
        console.error("partner status fetch failed", e);
        setStatusLoading(false);
      } finally {
        setStatusLoading(false);
      }
    };
    loadPartnerStatus();
  }, [isAuthenticated, client]);

  // const [categories, setCategories] = useState([]);

  useEffect(() => {
    fetchCategories();
  }, []);

  const fetchCategories = async () => {
    try {
      const response = await axios.get(`${BASE_URL}/api/categories`);
      console.log("Categories response:", response.data);
      setCategories(response.data);
    } catch (error) {
      console.error("Error fetching categories!", error);
    }
  };

  return (
    <>
      <header className="header">
        <div className="container-fluid">
          <nav className="navbar navbar-expand-lg header-nav">
            <div className="navbar-header">
              {/* <Link id="mobile_btn" to="#" onClick={handleClick}>
                <span className="bar-icon">
                  <span />
                  <span />
                  <span />
                </span>
              </Link> */}
              <Link to={routes.homeOne} className="navbar-brand logo">
                <ImageWithBasePath
                  src="assets/img/logon.svg"
                  className="img-fluid"
                  alt="Logo"
                />
              </Link>
              <Link to={routes.homeOne} className="navbar-brand logo-small">
                <ImageWithBasePath
                  src="assets/img/logo-smalln.png"
                  className="img-fluid"
                  alt="Logo"
                />
              </Link>
            </div>

            <ul className="navbar-nav ms-auto d-none d-lg-flex">
              {/* Join Us Button*/}
              {(!isScrolled || isAuthenticated) &&
                partnerStatus !== "approved" && (
                  <li className="nav-item me-3">
                    <Link
                      to={routes.becamePartner}
                      className="join-us-link"
                      style={{
                        color: "#000",
                        textDecoration: "none",
                        alignItems: "center",
                        display: "flex",
                        fontWeight: "450",
                        fontSize: "12px",
                        padding: "8px",
                        whiteSpace: "nowrap",
                        marginTop: "2px",
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.textDecoration = "underline";
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.textDecoration = "none";
                      }}
                    >
                      {translations.nav.becamePartner}
                    </Link>
                  </li>
                )}
              {(!isScrolled || isAuthenticated) &&
                partnerStatus === "approved" &&
                dashboardUrl &&
                !statusLoading && (
                  <li className="nav-item me-3">
                    <a
                      href={dashboardUrl}
                      target="_blank"
                      rel="noreferrer"
                      //  rel="noopener"
                      className="join-us-link"
                      style={{
                        color: "#000",
                        textDecoration: "none",
                        alignItems: "center",
                        display: "flex",
                        fontWeight: "450",
                        fontSize: "12px",
                        padding: "8px",
                        whiteSpace: "nowrap",
                        marginTop: "2px",
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.textDecoration = "underline";
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.textDecoration = "none";
                      }}
                    >
                      {translations.nav.dashboard || "Mode Agence"}
                    </a>
                  </li>
                )}

              {/* Language Dropdown */}
              {(!isScrolled || isAuthenticated) && (
                <li
                  className="dropdown"
                  style={{ position: "relative", marginRight: "8px" }}
                >
                  <a
                    href="#"
                    className="dropdown-toggle"
                    data-bs-toggle="dropdown"
                    aria-expanded="false"
                    style={{
                      display: "flex",
                      alignItems: "center",
                      fontWeight: "600",
                      padding: "8px 12px",
                      borderRadius: "12px",
                      background: "linear-gradient(135deg, #f0f0f0, #e0e0e0)",
                      boxShadow: "0 4px 6px rgba(0, 0, 0, 0.1)",
                      color: "#333",
                      textDecoration: "none",
                    }}
                  >
                    <i
                      className="fas fa-globe"
                      style={{
                        fontSize: "20px",
                        color: "black",
                      }}
                    ></i>
                  </a>

                  <ul className="dropdown-menu" style={{ minWidth: "200px" }}>
                    <li>
                      <a
                        className="dropdown-item"
                        onClick={() => setSelectedLanguage("en")} // Change la langue en anglais
                        style={{
                          padding: "8px 12px",
                          fontWeight:
                            selectedLanguage === "en" ? "bold" : "normal",
                        }}
                      >
                        English
                      </a>
                    </li>
                    <li>
                      <a
                        className="dropdown-item"
                        onClick={() => setSelectedLanguage("fr")} // Change la langue en français
                        style={{
                          padding: "8px 12px",
                          fontWeight:
                            selectedLanguage === "fr" ? "bold" : "normal",
                        }}
                      >
                        Français
                      </a>
                    </li>
                  </ul>
                </li>
              )}

              {isAuthenticated && client ? (
                <li className="nav-item dropdown">
                  <a
                    className="nav-link dropdown-toggle d-flex align-items-center"
                    href="#"
                    id="userDropdown"
                    role="button"
                    data-bs-toggle="dropdown"
                    aria-expanded="false"
                  >
                    <i
                      className="fa-regular fa-user me-2"
                      aria-hidden="true"
                    ></i>
                    <span>{client.clientname}</span>
                  </a>
                  <ul
                    className="dropdown-menu dropdown-menu-end"
                    aria-labelledby="userDropdown"
                  >
                    <li>
                      <Link className="dropdown-item" to="/user/user-wishlist">
                        <i className="fa-solid fa-heart me-2"></i>
                        {translations.nav.wishlist}
                      </Link>
                    </li>
                    <li>
                      <Link
                        className="dropdown-item"
                        to={routes.userProfile}
                      >
                        <i className="fa-solid fa-user me-2"></i>
                        profile
                      </Link>
                    </li>
                    {/* <li>
                      <Link className="dropdown-item" to="/user/user-dashboard">
                        <i className="fa-solid fa-tachometer-alt me-2"></i>{translations.nav.dashboard}
                      </Link>
                    </li> */}
                    {/* <li>
                      <Link className="dropdown-item" to="/user/user-reviews">
                        <i className="fa-solid fa-star me-2"></i>{translations.nav.reviews}
                      </Link>
                    </li> */}
                    {/* <li>
                      <Link className="dropdown-item" to="/user/user-messages">
                        <i className="fa-solid fa-envelope me-2"></i>{translations.nav.messages}
                      </Link>
                    </li> */}
                    <li>
                      <hr className="dropdown-divider" />
                    </li>
                    <li>
                      <button className="dropdown-item" onClick={handleLogout}>
                        <i className="fa-solid fa-sign-out-alt me-2"></i>
                        {translations.nav.logout}
                      </button>
                    </li>
                  </ul>
                </li>
              ) : (
                <>
                  <li className="nav-item me-2">
                    <Link className="btn btn-primary" to={routes.login}>
                      <i
                        className="fa-regular fa-user me-2"
                        aria-hidden="true"
                      ></i>
                      {translations.nav.signIn}
                    </Link>
                  </li>
                  <li className="nav-item me-2">
                    <Link className="btn btn-secondary" to={routes.register}>
                      <i
                        className="fa-solid fa-lock me-2"
                        aria-hidden="true"
                      ></i>
                      {translations.nav.signUp}
                    </Link>
                  </li>
                </>
              )}
            </ul>
          </nav>
        </div>
        {/* Search Navigation Section */}
        <div className="search-nav-wrapper">
          <SearchNav toggleSearchVisibility={toggleSearchVisibility} />
        </div>
      </header>
    </>
  );
};

export default Header;
