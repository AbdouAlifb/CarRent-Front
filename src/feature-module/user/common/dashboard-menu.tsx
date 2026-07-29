import React from "react";
import { all_routes } from "../../router/all_routes";
import ImageWithBasePath from "../../../core/data/img/ImageWithBasePath";
import { Link, useLocation } from "react-router-dom";
import { useLanguage } from "../../../core/context/LanguageContext";
import { useChatInbox } from "../contexts/ChatInboxContext";
import "../chat-agency.css";

// Labels were hardcoded English here ("My Bookings", "Reviews", …), which breaks the
// French-first rule in CarRent-Front/CLAUDE.md. They now come from the translation
// files like everywhere else — and this is where the client finds their Messages.

const DashboardMenu = () => {
  const routes = all_routes;
  const location = useLocation();
  const { translations } = useLanguage();
  const { unreadTotal } = useChatInbox();
  const isLinkActive = (route: string) => {
    // Check if the current location matches the given route
    return location.pathname === route;
  };
  return (
    <div className="dashboard-section">
      <div className="container">
        <div className="row">
          <div className="col-lg-12">
            <div className="dashboard-menu">
              <ul>
                <li>
                  <Link to={routes.userDashboard} className={isLinkActive(routes.userDashboard) ? "active" : ""}>
                    <ImageWithBasePath
                      src="assets/img/icons/dashboard-icon.svg"
                      alt="Icon"
                    />
                    <span>{translations.nav.dashboard}</span>
                  </Link>
                </li>
                <li>
                  <Link to={routes.userBookings} className={isLinkActive(routes.userBookings) || isLinkActive(routes.userBookingInprogress) || isLinkActive(routes.userBookingUpcoming) || isLinkActive(routes.userBookingComplete) || isLinkActive(routes.userBookingCancelled) ? "active" : ""}>
                    <ImageWithBasePath
                      src="assets/img/icons/booking-icon.svg"
                      alt="Icon"
                    />
                    <span>{translations.nav.myBookings}</span>
                  </Link>
                </li>
                <li>
                  <Link to={routes.userMessages} className={isLinkActive(routes.userMessages) ? "active" : ""}>
                    <ImageWithBasePath
                      src="assets/img/icons/review-icon.svg"
                      alt="Icon"
                    />
                    <span>
                      {translations.nav.messages}
                      {unreadTotal > 0 && (
                        <span className="nav-unread-dot">
                          {unreadTotal > 99 ? "99+" : unreadTotal}
                        </span>
                      )}
                    </span>
                  </Link>
                </li>
                <li>
                  <Link to={routes.userReviews} className={isLinkActive(routes.userReviews) ? "active" : ""}>
                    <ImageWithBasePath
                      src="assets/img/icons/review-icon.svg"
                      alt="Icon"
                    />
                    <span>{translations.nav.reviews}</span>
                  </Link>
                </li>
                <li>
                  <Link to={routes.userWishlist} className={isLinkActive(routes.userWishlist) ? "active" : ""}>
                    <ImageWithBasePath
                      src="assets/img/icons/wishlist-icon.svg"
                      alt="Icon"
                    />
                    <span>{translations.nav.wishlist}</span>
                  </Link>
                </li>
                {/* <li>
                  <Link to={routes.userWallet} className={isLinkActive(routes.userWallet) ? "active" : ""}>
                    <ImageWithBasePath
                      src="assets/img/icons/wallet-icon.svg"
                      alt="Icon"
                    />
                    <span>{translations.nav.wallet}</span>
                  </Link>
                </li> */}
                <li>
                  <Link to={routes.userPayment} className={isLinkActive(routes.userPayment) ? "active" : ""}>
                    <ImageWithBasePath
                      src="assets/img/icons/payment-icon.svg"
                      alt="Icon"
                    />
                    <span>{translations.nav.payments}</span>
                  </Link>
                </li>
                <li>
                <Link to={routes.userSettings} className={isLinkActive(routes.userSettings) || isLinkActive(routes.userSecurity) || isLinkActive(routes.preference) || isLinkActive(routes.notification) || isLinkActive(routes.userIntegration) ? "active" : ""}>
                    <ImageWithBasePath
                      src="assets/img/icons/settings-icon.svg"
                      alt="Icon"
                    />
                    <span>{translations.nav.settings}</span>
                  </Link>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default DashboardMenu;
