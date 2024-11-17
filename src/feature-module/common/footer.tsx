import React, { useEffect } from "react";
import { all_routes } from "../router/all_routes";
import AOS from 'aos';
import 'aos/dist/aos.css';
import { Link } from "react-router-dom";
import ImageWithBasePath from "../../core/data/img/ImageWithBasePath";

const Footer = () => {
  const routes = all_routes;
  AOS.init();
  useEffect(() => {
    AOS.init({
      duration: 1000,
    });
  }, []);
  const handleScroll = () => {
    AOS.refresh();
  };
  useEffect(() => {
    window.addEventListener('scroll', handleScroll);
    return () => {
      window.removeEventListener('scroll', handleScroll);
    };
  }, []);

  return (
    <>
        {/* Footer */}
        <footer className="footer">	
        {/* Footer Top */}	
        <div className="footer-top aos" data-aos="fade-down">
          <div className="container">
            <div className="row">
              <div className="col-lg-7">
                <div className="row">
                  <div className="col-lg-4 col-md-6">
                    {/* Footer Widget */}
                    <div className="footer-widget footer-menu">
                      <h5 className="footer-title">Main Links</h5>
                      <ul>
                        <li>
                          <Link to={routes.aboutUs}>Abous Our Company</Link>
                        </li>
                        <li>
                          <Link to="/contact-us">Contact Us</Link>
                        </li>
                        <li>
                          <Link to="/blog/blog-list">Our Blogs</Link>
                        </li>				
                      </ul>
                    </div>
                    {/* /Footer Widget */}
                  </div>
                  <div className="col-lg-4 col-md-6">
                    {/* Footer Widget */}
                    <div className="footer-widget footer-menu">
                      <h5 className="footer-title">Vehicles </h5>
                      <ul>
                        <li>
                          <Link to="/listings/listing-grid">All  Vehicles</Link>
                        </li>
                        <li>
                          <Link to="/listings/listing-grid">Vehicule Grid</Link>
                        </li>
                        <li>
                          <Link to="/listings/listing-list">Vehicule List</Link>
                        </li>
                      </ul>
                    </div>
                    {/* /Footer Widget */}
                  </div>
                  <div className="col-lg-4 col-md-6">
                    {/* Footer Widget */}
                    <div className="footer-widget footer-menu">
                      <h5 className="footer-title">Quick links</h5>
                      <ul>
                        <li>
                          <Link to="/user/user-wishlist">My WishList</Link>
                        </li>
                        <li>
                          <Link to="/user/user-reviews">My Reviews</Link>
                        </li>
                        <li>
                          <Link to="/user/user-bookings">My Bookings</Link>
                        </li>
                      </ul>
                    </div>
                    {/* /Footer Widget */}
                  </div>
                </div>
              </div>
              <div className="col-lg-5">
                <div className="footer-contact footer-widget">
                  <h5 className="footer-title">Contact Info</h5>
                  <div className="footer-contact-info">									
                    <div className="footer-address">											
                      <span><i className="feather icon-phone-call" /></span>
                      <div className="addr-info">
                        <Link to="tel:+1(888)7601940">+ 212 708-129950</Link>
                      </div>
                    </div>
                    <div className="footer-address">
                      <span><i className="feather icon-mail" /></span>
                      <div className="addr-info">
                        <Link to="mailto:contact@openlluna.com">contact@openlluna.com</Link>
                      </div>
                    </div>
                    <div className="update-form">
                      <form action="#">
                        <span><i className="feather icon-mail" /></span> 
                        <input type="email" className="form-control" placeholder="Enter You Email Here" />
                        <button type="submit" className="btn btn-subscribe"><span><i className="feather icon-send" /></span></button>
                      </form>
                    </div>
                  </div>								
                  <div className="footer-social-widget">
                    <ul className="nav-social">
                      <li>
                        <Link to="#"><i className="fa-brands fa-facebook-f fa-facebook fi-icon" /></Link>
                      </li>
                      <li>
                        <Link to="#"><i className="fab fa-instagram fi-icon" /></Link>
                      </li>
                      <li>
                        <Link to="#"><i className="fab fa-twitter fi-icon" /> </Link>
                      </li>
                      <li>
                        <Link to="#"><i className="fab fa-linkedin fi-icon" /></Link>
                      </li>
                    </ul>
                  </div>
                </div>
              </div>
            </div>					
          </div>
        </div>
        {/* /Footer Top */}
        {/* Footer Bottom */}
        <div className="footer-bottom">
          <div className="container">
            {/* Copyright */}
            <div className="copyright">
              <div className="row align-items-center">
                <div className="col-md-6">
                  <div className="copyright-text">
                    <p>© 2024 CARDND  All Rights Reserved Made by <a href="https://openlluna.com/"  target="_blank" rel="noopener noreferrer">OPEN LLUNA</a>.</p>
                  </div>
                </div>
                <div className="col-md-6">
                  {/* Copyright Menu */}
                  <div className="copyright-menu">
                    <div className="vistors-details">
                      <ul className="d-flex">											
                        <li><Link to="#"><ImageWithBasePath className="img-fluid" src="assets/img/icons/paypal.svg" alt="Paypal" /></Link></li>											
                        <li><Link to="#"><ImageWithBasePath className="img-fluid" src="assets/img/icons/visa.svg" alt="Visa" /></Link></li>
                        <li><Link to="#"><ImageWithBasePath className="img-fluid" src="assets/img/icons/master.svg" alt="Master" /></Link></li>
                        <li><Link to="#"><ImageWithBasePath className="img-fluid" src="assets/img/icons/applegpay.svg" alt="applegpay" /></Link></li>
                      </ul>										   								
                    </div>
                  </div>
                  {/* /Copyright Menu */}
                </div>
              </div>
            </div>
            {/* /Copyright */}
          </div>
        </div>
        {/* /Footer Bottom */}			
      </footer>
      {/* /Footer */}
    </>
  );
};

export default Footer;
