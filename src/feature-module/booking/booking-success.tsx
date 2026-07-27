import React, { useContext } from 'react'
import ImageWithBasePath from '../../core/data/img/ImageWithBasePath'
import BASE_URL from '../../config';
import  differenceInDays  from "date-fns/differenceInDays";
import { ReservationContext } from './ReservationContext';
import ActivityCrossSell from '../activities/ActivityCrossSell';
import { ToastContainer } from 'react-toastify';
import { useLanguage } from "../../core/context/LanguageContext";
import  { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import '../activities/activities.css';

const BookingSuccess = () => {
  const { translations } = useLanguage();
  const { reservationData } = useContext(ReservationContext);
  const navigate = useNavigate();
  const [showExitModal, setShowExitModal] = useState(false);

  const stayHere = () => {
    window.history.pushState(null, '', window.location.href);
    setShowExitModal(false);
  };

  useEffect(() => {
    window.history.pushState(null, '', window.location.href);
    const onPopState = () => setShowExitModal(true);
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);


  if (!reservationData.car) {
    return <div>Loading...</div>;
  }

  console.log("the data coming : ", reservationData);

  const startDate = new Date(reservationData.startDate);
  const returnDate = new Date(reservationData.returnDate);
  const numberOfDays = differenceInDays(returnDate, startDate) || 1;

  // Real reference derived from the reservation id (mirrors the CD- reference the
  // backend prints on the e-mail and PDF). The definitive booking code (CRD-CA-/
  // CRD-BK-) does not exist yet at this point: it is minted only when an agency
  // ACCEPTS, and reaches the client in the confirmation e-mail.
  const reservationId = (reservationData as any)?._id || (reservationData as any)?.id || '';
  const reservationNumber = reservationId
    ? `CD-${String(reservationId).slice(-6).toUpperCase()}`
    : '—';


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
                  <p className="success-subtitle">
                    {translations.bookingSuccess.PendingNote}
                  </p>
                  <p className="success-subtitle message" style={{}}>
                    {translations.bookingSuccess.support}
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
                    <span className="detail-value">{translations.bookingSuccess.PendingStatus}</span>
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
                      <strong>{typeof reservationData.car.brand === 'object' ? reservationData.car.brand?.name : reservationData.car.brand} {typeof reservationData.car.subBrand === 'object' ? reservationData.car.subBrand?.name : reservationData.car.subBrand}</strong>
                      <div className="car-model">{reservationData.car.category}</div>
                    </div>
                    
                    <div className="car-image-container">
                      {typeof reservationData.car.subBrand === 'object' && reservationData.car.subBrand?.images && reservationData.car.subBrand.images.length > 0 ? (
                        <ImageWithBasePath
                          src={`${BASE_URL}/api${reservationData.car.subBrand.images[0]}`}
                          alt={reservationData.car.name}
                          className="car-image"
                        />
                      ) : reservationData.car.images && reservationData.car.images.length > 0 ? (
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
                      <div className="feature-item">
                        <img src="/assets/img/icons/car-parts-03.svg" alt="Fuel" />
                        <span>{reservationData.car.fuelType || "Petrol"}</span>
                      </div>
                      <div className="feature-item">
                        <img src="/assets/img/icons/car-parts-01.svg" alt="Transmission" />
                        <span>{reservationData.car.transmission || "Automatic"}</span>
                      </div>
                      <div className="feature-item">
                        <i className="bx bx-user"></i>
                        <span>{reservationData.car.seats || 4} {translations.bookingSuccess.Seats}</span>
                      </div>
                    </div>

                    {/* <div className="car-benefits">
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
                    </div> */}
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
                      {translations.bookingSuccess.Requirements.p4}<strong> 07082-8195</strong> {translations.bookingSuccess.Requirements.p5} <strong>{translations.bookingSuccess.Requirements.p6}</strong> {translations.bookingSuccess.Requirements.p7}
                    </p>
                  </div>

                </div>
              </div>
            </div>
          </div>
     
          {/* Cross-sell: activities in the same city during the booking window */}
          {reservationData?.car?.city && (
            <ActivityCrossSell
              city={reservationData.car.city}
              from={typeof reservationData.startDate === 'string' ? reservationData.startDate : new Date(reservationData.startDate).toISOString()}
              to={typeof reservationData.returnDate === 'string' ? reservationData.returnDate : new Date(reservationData.returnDate).toISOString()}
            />
          )}

          {showExitModal && (
            <div className="act-succ__back-overlay" onClick={stayHere}>
              <div className="act-succ__back-modal" onClick={e => e.stopPropagation()}>
                <div className="act-succ__back-modal-icon">
                  <i className="fas fa-house" />
                </div>
                <h3 className="act-succ__back-modal-title">Quitter cette page ?</h3>
                <p className="act-succ__back-modal-body">
                  Votre demande de réservation est bien enregistrée. Si vous revenez en arrière, vous pourriez accidentellement en créer une nouvelle.
                </p>
                <div className="act-succ__back-modal-btns">
                  <button
                    type="button"
                    className="act-succ__back-modal-btn act-succ__back-modal-btn--home"
                    onClick={() => navigate('/homeOne')}
                  >
                    <i className="fas fa-house" /> Aller à l&apos;accueil
                  </button>
                  <button
                    type="button"
                    className="act-succ__back-modal-btn act-succ__back-modal-btn--stay"
                    onClick={stayHere}
                  >
                    Rester sur cette page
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