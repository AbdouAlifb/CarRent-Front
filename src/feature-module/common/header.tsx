import React, {  useEffect, useState } from "react"; //useState
import { Link } from "react-router-dom"; //useLocation
import { all_routes } from "../router/all_routes";
import ImageWithBasePath from "../../core/data/img/ImageWithBasePath";
import { useAuth } from "../../core/context/AuthContext";
import axios from 'axios';
import BASE_URL from '../../config';
import { useLanguage } from "../../core/context/LanguageContext";
import SearchNav from "./searchNav";
import AppBanner from "./AppBanner";
import CategoryToggle from "./CategoryToggle";
import CurrencyToggle from "./CurrencyToggle";
import { useChatInbox } from "../user/contexts/ChatInboxContext";
import "../user/chat-agency.css";

const Header = () => {
  const routes = all_routes;
  const { translations, selectedLanguage, setSelectedLanguage } = useLanguage();
  const { unreadTotal: chatUnread, conversations: chatConversations } = useChatInbox();
const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);

  useEffect(() => {
    const lang = selectedLanguage === 'fr' ? 'fr' : 'en';
    if (document.documentElement.getAttribute('lang') !== lang) {
      document.documentElement.setAttribute('lang', lang);
    }
  }, [selectedLanguage]);

  // const [isScrolled, setIsScrolled] = useState(false);
  // useEffect(() => {
  // const onShrink = (e: Event) => {
  //     const val = (e as CustomEvent<boolean>).detail;
  //     setIsScrolled(!!val);
  //   };
  //   window.addEventListener("cardnd:search-shrink", onShrink as EventListener);
  //   return () =>
  //     window.removeEventListener("cardnd:search-shrink", onShrink as EventListener);
  // }, []);

  //    const toggleSearchVisibility = () => {
  //   setIsSearchVisible(!isSearchVisible);
  // };

 
  // Destructure the authentication state and methods
  const { isAuthenticated, client, logout } = useAuth();

  // Handler for logout
const handleLogout = () => {
  logout();
  // setIsUserMenuOpen(false);
};

  const [partnerStatus, setPartnerStatus] = useState<'none'|'requested'|'approved'|'rejected'>('none');
  const [dashboardUrl, setDashboardUrl] = useState<string | null>(null);
  const [statusLoading, setStatusLoading] = useState<boolean>(false);
  useEffect(() => {
    const loadPartnerStatus = async () => {
      if (!isAuthenticated || !client) return;
      setStatusLoading(true);
      try {
        const token = localStorage.getItem('jwt_token'); // single source of truth
        if (!token) {
         console.log('[Header] No token found, skipping status fetch');
         setStatusLoading(false);
         return;}
        const { data } = await axios.get(`${BASE_URL}/api/client/auth/partner/status`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        setPartnerStatus(data.partnerStatus);
        setDashboardUrl(data.dashboardUrl);
        console.log('[Header] partnerStatus =', data.partnerStatus, 'dashboardUrl =', data.dashboardUrl);
      } catch (e) {
        console.error('partner status fetch failed', e);
         setStatusLoading(false)
      } finally {
       setStatusLoading(false);
      }
    };
   loadPartnerStatus();
 }, [isAuthenticated, client]);

  return (
    <>
      <AppBanner />
      <header className="header">
        <div className="container-fluid">
          <div className="d-none d-md-block">
          <nav className="navbar navbar-expand-lg header-nav"
           >
            <div className="navbar-header d-none d-md-flex">
        
            <Link id="desktopLogo" to={routes.homeOne} className="navbar-brand logo" style={{ marginRight: 16 }}>
              <ImageWithBasePath
                src="assets/img/logon.svg"
                className="img-fluid"
                alt="Logo"
              />
            </Link>

            {/* Small/compact logo */}
            <Link id="desktopLogoSmall" to={routes.homeOne} className="navbar-brand logo-small">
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


            {/* Category toggle — absolutely centred in the navbar row, desktop only */}
            <div style={{
              position: 'absolute',
              left: '50%',
              top: '50%',
              transform: 'translate(-50%, -50%)',
            }}>
              <CategoryToggle />
            </div>

            <ul className="navbar-nav ms-auto d-none d-lg-flex">

                {/* Join Us Button*/}
               {partnerStatus && partnerStatus !== 'approved' && (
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
               )}
              {(isAuthenticated) && partnerStatus === 'approved' && dashboardUrl && !statusLoading && (
                 <li className="nav-item me-3">
                   <a 

                     href={dashboardUrl}
                     target="_blank"
                     rel="noreferrer"
                    //  rel="noopener"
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
                      {translations.nav.dashboard || 'Mode Agence'}
                   </a>
                 </li>
               )}

              <CurrencyToggle />

              {/* Language Dropdown */}
              {(
              <li className="dropdown d-none d-lg-block" style={{ position: 'relative', marginRight: 12  ,zIndex: 300 }}>
                <button
                  type="button"
                  className="dropdown-toggle"
                  data-bs-toggle="dropdown"
                  aria-expanded="false"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    width: 44,
                    height: 44,
                    borderRadius: '9999px',
                    backgroundColor: '#F2F2F2',
                    border: 'none',
                    padding: 0,
                    cursor: 'pointer'
                  }}
                >
                  <i className="fas fa-globe" style={{ fontSize: 18, color: '#000' }} />
                </button>

                <ul
                  className="dropdown-menu dropdown-menu-end mt-2 shadow-sm"
                  style={{ minWidth: 180, zIndex: 2000 }}
                >
                  <li>
                    <button
                      className="dropdown-item"
                      onClick={() => setSelectedLanguage('en')}
                      style={{ fontWeight: selectedLanguage === 'en' ? 'bold' : 'normal' }}
                    >
                      English
                    </button>
                  </li>
                  <li>
                    <button
                      className="dropdown-item"
                      onClick={() => setSelectedLanguage('fr')}
                      style={{ fontWeight: selectedLanguage === 'fr' ? 'bold' : 'normal' }}
                    >
                      Français
                    </button>
                  </li>
                </ul>
              </li>

              )}

              <li className="dropdown d-none d-lg-block" style={{ position: 'relative', marginRight: 8 ,zIndex:1000  }}>
                <button
                  type="button"
                  className="dropdown-toggle"
                  data-bs-toggle="dropdown"
                  aria-expanded="false"
                  aria-haspopup="menu"
                  aria-controls="lang-menu"
                  aria-label="Language menu"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    width: 44,
                    height: 44,
                    borderRadius: '9999px',
                    backgroundColor: '#F2F2F2',
                    border: 'none',
                    padding: 0,
                    cursor: 'pointer'
                  }}
                >
                  <i className="fas fa-bars" style={{ fontSize: 18, color: '#000' }} />
                </button>

                {/* Unauthenticated */}
           {!isAuthenticated && (
  <ul
    className={`dropdown-menu dropdown-menu-end mt-2 shadow-sm ${isUserMenuOpen ? "show" : ""}`}
    style={{ zIndex: 10000 }}
  >
    <li>
      <Link
        className="dropdown-item"
        to={routes.login}
        onClick={() => setIsUserMenuOpen(false)}
      >
        <i className="fa-regular fa-user me-2" /> {translations.nav.signIn}
      </Link>
    </li>
    <li>
      <Link
        className="dropdown-item"
        to={routes.register}
        onClick={() => setIsUserMenuOpen(false)}
      >
        <i className="fa-solid fa-lock me-2" /> {translations.nav.signUp}
      </Link>
    </li>
  </ul>
)}


                {/* Authenticated */}
                {isAuthenticated && client && (
                  <ul id="lang-menu" role="menu" aria-label="Language options"
                    className="dropdown-menu dropdown-menu-end mt-2 shadow-sm"
                    style={{ minWidth: 180, zIndex: 2000 }}>
                    <li className="dropdown-header">{client.clientname}</li>
                    <li>
                      <Link className="dropdown-item" to="/user/user-wishlist">
                        <i className="fa-solid fa-heart me-2" /> {translations.nav.wishlist}
                      </Link>
                    </li>
                    <li>
                      <Link className="dropdown-item" to="/user/user-profile/profile">
                        <i className="fa-solid fa-user me-2" /> {translations.nav.profile}
                      </Link>
                    </li>
                    <li>
                      <Link className="dropdown-item" to={routes.userReviews}>
                        <i className="fa-solid fa-star me-2" /> {translations.nav.reviews}
                      </Link>
                    </li>
                    <li>
                      <Link className="dropdown-item" to={routes.userreservations}>
                        <i className="fa-solid fa-clock-rotate-left me-2" /> {translations.nav.myReservations}
                      </Link>
                    </li>
                    {/* The client's threads with their agencies live here. Before
                        this entry the page had no reachable link anywhere except a
                        home-three-only nav item. Only shown once there's an actual
                        thread to read — surfacing it unconditionally reads as an
                        invitation to message support for no reason. */}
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
                    <li><hr className="dropdown-divider" /></li>
                    <li>
                      <button className="dropdown-item" onClick={handleLogout}>
                        <i className="fa-solid fa-sign-out-alt me-2" /> {translations.nav.logout}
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
        </div>
        {/* Category toggle strip — mobile only, above search bar */}
        <div className="d-flex justify-content-center d-lg-none" style={{ padding: '10px 0 4px' }}>
          <CategoryToggle />
        </div>

        {/* Search Navigation Section */}
        <div className="search-nav-wrapper">
          <SearchNav />
        </div>

        
      </header>
    </>
  );
};

export default Header;