import React, { useContext } from "react";
import ImageWithBasePath from "../../core/data/img/ImageWithBasePath";
import { Link, useNavigate } from "react-router-dom";
import { all_routes } from "../router/all_routes";
import { ReservationContext } from "./ReservationContext";
import BASE_URL from "../../config";
import axios from "axios";
import { useAuth } from "../../core/context/AuthContext";
import { toast } from "react-toastify";
import { ToastContainer } from "react-toastify";

const BookingPayment = () => {
  const routes = all_routes;
  const navigate = useNavigate();
  const { reservationData } = useContext(ReservationContext);
  const { client } = useAuth();
  console.log("client id ", client?.clientId);

  if (!reservationData.car) {
    return <div>Loading...</div>;
  }

  const handlePayment = async () => {
    try {
      const formData = new FormData();

      // Append individual fields to formData
      formData.append("car", reservationData.car._id); 
      if (client && client.clientId) {
        formData.append("client", client.clientId);
      } else {
        formData.append("client", "");
      }
      formData.append("rentalType", reservationData.rentalType);
      formData.append(
        "sameReturnLocation",
        reservationData.sameReturnLocation.toString()
      );
      formData.append("startDate", reservationData.startDate.toISOString());
      formData.append("returnDate", reservationData.returnDate.toISOString());
      formData.append("totalPrice", reservationData.totalPrice.toString());
      formData.append("deliveryLocation", reservationData.deliveryLocation);
      if (reservationData.rentalType === "delivery" && reservationData.deliveryFee > 0) {
        formData.append("deliveryFee", String(reservationData.deliveryFee));
      }
      formData.append("returnLocation", reservationData.returnLocation);
      formData.append("pickupTime", reservationData.pickupTime);
      formData.append("returnTime", reservationData.returnTime);
      formData.append("firstName", reservationData.firstName);
      formData.append("lastName", reservationData.lastName);
      formData.append("country", reservationData.country.name);
      formData.append("city", reservationData.city);
      formData.append("email", reservationData.email);
      formData.append("phoneNumber", reservationData.phoneNumber);
      formData.append(
        "termsAccepted",
        reservationData.termsAccepted.toString()
      );
      console.log("data form sent ", formData);

      const response = await axios.post(
        `${BASE_URL}/api/reservations`,
        formData,
        {
          headers: {
            "Content-Type": "multipart/form-data",
          },
        }
      );

      if (response.data.success) {
        navigate(routes.bookingSuccess);
        toast.success("Reservation Sent succefully ", response.data.message);
      } else {
        toast.error("Error creating reservation:", response.data.message);
      }
    } catch (error) {
      toast.error("Error creating reservation:", error);
    }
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
                    <li className="active activated">
                      <span>
                        <ImageWithBasePath
                          src="assets/img/icons/booking-head-icon-03.svg"
                          alt="Booking Icon"
                        />
                      </span>
                      <h6>Detail</h6>
                    </li>
                    <li className="active">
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
              {/*Car Details */}
              <div className="col-lg-4 theiaStickySidebar">
                <div className="booking-sidebar">
                  {/* Car Details Card */}
                  <div className="booking-sidebar-card">
                    <div className="booking-sidebar-head">
                      <h5>Car Details</h5>
                    </div>
                    <div className="booking-sidebar-body">
                      <div className="booking-car-detail">
                        <span className="car-img">
                          {typeof reservationData.car.subBrand === 'object' && reservationData.car.subBrand?.images && reservationData.car.subBrand.images.length > 0 ? (
                            <Link
                              to={`${routes.listingDetails}/${reservationData.car._id}`}
                            >
                              <img
                                src={`${BASE_URL}/api${reservationData.car.subBrand.images[0]}`}
                                className="img-fluid"
                                alt={reservationData.car.name}
                              />
                            </Link>
                          ) : reservationData.car.images &&
                          reservationData.car.images.length > 0 ? (
                            <Link
                              to={`${routes.listingDetails}/${reservationData.car._id}`}
                            >
                              <img
                                src={`${BASE_URL}/api${reservationData.car.images[0]}`}
                                className="img-fluid"
                                alt={reservationData.car.name}
                              />
                            </Link>
                          ) : (
                            <div>No Image Available</div>
                          )}
                        </span>
                        <div className="care-more-info">
                          <h5>{typeof reservationData.car.brand === 'object' ? reservationData.car.brand?.name : reservationData.car.brand} {typeof reservationData.car.subBrand === 'object' ? reservationData.car.subBrand?.name : reservationData.car.subBrand} {reservationData.car.registrationYear}</h5>
                          <p>{reservationData.car.location}</p>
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

                  {/* Location & Time Card */}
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

                  {/* Total Price Card */}
                  <div className="total-rate-card">
                    <div className="vehicle-total-price">
                      <h5>Estimated Total</h5>
                      <span>{reservationData.totalPrice} MAD</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Payment Form */}
              <div className="col-lg-8">
                <div className="booking-information-main">
                  <form>
                    <div className="booking-information-card payment-info-card">
                      <div className="booking-info-head">
                        <div className="d-flex align-items-center">
                          <span>
                            <i className="bx bx-money" />
                          </span>
                          <h5>Payment</h5>
                        </div>
                      </div>
                      <div className="booking-info-body">
                        <div className="payment-method-types">

                          {/* UPDATED PAYMENT METHOD SELECTION */}
                          <div className="payment-method-selection">
                            <div className="payment-option " style={{ margin: "0px 70px" }}>
                              <label className="payment_custom_check d-flex align-items-center justify-content-between p-3">
                                <div className="payment-method-info d-flex align-items-center">
                                  <i
                                    className="bx bx-credit-card payment-icon me-3"
                                    style={{ fontSize: "20px"}}
                                  ></i>
                                  <div>
                                    <p className="mb-1 fw-medium">
                                      Credit or debit card
                                    </p>
                                    <div className="payment-logos d-flex align-items-center gap-1">
                                      <ImageWithBasePath
                                      src="assets/img/icons/wallet-01.svg"
                                      alt="Img"
                                      className="card-logo"
                                    />
                                      <ImageWithBasePath
                                      src="assets/img/icons/wallet-02.svg"
                                      alt="Img"
                                      className="card-logo"
                                    />
                                    </div>
                                  </div>
                                </div>
                                <input
                                  type="radio"
                                  name="payment_method"
                                  defaultChecked
                                  className="custom-radio"
                                />
                              </label>
                            </div>
                          </div>

                          {/* PAYMENT FORM */}
                          <div className="payment-form">
                            <div className="row g-2">
                              <div className="col-12">
                                <div className="input-block-payment">
                                  <input
                                    type="text"
                                    className="form-control form-control-sm"
                                    placeholder="Card number"
                                    style={{
                                      padding: "8px 12px",
                                      fontSize: "14px",
                                      border: "1px solid #ddd",
                                      borderRadius: "4px",
                                    }}
                                  />
                                </div>
                              </div>

                              <div className="col-6">
                                <div className="input-block-payment">
                                  <input
                                    type="text"
                                    className="form-control form-control-sm"
                                    placeholder="Expiration"
                                    style={{
                                      padding: "8px 12px",
                                      fontSize: "14px",
                                      border: "1px solid #ddd",
                                      borderRadius: "4px",
                                    }}
                                  />
                                </div>
                              </div>

                              <div className="col-6">
                                <div className="input-block-payment">
                                  <input
                                    type="text"
                                    className="form-control form-control-sm"
                                    placeholder="CVV"
                                    style={{
                                      padding: "8px 12px",
                                      fontSize: "14px",
                                      border: "1px solid #ddd",
                                      borderRadius: "4px",
                                    }}
                                  />
                                </div>
                              </div>

                              <div className="col-12">
                                <div className="input-block-payment mt-2">
                                  <input
                                    type="text"
                                    className="form-control form-control-sm"
                                    placeholder="ZIP code"
                                    style={{
                                      padding: "8px 12px",
                                      fontSize: "14px",
                                      border: "1px solid #ddd",
                                      borderRadius: "4px",
                                    }}
                                  />
                                </div>
                              </div>

                              <div className="col-12">
                                <div className="input-block-payment mt-2">
                                  <select
                                    className="form-control form-control-sm"
                                    style={{
                                      padding: "8px 12px",
                                      fontSize: "14px",
                                      border: "1px solid #ddd",
                                      borderRadius: "4px",
                                      backgroundColor: "white",
                                    }}
                                  >
                                    <option>Morocco</option>
                                    <option>France</option>
                                    <option>Spain</option>
                                  </select>
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>

                         <div className="payment-method-types payments-cards-types">
                          <div className="row">
                            <div className="col-lg-7">
                              {/* <ul>
                                <li>
                                  <label className="payment_custom_check">
                                    <input
                                      type="radio"
                                      name="payment_card"
                                      id="debit_card"
                                      defaultChecked
                                    />
                                    <span className="payment_checkmark">
                                      <span className="checked-title">
                                        <ImageWithBasePath
                                          src="assets/img/icons/payment-card-01.svg"
                                          alt="Img"
                                        />
                                      </span>
                                      <small>
                                        Debit card{" "}
                                        <span>523************14</span>
                                      </small>
                                    </span>
                                  </label>
                                </li>
                                <li>
                                  <label className="payment_custom_check">
                                    <input
                                      type="radio"
                                      name="payment_card"
                                      id="credit_card"
                                    />
                                    <span className="payment_checkmark">
                                      <span className="checked-title">
                                        <ImageWithBasePath
                                          src="assets/img/icons/payment-card-02.svg"
                                          alt="Img"
                                        />
                                      </span>
                                      <small>
                                        Credit card{" "}
                                        <span>654************12</span>
                                      </small>
                                    </span>
                                  </label>
                                </li>
                              </ul> */}
                            </div>
                          </div>
                        </div>
                    </div>

                    {/* Navigation Buttons */}
                    <div className="booking-info-btns d-flex justify-content-end">
                      <Link
                        to={routes.bookingDetail}
                        className="btn btn-secondary"
                      >
                        <i className="bx bx-left-arrow-alt me-4"></i>
                          Back
                      </Link>
                      <button
                        onClick={handlePayment}
                        className="btn btn-primary continue-book-btn"
                        type="button"
                      >
                        Confirm Booking
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default BookingPayment;
