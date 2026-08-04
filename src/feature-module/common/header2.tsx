import React, { useEffect, useState } from "react"; //useState
import { Link } from "react-router-dom"; //useLocation
import { all_routes } from "../router/all_routes";
import ImageWithBasePath from "../../core/data/img/ImageWithBasePath";
// import { useDispatch, useSelector } from "react-redux";
// import { set_is_mobile_sidebar } from "../../core/data/redux/action";
import { useAuth } from "../../core/context/AuthContext";
import { useLanguage } from "../../core/context/LanguageContext";
import CategoryToggle from "./CategoryToggle";
import CurrencyToggle from "./CurrencyToggle";
import { useChatInbox } from "../user/contexts/ChatInboxContext";
import "../user/chat-agency.css";

const Header2 = () => {
  const routes = all_routes;
  // const location = useLocation();

  const { translations, selectedLanguage, setSelectedLanguage } = useLanguage();
  const { unreadTotal: chatUnread, conversations: chatConversations } = useChatInbox();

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

  // Destructure the authentication state and methods
  const { isAuthenticated, client, logout } = useAuth();

  // Handler for logout
  const handleLogout = () => {
    logout();
    // Optionally, navigate to a specific route after logout
  };

  // const [categories, setCategories] = useState([]);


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
              <Link
                id="desktopLogo"
                to={routes.homeOne}
                className="navbar-brand logo"
                style={{ marginRight: 16 }}
              >
                <ImageWithBasePath
                  src="assets/img/logon.svg"
                  className="img-fluid" // keep it; we’ll override it
                  alt="Logo"
                />
              </Link>

              {/* Small/compact logo */}
              <Link
                id="desktopLogoSmall"
                to={routes.homeOne}
                className="navbar-brand logo-small"
              >
                <ImageWithBasePath
                  src="assets/img/logo-smalln.png"
                  className="img-fluid" // keep it; we’ll override it
                  alt="Logo"
                />
              </Link>
              <style>{`
               /* Desktop: smash any previous rules from Bootstrap or your SCSS */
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

            {/* Category toggle — absolutely centred in the navbar row, desktop only */}
            <div className="d-none d-lg-block" style={{
              position: 'absolute',
              left: '50%',
              top: '50%',
              transform: 'translate(-50%, -50%)',
            }}>
              <CategoryToggle />
            </div>

            <ul className="navbar-nav ms-auto d-none d-lg-flex">
              {/* Join Us Button*/}
              {/* {(!isScrolled || isAuthenticated) && (
                <li className="nav-item me-3">
                  <Link 
                    to={routes.becamePartner} 
                    className="join-us-link"
                    style={{
                      color: '#000',
                      textDecoration: 'none',
                      alignItems: 'center',
                      display: 'flex',
                      fontWeight: '450',
                      fontSize: '12px',
                      padding: '8px',
                      whiteSpace: 'nowrap',
                      marginTop : '2px',
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.textDecoration = 'underline';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.textDecoration = 'none';
                    }}
                  >
                    {translations.nav.becamePartner}
                  </Link>
                </li>
              )} */}

              <CurrencyToggle />

              {/* Language Dropdown */}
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
                    <i
                      className="fas fa-globe"
                      style={{ fontSize: 18, color: "#000" }}
                    />
                  </button>

                  <ul
                    className="dropdown-menu dropdown-menu-end mt-2 shadow-sm"
                    style={{ minWidth: 180, zIndex: 2000 }}
                  >
                    <li>
                      <button
                        className="dropdown-item"
                        onClick={() => setSelectedLanguage("en")}
                        style={{
                          fontWeight:
                            selectedLanguage === "en" ? "bold" : "normal",
                        }}
                      >
                        English
                      </button>
                    </li>
                    <li>
                      <button
                        className="dropdown-item"
                        onClick={() => setSelectedLanguage("fr")}
                        style={{
                          fontWeight:
                            selectedLanguage === "fr" ? "bold" : "normal",
                        }}
                      >
                        Français
                      </button>
                    </li>
                  </ul>
                </li>
              )}

              {/* NEW: Desktop hamburger menu that holds auth/account links */}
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
                  <i
                    className="fas fa-bars"
                    style={{ fontSize: 18, color: "#000" }}
                  />
                </button>

                {/* Unauthenticated */}
                {!isAuthenticated && (
                  <ul
                    className="dropdown-menu dropdown-menu-end mt-2 shadow-sm"
                    style={{ zIndex: 2000 }}
                  >
                    <li>
                      <Link className="dropdown-item" to={routes.login}>
                        <i className="fa-regular fa-user me-2" />{" "}
                        {translations.nav.signIn}
                      </Link>
                    </li>
                    <li>
                      <Link className="dropdown-item" to={routes.register}>
                        <i className="fa-solid fa-lock me-2" />{" "}
                        {translations.nav.signUp}
                      </Link>
                    </li>
                  </ul>
                )}

                {/* Authenticated */}
                {isAuthenticated && client && (
                  <ul
                    className="dropdown-menu dropdown-menu-end mt-2 shadow-sm"
                    style={{ zIndex: 2000 }}
                  >
                    <li className="dropdown-header">{client.clientname}</li>
                    <li>
                      <Link className="dropdown-item" to="/user/user-wishlist">
                        <i className="fa-solid fa-heart me-2" />{" "}
                        {translations.nav.wishlist}
                      </Link>
                    </li>
                    <li>
                      <Link
                        className="dropdown-item"
                        to="/user/user-profile/profile"
                      >
                        <i className="fa-solid fa-user me-2" /> {translations.nav.profile}
                      </Link>
                    </li>
                    <li>
                      <Link
                        className="dropdown-item"
                        to={routes.userReviews}
                      >
                        <i className="fa-solid fa-star me-2" /> {translations.nav.reviews}
                      </Link>
                    </li>
                    <li>
                      <Link
                        className="dropdown-item"
                        to={routes.userreservations}
                      >
                        <i className="fa-solid fa-clock-rotate-left me-2" /> {translations.nav.myReservations}
                      </Link>
                    </li>
                    {/* Same rule as the home header: only shown once there's an
                        actual thread to read (see header.tsx). */}
                    {chatConversations.length > 0 && (
                      <li>
                        <Link className="dropdown-item" to={routes.userMessages}>
                          <i className="fa-solid fa-comments me-2" /> {translations.nav.messages}
                          {chatUnread > 0 && (
                            <span className="nav-unread-dot">
                              {chatUnread > 99 ? "99+" : chatUnread}
                            </span>
                          )}
                        </Link>
                      </li>
                    )}
                    <li>
                      <hr className="dropdown-divider" />
                    </li>
                    <li>
                      <button className="dropdown-item" onClick={handleLogout}>
                        <i className="fa-solid fa-sign-out-alt me-2" />{" "}
                        {translations.nav.logout}
                      </button>
                    </li>
                  </ul>
                )}
              </li>

              {false && (
                <>
                  <li className="nav-item me-2">{/* moved to hamburger */}</li>
                  <li className="nav-item me-2">{/* moved to hamburger */}</li>
                </>
              )}
            </ul>
          </nav>
        </div>
      </header>
    </>
  );
};

export default Header2;
