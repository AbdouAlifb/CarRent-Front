import React, { useEffect, useState } from "react";
import { all_routes } from "../router/all_routes";

import { Link } from "react-router-dom";
import ImageWithBasePath from "../../core/data/img/ImageWithBasePath";
import { useLanguage } from "../../core/context/LanguageContext";
import { ToastContainer, toast } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import axios from "axios";
import logo from "../../assets/imgs/logo/Cardnd-Logo-Black.png";
import BASE_URL from '../../config';
import { useAuth } from "../../core/context/AuthContext";

const Footer = () => {
  const { selectedLanguage } = useLanguage();
  const routes = all_routes;
  const { translations } = useLanguage();

  const [isMobile, setIsMobile] = useState(window.innerWidth <= 992);
  const [newsletterEmail, setNewsletterEmail] = useState("");
  const { isAuthenticated, client } = useAuth();



  useEffect(() => {
    const handleResize = () => {
      setIsMobile(window.innerWidth <= 992);
    };

    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const getLanguageDisplay = () => {
    switch (selectedLanguage) {
      case "en":
        return "English (US)";
      case "fr":
        return "Français";
      default:
        return "English (US)";
    }
  };
  const handleNewsletterSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    try {
      await axios.post(`${BASE_URL}/api/newsletter/add`, { email: newsletterEmail });

      toast.success("Subscribed successfully!");
      setNewsletterEmail("");
    } catch (err) {
      toast.error((err as any).response?.data?.error || "Something went wrong");
    }
  };



  return (
    <>
      {/* Mobile Footer */}
      {isMobile && <div style={{ height: "80px" }}></div>}
      {isMobile && (
        <div className="mobile-footer-nav">
          <div className="mobile-nav-item">
            <Link to="/" className="mobile-nav-link">
              <i className="bx bx-search"></i>
              <span>Explore</span>
            </Link>
          </div>

          <div className="mobile-nav-item mobile-nav-center">
            <Link to="/" className="mobile-nav-link mobile-nav-home">
              <img
                src={logo}
                alt="CARDND"
                className="mobile-nav-logo"
              />
              <span>CARDND</span>
            </Link>
          </div>
        {isAuthenticated && client ? (
          <div className="mobile-nav-item">
            <Link to={routes.userProfile} className="mobile-nav-link">
              <i className="bx bx-user"></i>
              <span>Account</span>
            </Link>
          </div>
        ) : (
          <div className="mobile-nav-item">
            <Link to={routes.login} className="mobile-nav-link">
              <i className="bx bx-user"></i>
              <span>Register</span>
            </Link>
          </div>

             )}
         
        </div>
      )}

      {/* Footer : desktop version */}
      {!isMobile && (
        <footer className="footer footer-light">
          {/* Footer Top */}
          <div className="footer-top aos" data-aos="fade-down">
            <div className="container">
              <div className="row">
                <div className="col-lg-3 col-md-6">
                  {/* first line*/}
                  <div className="footer-widget footer-menu">
                    <h2 className="footer-title">
                      {translations.Footer.Explore.ExploreTitle}
                    </h2>
                    <ul>
                      <li>
                        <Link to="/listings/listing-grid">
                          {translations.Footer.Explore.SearchCars}
                        </Link>
                      </li>
                      <li>
                        <Link to={routes.homeOne}>
                          {translations.Footer.Explore.Home}
                        </Link>
                      </li>
                      <li>
                        <Link to={routes.aboutUs}>
                          {translations.Footer.Explore.AboutUs}
                        </Link>
                      </li>
                      {/* <li>
                        <Link to={routes.aboutUs}>Why Cardnd?</Link>
                      </li> */}
                    </ul>
                  </div>
                </div>

                <div className="col-lg-3 col-md-6">
                  {/* second  line */}
                  <div className="footer-widget footer-menu">
                    <h2 className="footer-title">
                      {translations.Footer.Partners.PartnersTitle}
                    </h2>
                    <ul>
                      <li>
                        <Link to="/join-us">
                          {translations.Footer.Partners.List}
                        </Link>
                      </li>
                      {/* <li>
                        <Link to="/join-us">
                          {translations.Footer.Partners.AgencyDash}
                        </Link>
                      </li> */}
                      {/* <li>
                        <Link to="/join-us">How It Works</Link>
                      </li> */}
                      {/* <li>
                        <Link to="/join-us">Revenue Calculator</Link>
                      </li> */}
                    </ul>
                  </div>
                </div>

                <div className="col-lg-3 col-md-6">
                  {/* third line */}
                  <div className="footer-widget footer-menu">
                    <h2 className="footer-title">
                      {translations.Footer.Support.SupportTitle}
                    </h2>
                    <ul>
                      {/* <li>
                        <Link to="/contact-us">Help Center</Link>
                      </li> */}
                      <li>
                        <Link to="/contact-us">
                          {translations.Footer.Support.SupportCon}
                        </Link>
                      </li>
                      <li>
                        <Link to="/pages/terms-condition">
                          {translations.Footer.Support.TerCond}
                        </Link>
                      </li>
                      <li>
                        <Link to="/pages/privacy-policy">
                          {translations.Footer.Support.Policy}
                        </Link>
                      </li>
                    </ul>
                  </div>
                </div>

                <div className="col-lg-3 col-md-6">
                  <div className="footer-contact footer-widget">
                    <h2 className="footer-title">
                      {translations.Footer.Contact}
                    </h2>
                    <div className="footer-contact-info">
                      <div className="footer-address">
                        <span>
                          <i className="feather icon-phone-call" />
                        </span>
                        <div className="addr-info">
                          <Link to="tel:+212708282195">+212 708-282195</Link>
                        </div>
                      </div>
                      <div className="footer-address">
                        <span>
                          <i className="feather icon-mail" />
                        </span>
                        <div className="addr-info">
                          <Link to="mailto:contact@openlluna.com">
                           contact.cardnd@gmail.com
                          </Link>
                        </div>
                      </div>
                      <div className="update-form">
                        <form onSubmit={handleNewsletterSubmit}>

                          <span>
                            <i className="feather icon-mail" />
                          </span>
                          <input
                            type="email"
                            className="form-control"
                            placeholder={translations.Footer.Email}
                            value={newsletterEmail}
                            onChange={(e) => setNewsletterEmail(e.target.value)}
                            required
                          />
                          <button type="submit" className="btn btn-subscribe" aria-label="Subscribe to Cardnd newsletter">
                            <span>
                              <i className="feather icon-send" />
                            </span>
                          </button>
                        </form>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Footer Bottom */}
          <div className="footer-bottom">
            <div className="container">
              {/* Copyright */}
              <div className="copyright">
                <div className="row align-items-center">
                  <div className="col-md-6">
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
                  <div className="col-md-6">
                    <div className="copyright-menu">
                      <div className="vistors-details">
                        {/* Payment Icons */}
                        <ul className="d-flex payment-icons">
                          {/* <li>
                            <Link to="#">
                              <ImageWithBasePath
                                className="img-fluid"
                                src="assets/img/icons/paypal.svg"
                                alt="Paypal"
                              />
                            </Link>
                          </li> */}
                          <li>
                            <Link to="#">
                              <ImageWithBasePath
                                className="img-fluid"
                                src="assets/img/icons/master.svg"
                                alt="Master"
                              />
                            </Link>
                          </li>
                          <li>
                            <Link to="#">
                              <ImageWithBasePath
                                className="img-fluid"
                                src="assets/img/icons/visa.svg"
                                alt="Visa"
                              />
                            </Link>
                          </li>
                        </ul>
                        {/* Language Display */}
                        <div className="language-display">
                          <i
                            className="fas fa-globe"
                            style={{ marginRight: "8px", fontSize: "14px" }}
                          ></i>
                          <span>{getLanguageDisplay()}</span>
                        </div>

                        {/* Currency Display */}
                        <div className="currency-display">
                          <span>MAD</span>
                        </div>
                        {/* Social Icons */}
                        <div className="footer-social-widget">
                          <ul className="nav-social">
                            <li>
                              <a target="_blank" rel="noopener noreferrer"
                                  href="https://web.facebook.com/people/Cardnd/61582910226654/?_rdc=1&_rdr#"
                                  className="simple-social-icon"
                                  aria-label="Facebook (opens in new tab)">
                                <i className="bx bxl-facebook" aria-hidden="true" />
                              </a>
                           </li>
                            <li>
                              <a target="_blank" rel="noopener noreferrer"
                                  href="https://www.instagram.com/cardnd_ma/?hl=fr"
                                  className="simple-social-icon"
                                  aria-label="Instagram (opens in new tab)">
                                <i className="bx bxl-instagram" aria-hidden="true" />
                              </a>
                            </li>
                                                        <li>
                              <a target="_blank" rel="noopener noreferrer"
                                  href="https://x.com/CARDND_MA"
                                  className="simple-social-icon"
                                  aria-label="Instagram (opens in new tab)">
                                <span style={{fontFamily: 'Arial, sans-serif'}}>𝕏</span>
                              </a>
                            </li>
                          </ul>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </footer>
      )}
      <ToastContainer position="top-right" autoClose={3000} />

    </>
  );
};

export default Footer;
