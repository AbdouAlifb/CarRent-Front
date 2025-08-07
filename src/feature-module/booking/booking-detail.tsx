import React, { useContext, useEffect, useState } from "react";
import ImageWithBasePath from "../../core/data/img/ImageWithBasePath";
import { Dropdown } from "primereact/dropdown";
import { Link, useNavigate } from "react-router-dom";
import { all_routes } from "../router/all_routes";
import BASE_URL from "../../config";
import { ReservationContext } from "./ReservationContext";
import { toast, ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import { useAuth } from "../../core/context/AuthContext";
import axios from "axios";  
import PhoneInput from 'react-phone-input-2';
import 'react-phone-input-2/lib/bootstrap.css'; 
const BookingDetail = () => {
  const routes = all_routes;
  const { reservationData, setReservationData, resetReservationData } = useContext(ReservationContext);
  const { isAuthenticated, client } = useAuth();
  const [paymentType, setPaymentType] = useState("card"); // 'card' or 'cash'
  console.log("client data ", client);
const cardDisabled = true;
  // if (!reservationData.car) {
  //   return <div>Loading...</div>;
  // }

  useEffect(() => {
    if (isAuthenticated && client) {
      setReservationData((prev) => ({
        ...prev,
        firstName: client.clientname || "",
        email: client.email || prev.email,
      }));
    }
  }, [isAuthenticated, client, setReservationData]);

   useEffect(() => {
    if (!reservationData.country) {
      setReservationData((prev) => ({
        ...prev,
        country: country[0], 
      }));
    }
  }, [reservationData.country, setReservationData]);

  const validateFields = () => {
    const {
      firstName,
      lastName,
      // idPassportNumber,
      phoneNumber,
      email,
      country,
      termsAccepted,
    } = reservationData;

    if (!firstName) {
      toast.error("Please enter your Driver's Name", {
        position: "top-right",
        autoClose: 3000,
        hideProgressBar: true,
        closeOnClick: true,
        pauseOnHover: true,
        draggable: true,
      });
      return false;
    }

    if (!isAuthenticated && !lastName) {
      toast.error("Please enter your Driver's Surname", {
        position: "top-right",
        autoClose: 3000,
        hideProgressBar: true,
        closeOnClick: true,
        pauseOnHover: true,
        draggable: true,
      });
      return false;
    }

    // if (!idPassportNumber) {
    //   toast.error("Please enter your ID/Passport Number", {
    //     position: "top-right",
    //     autoClose: 3000,
    //     hideProgressBar: true,
    //     closeOnClick: true,
    //     pauseOnHover: true,
    //     draggable: true,
    //   });
    //   return false;
    // }

    if (!phoneNumber) {
      toast.error("Please enter your Contact Phone Number", {
        position: "top-right",
        autoClose: 3000,
        hideProgressBar: true,
        closeOnClick: true,
        pauseOnHover: true,
        draggable: true,
      });
      return false;
    }

    if (!email) {
      toast.error("Please enter your Email", {
        position: "top-right",
        autoClose: 3000,
        hideProgressBar: true,
        closeOnClick: true,
        pauseOnHover: true,
        draggable: true,
      });
      return false;
    }

    if (!country) {
      toast.error("Please select your Country", {
        position: "top-right",
        autoClose: 3000,
        hideProgressBar: true,
        closeOnClick: true,
        pauseOnHover: true,
        draggable: true,
      });
      return false;
    }

    if (!termsAccepted) {
      toast.error("You must accept the Terms & Conditions", {
        position: "top-right",
        autoClose: 3000,
        hideProgressBar: true,
        closeOnClick: true,
        pauseOnHover: true,
        draggable: true,
      });
      return false;
    }

    return true;
  };

const handleConfirmAndPay = async () => {
  if (!validateFields()) return;

  if (paymentType === 'cash') {
    try {
      await createReservation(reservationData, client?.clientId || '');
       toast.success("Booking confirmed! Pay cash on delivery.", {
       autoClose: 2500,
       onClose: () => {
         resetReservationData();           // run *after* toast disappears
         navigate(routes.homeOne);  // or routes.homeOne
       },
     });
      // navigate(routes.bookingSuccess);
    } catch (err: any) {
      toast.error(
        err.response?.data?.message || 'Failed to create reservation'
      );
    }
  } else {
    navigate(routes.bookingPayment);
  }
};

  const handleFirstNameChange = (value: string) => {
    setReservationData((prevData) => ({ ...prevData, firstName: value }));
  };

  const handleLastNameChange = (value: string) => {
    setReservationData((prevData) => ({ ...prevData, lastName: value }));
  };

  // const handleIdPassportChange = (value: string) => {
  //   setReservationData((prevData) => ({
  //     ...prevData,
  //     idPassportNumber: value,
  //   }));
  // };

  interface CountryOption {
    name: string;
    code: string;
  }

  const handleCountryChange = (value: CountryOption) => {
    setReservationData((prevData) => ({
      ...prevData,
      country: value,
    }));
  };

  const handleEmailChange = (value: string) => {
    setReservationData((prevData) => ({ ...prevData, email: value }));
  };

  const handlePhoneNumberChange = (value: string) => {
    setReservationData((prevData) => ({ ...prevData, phoneNumber: value }));
  };

  const handleTermsAcceptedChange = (value: boolean) => {
    setReservationData((prevData) => ({ ...prevData, termsAccepted: value }));
  };

  const handlePrivacyConsentChange = (value: boolean) => {
    setReservationData((prevData) => ({ ...prevData, privacyConsent: value }));
  };

  const navigate = useNavigate();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (validateFields()) {
      handleConfirmAndPay();
    }
  };

  console.log("final reservation data ", reservationData);

  const country = [
    { name: "Morocco", code: "MA" },
    { name: "France", code: "FR" },
    { name: "Spain", code: "ES" },
  ];

  const handleLoginRedirect = () => {
    navigate("/authentication/login", { state: { from: location.pathname } });
  };
const createReservation = async (data: typeof reservationData, clientId = '') => {
  const fd = new FormData();
  fd.append('car', data.car._id);
  fd.append('client', clientId);
  fd.append('rentalType', data.rentalType);
  fd.append('sameReturnLocation', String(data.sameReturnLocation));
  fd.append('startDate', data.startDate.toISOString());
  fd.append('returnDate', data.returnDate.toISOString());
  fd.append('totalPrice', String(data.totalPrice));
  fd.append('deliveryLocation', data.deliveryLocation || '');
  fd.append('returnLocation', data.returnLocation || '');
  fd.append('pickupTime', data.pickupTime || '');
  fd.append('returnTime', data.returnTime || '');
  fd.append('firstName', data.firstName || '');
  fd.append('lastName', data.lastName || '');
  fd.append('country', data.country?.name || '');
  fd.append('city', data.city || '');
  fd.append('email', data.email || '');
  fd.append('phoneNumber', data.phoneNumber || '');
  fd.append('termsAccepted', String(data.termsAccepted));

  // do NOT set Content-Type – axios adds the multipart boundary for you
  return axios.post(`${BASE_URL}/api/reservations`, fd);
};
  return (
    <div>
      <ToastContainer />
      <div className="booking-new-module">
        <div className="container">
          {/* <div className="booking-wizard-head">
            <div className="row align-items-center">
              <div className="col-xl-4 col-lg-3">
                <div className="booking-head-title">
                  <h4>Reserve Your Car</h4>
                  <p>Complete the following steps</p>
                </div>
              </div>
              <div className="col-xl-8 col-lg-9">
                <div className="booking-wizard-lists">
                  <ul>
                    <li className="active activated">
                      <span>
                        <ImageWithBasePath
                          src="assets/img/icons/booking-head-icon-01.svg"
                          alt="Booking Icon"
                        />
                      </span>
                      <h6>Location &amp; Time</h6>
                    </li>
                    <li className="active">
                      <span>
                        <ImageWithBasePath
                          src="assets/img/icons/booking-head-icon-03.svg"
                          alt="Booking Icon"
                        />
                      </span>
                      <h6>Detail</h6>
                    </li>
                    <li>
                      <span>
                        <ImageWithBasePath
                          src="assets/img/icons/booking-head-icon-04.svg"
                          alt="Booking Icon"
                        />
                      </span>
                      <h6>Checkout</h6>
                    </li>
                    <li>
                      <span>
                        <ImageWithBasePath
                          src="assets/img/icons/booking-head-icon-05.svg"
                          alt="Booking Icon"
                        />
                      </span>
                      <h6>Booking Confirmed</h6>
                    </li>
                  </ul>
                </div>
              </div>
            </div>
          </div> */}
          <div className="booking-detail-info">
            <div className="row">
              <div className="col-lg-4 theiaStickySidebar">
                <div className="booking-sidebar">
                  <div className="booking-sidebar-card">
                    <div className="booking-sidebar-head">
                      <h5>Car Details</h5>
                    </div>
                    <div className="booking-sidebar-body">
                      <div className="booking-car-detail">
                        <span className="car-img">
                          {reservationData.car.images &&
                          reservationData.car.images.length > 0 ? (
                            <Link
                              to={`${routes.listingDetails}/${reservationData.car._id}`}
                            >
                              <img
                                src={`${BASE_URL}/api/uploads/${reservationData.car.images[0]}`}
                                className="img-fluid"
                                alt={reservationData.car.name}
                              />
                            </Link>
                          ) : (
                            <div>No Image Available</div>
                          )}
                        </span>
                        <div className="care-more-info">
                          <h5>{reservationData.car.name}</h5>
                          <p>{reservationData.car.city}</p>
                          <Link
                            to={`${routes.listingDetails}/${reservationData.car._id}`}
                          >
                            View Car Details
                          </Link>
                        </div>
                      </div>
                      <div className="booking-vehicle-rates">
                        <ul>
                          <li className="total-rate">
                            <h6>Subtotal</h6>
                            <h5>{reservationData.totalPrice} MAD</h5>
                          </li>
                        </ul>
                      </div>
                    </div>
                  </div>
                  <div className="booking-sidebar-card">
                    <div className="booking-sidebar-head d-flex justify-content-between align-items-center">
                      <h5>Location &amp; Time</h5>
                      <Link
                        to={`${routes.bookingCheckout}/${reservationData.car._id}`}
                        className="d-flex align-items-center"
                      >
                        <i className="bx bx-edit-alt me-2" />
                        Edit
                      </Link>
                    </div>
                    <div className="booking-sidebar-body">
                      <ul className="location-address-info">
                        <li>
                          <h6>Rental Type</h6>
                          <p>
                            {reservationData.rentalType === "delivery"
                              ? "Delivery"
                              : "Self Pickup"}
                          </p>
                        </li>
                        {reservationData.rentalType === "delivery" ? (
                          <>
                            <li>
                              <h6>Delivery Location &amp; Time</h6>
                              <p>{reservationData.deliveryLocation}</p>
                              <p>
                                {reservationData.startDate?.toLocaleDateString()}{" "}
                                - {reservationData.pickupTime || "Time not set"}
                              </p>
                            </li>
                            <li>
                              <h6>Return Location &amp; Time</h6>
                              <p>
                                {reservationData.sameReturnLocation
                                  ? reservationData.deliveryLocation
                                  : reservationData.returnLocation}
                              </p>
                              <p>
                                {reservationData.returnDate?.toLocaleDateString()}{" "}
                                - {reservationData.returnTime || "Time not set"}
                              </p>
                            </li>
                          </>
                        ) : (
                          <>
                            <li>
                              <h6>Pickup Location &amp; Time</h6>
                              <p>{reservationData.car.location}</p>
                              <p>
                                {reservationData.startDate?.toLocaleDateString()}{" "}
                                - {reservationData.startTime || "Time not set"}
                              </p>
                            </li>
                            <li>
                              <h6>Return Location &amp; Time</h6>
                              <p>
                                {reservationData.sameReturnLocation
                                  ? reservationData.car.location
                                  : reservationData.returnLocation}
                              </p>
                              <p>
                                {reservationData.returnDate?.toLocaleDateString()}{" "}
                                - {reservationData.returnTime || "Time not set"}
                              </p>
                            </li>
                          </>
                        )}
                      </ul>
                    </div>
                  </div>
                  <div className="total-rate-card">
                    <div className="vehicle-total-price">
                      <h5>Total</h5>
                      <span>{reservationData.totalPrice} MAD</span>
                    </div>
                  </div>
                </div>
              </div>
              <div className="col-lg-8">
                <div className="booking-information-main">
                  {/* reservation form starts */}
                  <form onSubmit={handleSubmit}>
                    <div className="booking-information-card">
                      <div className="booking-info-head justify-content-between">
                        <div className="d-flex align-items-center">
                          <span
                          style={{
                            display: 'inline-flex',      // keeps icon centred
                            alignItems: 'center',
                            justifyContent: 'center',
                            width: 32,                   // match your design
                            height: 32,
                            borderRadius: 6,             // keep the rounded square
                            backgroundColor: '#176539',  // ✅ green background
                            color: '#fff'                // white icon stroke for contrast
                          }}
                        >
                          <i className="bx bx-add-to-queue" />
                        </span>

                          <h5>Billing Info</h5>
                        </div>
                        {!isAuthenticated || !client ? (
                          <div className="d-flex align-items-center">
                            <h6>Returning customer?</h6>
                            <button
                              onClick={handleLoginRedirect}
                              className="btn btn-secondary ms-3"
                            >
                              <i className="bx bx-user me-2" />
                              Sign In
                            </button>
                          </div>
                        ) : null}
                      </div>
                      <div className="booking-info-body">
                        <div className="row">
                          {/* Driver's Name */}
                          <div className="col-md-4">
                            <div className="input-block">
                              <label className="form-label">
                                Driver&apos;s First Name{" "}
                                <span className="text-danger"> *</span>
                              </label>
                              <input
                                type="text"
                                className="form-control"
                                placeholder="Enter Name"
                                value={reservationData.firstName}
                                onChange={(e) =>
                                  handleFirstNameChange(e.target.value)
                                }
                                required
                              />
                            </div>
                          </div>
                          {/* Driver's Surname */}
                          <div className="col-md-4">
                            <div className="input-block">
                              <label className="form-label">
                                Driver&apos;s Last Name{" "}
                                <span className="text-danger"> *</span>
                              </label>
                              <input
                                type="text"
                                className="form-control"
                                placeholder="Enter Surname"
                                value={reservationData.lastName}
                                onChange={(e) =>
                                  handleLastNameChange(e.target.value)
                                }
                              />
                            </div>
                          </div>
                          {/* ID/Passport Number */}
                          {/* <div className="col-md-4">
                            <div className="input-block">
                              <label className="form-label">
                                ID/passport number{" "}
                                <span className="text-danger"> *</span>
                              </label>
                              <input
                                type="text"
                                className="form-control"
                                placeholder="Enter ID or password number"
                                value={reservationData.idPassportNumber || ""}
                                onChange={(e) =>
                                  handleIdPassportChange(e.target.value)
                                }
                                required
                              />
                            </div>
                          </div> */}
                          {/* Contact Phone Number */}
                         <div className="col-md-4">
                          <div className="input-block">
                            <label className="form-label">
                              Contact phone number <span className="text-danger">*</span>
                            </label>

                            {/* wrap in input-group so BS classes do the heavy lifting */}
                {/* unified phone field */}
                        <div className="input-group" style={{ maxWidth: 300 }}>
                          <PhoneInput
                            country="ma"
                            enableSearch
                            value={reservationData.phoneNumber}
                            onChange={handlePhoneNumberChange}

                            /* flag button */
                            buttonStyle={{
                              width: 44,                       // fixed width so we can offset input
                              border: '1px solid #000',
                              borderRight: 0,
                              borderRadius: '6px 0 0 6px',
                              background: '#fff',
                              padding: '0 6px',
                              height: 40,
                            }}

                            /* text box */
                            inputStyle={{
                              border: '1px solid #000',
                              borderRadius: '0 6px 6px 0',
                              height: 40,
                              fontSize: 13,
                              width: '100%',
                              paddingLeft: 52,                 // flag width (44) + 8 px spacing
                              boxSizing: 'border-box',
                            }}

                            containerStyle={{ width: '100%' }}
                            placeholder="06 12 34 56 78"
                          />
                        </div>

                          </div>
                        </div>

                          {/* Email  */}
                          <div className="col-md-4">
                            <div className="input-block">
                              <label className="form-label">
                                Email <span className="text-danger"> *</span>
                              </label>
                              <input
          type="email"
          required
          pattern="^[^\s@]+@[^\s@]+\.[^\s@]+$"      // basic RFC-like check
          className="form-control"
          placeholder="you@example.com"
          value={reservationData.email}
          onChange={e => handleEmailChange(e.target.value)}
        />

                            </div>
                          </div>
                          {/* Country */}
                          <div className="col-md-4">
                            <div className="input-block">
                              <label className="form-label">
                                Country <span className="text-danger"> *</span>
                              </label>
                              <Dropdown
                                value={reservationData.country}
                                onChange={(e) => handleCountryChange(e.value)}
                                options={country}
                                optionLabel="name"
                                placeholder="Select Country"
                                className="w-100"
                              />
                            </div>
                          </div>
                          {/* Terms and Conditions */}
                          <div className="col-md-12">
                            <div className="input-block">
                              <label className="custom_check d-inline-flex location-check m-0">
                                <span>
                                  I have read and accept the{" "}
                                  <Link to="#" className="text-primary">
                                    General Terms and Conditions
                                  </Link>{" "}
                                  for Vehicle Rental and the{" "}
                                  <Link to="#" className="text-primary">
                                    Privacy Policy
                                  </Link>
                                  .
                                </span>
                                <input
                                  type="checkbox"
                                  name="termsAccepted"
                                  checked={reservationData.termsAccepted}
                                  onChange={(e) =>
                                    handleTermsAcceptedChange(e.target.checked)
                                  }
                                />
                                <span className="checkmark" />
                              </label>
                            </div>
                          </div>
                          {/* Privacy Consent */}
                          <div className="col-md-12">
                            <div className="input-block">
                              <label className="custom_check d-inline-flex location-check m-0">
                                <span>
                                  Yes, I give my consent to receive information
                                  and personalized offers from{" "}
                                  <strong>CARDND</strong>. View our{" "}
                                  <Link to="#" className="text-primary">
                                    Privacy Policy
                                  </Link>
                                  .
                                </span>
                                <input
                                  type="checkbox"
                                  name="privacyConsent"
                                  checked={
                                    reservationData.privacyConsent || false
                                  }
                                  onChange={(e) =>
                                    handlePrivacyConsentChange(e.target.checked)
                                  }
                                />
                                <span className="checkmark" />
                              </label>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Payment Type Selection */}
                    <div className="booking-information-card">
                      <div className="booking-info-head justify-content-between">
                        <div className="d-flex align-items-center">
                          <span
                          style={{
                            display: 'inline-flex',      // keeps icon centred
                            alignItems: 'center',
                            justifyContent: 'center',
                            width: 32,                   // match your design
                            height: 32,
                            borderRadius: 6,             // keep the rounded square
                            backgroundColor: '#176539',  // ✅ green background
                            color: '#fff'                // white icon stroke for contrast
                          }}
                          >
                            <i className="bx bx-dollar-circle" />
                          </span>
                          <h5>Select type of payment</h5>
                        </div>
                      </div>
                      <div className="payment-method-types">
                        <ul>
                          <li>
  <style>{`
    .payment_custom_check.disabled .payment_checkmark {
      filter: blur(1.5px);
      opacity: 0.45;
      pointer-events: none;          /* block clicks on inner area */
    }
    .payment_custom_check.disabled {
      cursor: not-allowed;
    }
    .coming-soon {
      margin: 4px 0 0;
      font-size: 0.75rem;
      font-weight: 600;
      color: #666;
      text-align: left;              /* keep it aligned with the option */
    }
  `}</style>

  <label className={`payment_custom_check ${cardDisabled ? 'disabled' : ''}`}>
    <input
      type="radio"
      name="paymentType"
      value="card"
      disabled={cardDisabled}
      checked={paymentType === "card"}
      onChange={() => {
        if (cardDisabled) return;    // safety guard
        setPaymentType('card');
        setReservationData(d => ({ ...d, paymentMethod: 'card' }));
      }}
    />

    <div className="payment_checkmark">
      <div className="checked-title">
        <i className="bx bx-credit-card payment-icon"></i>
        <div className="payment-content">
          <h6 className="payment-label">Credit or debit card</h6>
          <div className="payment-logos">
            <ImageWithBasePath
              src="assets/img/icons/wallet-01.svg"
              alt="Visa"
              className="card-logo"
            />
            <ImageWithBasePath
              src="assets/img/icons/wallet-02.svg"
              alt="Mastercard"
              className="card-logo"
            />
          </div>
        </div>
      </div>
    </div>
  </label>

  {cardDisabled && <p className="coming-soon">Coming Soon</p>}
</li>

                          <li>
                            <label className="payment_custom_check">
                              <input
                                type="radio"
                                name="paymentType"
                                value="cash"
                                checked={paymentType === "cash"}
                                onChange={() => {
  setPaymentType('cash');
  setReservationData(d => ({ ...d, paymentMethod: 'cod' }));
}}
                              />
                              <div className="payment_checkmark">
                                <div className="checked-title">
                                  <i className="bx bx-money payment-icon"></i>
                                  <div className="payment-content">
                                    <h6 className="payment-label">
                                      Cash on Delivery
                                    </h6>
                                  </div>
                                </div>
                              </div>
                            </label>
                          </li>
                        </ul>

                        {paymentType === "cash" && (
                          <div className="cash-delivery-notice">
                            <i className="bx bx-error-alt notice-icon"></i>
                            <div className="notice-content">
                              <div className="notice-title">
                                Important Notice (Cash on Delivery)
                              </div>
                              <p className="notice-text">
                                Cash bookings are not secured — agencies may
                                cancel if someone pays online first. Confirm
                                instantly by paying online.
                              </p>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Navigation Buttons */}
                    <div className="booking-info-btns d-flex justify-content-end">
                      <Link
                        to={routes.bookingCheckout}
                        className="btn btn-secondary"
                      >
                        
                        Back to Car Details
                      </Link>
                      <button
                        onClick={handleConfirmAndPay}
                        className="btn btn-primary continue-book-btn"
                        type="button"
                      >
                        {paymentType === "cash"
                          ? "Confirm Booking"
                          : "Continue Bookin"}
                      </button>
                    </div>
                  </form>{" "}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
      <div
        className="modal new-modal multi-step fade"
        id="sign_in_modal"
        data-keyboard="false"
        data-backdrop="static"
      >
        <div className="modal-dialog modal-dialog-centered">
          <div className="modal-content">
            <div className="modal-body">
              <div className="login-wrapper">
                <div className="loginbox">
                  <div className="login-auth">
                    <div className="login-auth-wrap">
                      <h1>Sign In</h1>
                      <p className="account-subtitle">
                        We&apos;ll send a confirmation code to your email.
                      </p>
                      <form>
                        <div className="input-block">
                          <label className="form-label">
                            Email <span className="text-danger">*</span>
                          </label>
                          <input
                            type="email"
                            className="form-control"
                            placeholder="Enter email"
                          />
                        </div>
                        <div className="input-block">
                          <label className="form-label">
                            Password <span className="text-danger">*</span>
                          </label>
                          <div className="pass-group">
                            <input
                              type="password"
                              className="form-control pass-input"
                              placeholder="............."
                            />
                            <span className="fas fa-eye-slash toggle-password" />
                          </div>
                        </div>
                        <div className="input-block text-end">
                          <Link
                            className="forgot-link"
                            to={routes.forgotPassword}
                          >
                            Forgot Password ?
                          </Link>
                        </div>
                        <div className="input-block m-0">
                          <label className="custom_check d-inline-flex">
                            <span>Remember me</span>
                            <input type="checkbox" name="remeber" />
                            <span className="checkmark" />
                          </label>
                        </div>
                        <Link
                          to={routes.homeOne}
                          className="btn btn-outline-light w-100 btn-size mt-1"
                        >
                          Sign In
                        </Link>
                        <div className="login-or">
                          <span className="or-line" />
                          <span className="span-or-log">
                            Or, log in with your email
                          </span>
                        </div>
                        {/* Social Login */}
                        <div className="social-login">
                          <Link
                            to="#"
                            className="d-flex align-items-center justify-content-center input-block btn google-login w-100"
                          >
                            <span>
                              <ImageWithBasePath
                                src="assets/img/icons/google.svg"
                                className="img-fluid"
                                alt="Google"
                              />
                            </span>
                            Log in with Google
                          </Link>
                        </div>
                        <div className="social-login">
                          <Link
                            to="#"
                            className="d-flex align-items-center justify-content-center input-block btn google-login w-100"
                          >
                            <span>
                              <ImageWithBasePath
                                src="assets/img/icons/facebook.svg"
                                className="img-fluid"
                                alt="Facebook"
                              />
                            </span>
                            Log in with Facebook
                          </Link>
                        </div>
                        {/* /Social Login */}
                        <div className="text-center dont-have">
                          Don&apos;t have an account ?{" "}
                          <Link to={routes.register}>Sign Up</Link>
                        </div>
                      </form>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default BookingDetail;
