import React, { useContext } from 'react'
import ImageWithBasePath from '../../core/data/img/ImageWithBasePath'
import BASE_URL from '../../config';
import  differenceInDays  from "date-fns/differenceInDays";
import { ReservationContext } from './ReservationContext';
// import jsPDF from 'jspdf';
// import html2canvas from 'html2canvas';
import { ToastContainer } from 'react-toastify';
import { useLanguage } from "../../core/context/LanguageContext";
import  { useEffect, useRef, useState } from "react";
// import { useNavigate } from "react-router-dom";
const BookingSuccess = () => {
  // const routes = all_routes;
  const { translations } = useLanguage();
  const { reservationData } = useContext(ReservationContext);
 const [showExitModal, setShowExitModal] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(3);
  const countdownRef = useRef<number | null>(null);
  const redirectRef = useRef<number | null>(null);

  const startCountdown = () => {
    setSecondsLeft(3);
    // tick every second
    countdownRef.current = window.setInterval(() => {
      setSecondsLeft((s) => {
        if (s <= 1) {
          // hard redirect to avoid history weirdness
          window.location.replace("/homeOne");
          return 0;
        }
        return s - 1;
      });
    }, 1000);
  };

  const clearTimers = () => {
    if (countdownRef.current) {
      clearInterval(countdownRef.current);
      countdownRef.current = null;
    }
    if (redirectRef.current) {
      clearTimeout(redirectRef.current);
      redirectRef.current = null;
    }
  };

  const stayHere = () => {
    setShowExitModal(false);
    clearTimers();
    // prevent immediate re-trigger: push a new state so next "back" hits us again
    window.history.pushState({ from: "booking-success" }, "", window.location.href);
  };
    useEffect(() => {
    // create a state to go "back" to so that popstate definitely fires
    window.history.pushState({ from: "booking-success" }, "", window.location.href);

    const onPopState = () => {
      setShowExitModal(true);
      clearTimers();
      startCountdown();
    };

    // handle bfcache restores too
    const onPageShow = (e: PageTransitionEvent) => {
      const navEntry = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
      const cameFromBF = e.persisted || navEntry?.type === "back_forward";
      if (cameFromBF && showExitModal) {
        // if user navigated back and page got restored, keep modal logic consistent
        clearTimers();
        startCountdown();
      }
    };

    window.addEventListener("popstate", onPopState);
    window.addEventListener("pageshow", onPageShow);

    return () => {
      window.removeEventListener("popstate", onPopState);
      window.removeEventListener("pageshow", onPageShow);
      clearTimers();
    };
  }, [showExitModal]);


  if (!reservationData.car) {
    return <div>Loading...</div>;
  }

  console.log("the data coming : ", reservationData);

  const startDate = new Date(reservationData.startDate);
  const returnDate = new Date(reservationData.returnDate);
  const numberOfDays = differenceInDays(returnDate, startDate) || 1;

  // Generate dummy booking reference numbers
  const reservationNumber = `CH${Date.now().toString().slice(-10)}`;
  const confirmationCode = `${Date.now().toString().slice(-6)}mount855`;


const formatDateTime = (date: Date, timeString?: string) => {
  return {
    date: date.toLocaleDateString('en-US', { 
      month: 'long', 
      day: 'numeric', 
      year: 'numeric' 
    }),
    time: timeString || 'Time not set'
  };
};

const pickupDateTime = formatDateTime(startDate, reservationData.pickupTime);
const dropoffDateTime = formatDateTime(returnDate, reservationData.returnTime);

  return (
    <div>
      <ToastContainer/>
      
      <div className="booking-new-module">
        <div className="container">
          {/* Success Header and Timeline Row */}
          <div className="success-header-timeline-row">
            <div className="row">
              {/* Success Header */}
              <div className="col-lg-6">
                <div className="success-confirmation-header">
                  <div className="success-icon-wrapper">

                  </div>
                  <h2 className="success-title">{translations.bookingSuccess.confirmation}

                      <i className="fa-solid fa-check"></i>
                  </h2>

                  <p className="success-subtitle">
                    {translations.bookingSuccess.Emailed} {reservationData.email}
                  </p>
                  <p className="success-subtitle message" style={{}}>
                    One of our support agents may reach out shortly to confirm your booking details and assist with any questions you might have.
                  </p>
                  <div className="brand-thank-you">
                    <h3>{translations.bookingSuccess.Thankyou}</h3>
                    <h3 style={{color: "#065a2b"}}>Cardnd!</h3>
                  </div>
                </div>
              </div>

              {/*Timeline */}
              <div className="col-lg-6">
                <div className="booking-timeline">
                  <div className="timeline-item pickup-item">
                    <div className="timeline-marker">
                      <div className="marker-dot pickup-dot"></div>
                    </div>
                    <div className="timeline-content">
                      <div className="timeline-header">
                        <h3>{translations.bookingSuccess.PickUp}</h3>
                      </div>
                      <div className="timeline-time">{pickupDateTime.date}</div>
                      <div className="timeline-time">{pickupDateTime.time}</div>
                      <div className="timeline-location">
                        {reservationData.deliveryLocation}
                      </div>
                    </div>
                  </div>

                  <div className="timeline-connector"></div>

                  <div className="timeline-item dropoff-item">
                    <div className="timeline-marker">
                      <div className="marker-dot dropoff-dot"></div>
                    </div>
                    <div className="timeline-content">
                      <div className="timeline-header">
                        <h3>{translations.bookingSuccess.DropOff}</h3>
                      </div>
                      <div className="timeline-time">{dropoffDateTime.date}</div>
                      <div className="timeline-time">{dropoffDateTime.time}</div>
                      <div className="timeline-location">
                        {reservationData.returnLocation}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="booking-success-content" id="invoice">

            {/* Main Content Row */}
            <div className="row">
              {/* Booking Details & Car Specifications */}
              <div className="col-lg-6">
                <h3 className="section-title">{translations.bookingSuccess.SummaryTitle}</h3>
                
                {/* Booking Details */}
                <div className="car-specs-card">
                  <h4 className="card-title">{translations.bookingSuccess.BookingDetails}</h4>
                  
                  <div className="booking-detail-item">
                    <span className="detail-label">{translations.bookingSuccess.ReservationNumber}</span>
                    <span className="detail-value">{reservationNumber}</span>
                  </div>
                  
                  <div className="booking-detail-item">
                    <span className="detail-label">{translations.bookingSuccess.ConfirmationCode}</span>
                    <span className="detail-value">{confirmationCode}</span>
                  </div>
                  
                  <div className="booking-detail-item">
                    <span className="detail-label">{translations.bookingSuccess.RentalDays}</span>
                    <span className="detail-value">{numberOfDays}</span>
                  </div>
                </div>

                {/* Car Specifications */}
                <div className="car-specs-card">
                  <h4 className="card-title">{translations.bookingSuccess.CarSpecifications}</h4>
                  
                  <div className="car-info">
                    <div className="car-name">
                      <strong>{reservationData.car.brand} {reservationData.car.subBrand}</strong>
                      <div className="car-model">{reservationData.car.category}</div>
                    </div>
                    
                    <div className="car-image-container">
                      {reservationData.car.images && reservationData.car.images.length > 0 ? (
                        <ImageWithBasePath
                          src={`${BASE_URL}/api${reservationData.car.images[0]}`}
                          alt={reservationData.car.name}
                          className="car-image"
                        />
                      ) : (
                        <img src="/assets/img/car-placeholder.jpg" alt="Car" className="car-image" />
                      )}
                    </div>

                    <div className="car-features">
                       {reservationData.car.images && reservationData.car.images.length > 0 ? (
                        <>
                      <div className="feature-item">
                        <img src="/assets/img/icons/car-parts-03.svg" alt="Fuel" />
                        <span>{reservationData.car.fuelType}</span>
                      </div>
                      <div className="feature-item">
                        <img src="/assets/img/icons/car-parts-01.svg" alt="Transmission" />
                        <span>{reservationData.car.transmission}</span>
                      </div>
                      <div className="feature-item">
                        <i className="bx bx-user"></i>
                        <span>{reservationData.car.seats} {translations.bookingSuccess.Seats}</span>
                      </div>
                      </>
                      ) : (
                        <>
                      <div className="feature-item">
                        <i className="bx bx-gas-pump"></i>
                        <span>Petrol</span>
                      </div>
                      <div className="feature-item">
                        <i className="bx bx-cog"></i>
                        <span>Automatic</span>
                      </div>
                      <div className="feature-item">
                        <i className="bx bx-user"></i>
                        <span>4 Seats</span>
                      </div>
                      </>
                        
                       )}
                    </div>

                    <div className="car-benefits">
                      <div className="benefit-item">    
                        <span>{translations.bookingSuccess.FreeCancellation}</span>
                         <i className="fa-solid fa-check benefit-check"></i>
                      </div>
                      <div className="benefit-item">
                        <span>{translations.bookingSuccess.PriceGuarantee}</span>
                        <i className="fa-solid fa-check benefit-check"></i>
                      </div>
                      <div className="benefit-item">
                        <span>{translations.bookingSuccess.DamageWaiver}</span>
                        <i className="fa-solid fa-check benefit-check"></i>
                      </div>
                      <div className="benefit-item">
                        <span>{translations.bookingSuccess.TheftProtection}</span>
                        <i className="fa-solid fa-check benefit-check"></i>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
              
              {/* Payment Summary */}
              <div className="col-lg-6">
                <div className="rental-summary-section">
                  <div className="summary-card payment-summary-card">
                    <h4 className="card-title">{translations.bookingSuccess.PaymentSummary}</h4>
                    <div className="detail-row">
                      <span className="detail-label">{translations.bookingSuccess.Subtotal}</span>
                      <span className="detail-value">{reservationData.totalPrice.toFixed(2)} Dhs</span>
                    </div>
                    <div className="detail-row">
                      <span className="detail-label">{translations.bookingSuccess.Tax}</span>
                      <span className="detail-value">0 Dhs</span>
                    </div>
                    <div className="detail-row total-row">
                      <span className="detail-label">{translations.bookingSuccess.Total}</span>
                      <span className="detail-value total-price">{reservationData.totalPrice.toFixed(2)} Dhs</span>
                    </div>
                    <div className="price-note">
                      {translations.bookingSuccess.Note}
                    </div>
                  </div>
                  
                  {/* Additional Requirements and Contact Info */}
                  <div className="additional-info">
                    <p>
                      <strong>{translations.bookingSuccess.Requirements.p1}</strong> {translations.bookingSuccess.Requirements.p2}
                    </p>
                    <p>{translations.bookingSuccess.Requirements.p3}</p>
                    <p>
                      {translations.bookingSuccess.Requirements.p4}<strong> 07 xx xx xx xx</strong> {translations.bookingSuccess.Requirements.p5} <strong>{translations.bookingSuccess.Requirements.p6}</strong> {translations.bookingSuccess.Requirements.p7}
                    </p>
                  </div>

                </div>
              </div>
            </div>
          </div>
          {/* Print Button */}
          {/* <div className="print-btn text-center">
            <Link to={routes.listingGrid} className="btn btn-primary">
             {translations.bookingSuccess.ReturnHome}
            </Link>
            <button onClick={handlePrint} className="btn btn-secondary">
             {translations.bookingSuccess.Print}
            </button>
          </div> */}
          {showExitModal && (
  <div
    style={{
      position: "fixed",
      inset: 0,
      background: "rgba(0,0,0,0.5)",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      zIndex: 9999,
    }}
    role="dialog"
    aria-modal="true"
  >
    <div
      style={{
        width: "min(90vw, 420px)",
        background: "#fff",
        borderRadius: 12,
        padding: 20,
        boxShadow: "0 10px 30px rgba(0,0,0,0.2)",
      }}
    >
      <h4 style={{ marginBottom: 8 }}>Leave this page?</h4>
      <p style={{ margin: 0 }}>
        You’ll be redirected to the home page in <strong>{secondsLeft}</strong> seconds.
      </p>
      <div style={{ display: "flex", gap: 10, marginTop: 16, justifyContent: "flex-end" }}>
        <button
          className="btn btn-secondary"
          onClick={stayHere}
        >
          Stay
        </button>
        <button
          className="btn btn-primary"
          onClick={() => window.location.replace("/homeOne")}
        >
          Go now
        </button>
      </div>
    </div>
  </div>
)}

        </div>
      </div>
    </div>
  )
}

export default BookingSuccess