import React, { useContext } from 'react'
import ImageWithBasePath from '../../core/data/img/ImageWithBasePath'
import BASE_URL from '../../config';
import  differenceInDays  from "date-fns/differenceInDays";
import { ReservationContext } from './ReservationContext';
// import jsPDF from 'jspdf';
// import html2canvas from 'html2canvas';
import { ToastContainer } from 'react-toastify';
import { useLanguage } from "../../core/context/LanguageContext";

const BookingSuccess = () => {
  // const routes = all_routes;
  const { translations } = useLanguage();
  const { reservationData } = useContext(ReservationContext);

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

  // const handlePrint = () => {
  //   console.log('handlePrint called');
  //   const input = document.getElementById('invoice');
  //   if (input) {
  //     html2canvas(input, { useCORS: true }).then((canvas) => {
  //       const imgData = canvas.toDataURL('image/png');
  //       const pdf = new jsPDF('p', 'pt', 'a4');

  //       // Add logo
  //       const logo = new Image();
  //       logo.src = '/assets/img/logo.png';
  //       logo.onload = () => {
  //         pdf.addImage(logo, 'PNG', 50, 20, 100, 50);
  //         pdf.setFontSize(20);
  //         pdf.text('Invoice', 50, 100);

  //         const imgProps = pdf.getImageProperties(imgData);
  //         const pdfWidth = pdf.internal.pageSize.getWidth();
  //         const pdfHeight = (imgProps.height * pdfWidth) / imgProps.width;

  //         pdf.addImage(imgData, 'PNG', 0, 150, pdfWidth, pdfHeight - 150);
  //         pdf.save('invoice.pdf');
  //       };

  //       logo.onerror = (error) => {
  //         console.error('Error loading logo image:', error);
  //         pdf.setFontSize(20);
  //         pdf.text('Invoice', 50, 50);

  //         const imgProps = pdf.getImageProperties(imgData);
  //         const pdfWidth = pdf.internal.pageSize.getWidth();
  //         const pdfHeight = (imgProps.height * pdfWidth) / imgProps.width;

  //         pdf.addImage(imgData, 'PNG', 0, 100, pdfWidth, pdfHeight - 100);
  //         pdf.save('invoice.pdf');
  //       };
  //     }).catch((error) => {
  //       console.error('Error generating PDF:', error);
  //     });
  //   }
  // };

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
                  <div className="brand-thank-you">
                    <h3>{translations.bookingSuccess.Thankyou}</h3>
                    <h3>Cardnd!</h3>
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
                      <strong>{reservationData.car.name}</strong>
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
                        <i className="bx bx-gas-pump"></i>
                        <span>{reservationData.car.fuelType}</span>
                      </div>
                      <div className="feature-item">
                        <i className="bx bx-cog"></i>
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
        </div>
      </div>
    </div>
  )
}

export default BookingSuccess