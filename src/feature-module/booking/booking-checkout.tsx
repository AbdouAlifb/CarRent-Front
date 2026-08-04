import React, { useRef, useState, useEffect, useContext } from "react";

// import ImageWithBasePath from "../../core/data/img/ImageWithBasePath";
import { Calendar } from "primereact/calendar";
import Select from "react-select";
import { timeOptions } from "../../core/data/dest_time/dest_time";
import { Link, useNavigate } from "react-router-dom";
import { all_routes } from "../router/all_routes";
import BASE_URL from "../../config";
import axios from "axios";
import { useParams, useLocation } from "react-router-dom";
import { ReservationContext } from "./ReservationContext";
import { useCurrency } from "../../core/context/CurrencyContext";
import { computeRentalDays } from "../../core/utils/rentalDays";
import { toast, ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import { PrimeReactProvider } from "primereact/api";

const BookingCheckout = () => {
  const routes = all_routes;
  const navigate = useNavigate();
  const { carId } = useParams();
  const context = useContext(ReservationContext);
  // Prices are stored in MAD; fmtPrice renders them in the selected currency
  // using the backend effective rate (margin already baked in).
  const { fmtPrice } = useCurrency();
  const location = useLocation();
  const searchParams = new URLSearchParams(location.search);
  const vehicleType = (searchParams.get('type') as 'car' | 'bike') || 'car';

 const {
   startDate,
   returnDate,
   pickupTime: preloadPickupTime,
   returnTime: preloadReturnTime,
 } = location.state || {};
  const [showDateRangePicker, setShowDateRangePicker] = useState(false);
  const [dateSelectionStep, setDateSelectionStep] = useState("pickup");
  const [tempSelectedDates, setTempSelectedDates] = useState([null, null]);
  const dateRangeRef = useRef(null);
  console.log("date stored comming ", startDate, returnDate);
  console.log("Vehicle Type:", vehicleType);

  if (!context) {
    throw new Error(
      "ReservationContext must be used within a ReservationProvider"
    );
  }

  const { reservationData, setReservationData, resetReservationData } = context;

  // Reset and fetch new vehicle data when carId or vehicleType changes
  useEffect(() => {
    const currentVehicle = vehicleType === 'bike' ? reservationData.bike : reservationData.car;

    if (carId && (!currentVehicle || currentVehicle._id !== carId)) {
      if (currentVehicle && currentVehicle._id !== carId) {
        resetReservationData();
      }

      const fetchVehicleDetails = async () => {
        try {
          const endpoint = vehicleType === 'bike'
            ? `/api/client/bikes/${carId}`
            : `/api/client/cars/${carId}`;

          const response = await axios.get(`${BASE_URL}${endpoint}`);

          setReservationData((prevData) => ({
            ...prevData,
            ...(vehicleType === 'bike'
              ? { bike: response.data, vehicleType: 'bike' }
              : { car: response.data, vehicleType: 'car' }
            ),
          }));

          if (response.data.agencyId) {
            fetchAgencyDetails(response.data.agencyId);
          }
        } catch (error) {
          console.error(`Failed to fetch ${vehicleType} details:`, error);
          toast.error(`Failed to load ${vehicleType} details`);
        }
      };

      fetchVehicleDetails();
    }
  }, [carId, vehicleType, reservationData.car, reservationData.bike, setReservationData, resetReservationData]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (
        dateRangeRef.current &&
        !dateRangeRef.current.contains(event.target)
      ) {
        setShowDateRangePicker(false);
        setDateSelectionStep("pickup");
        setTempSelectedDates([null, null]);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

useEffect(() => {
  if (startDate && returnDate) {
    setReservationData((prev) => ({
      ...prev,
      startDate: new Date(startDate),
      returnDate: new Date(returnDate),
      pickupTime:  preloadPickupTime  || prev.pickupTime,
      returnTime:  preloadReturnTime  || prev.returnTime,
    }));
  }
}, [
  startDate,
  returnDate,
  preloadPickupTime,
  preloadReturnTime,
  setReservationData,
]);

  useEffect(() => {
    if (reservationData.car?.agencyId && !reservationData.agency) {
      fetchAgencyDetails(reservationData.car.agencyId);
    }
  }, [reservationData.car, reservationData.agency, setReservationData]);

  //useEffect to calculate total price
  useEffect(() => {
    if (
      reservationData.startDate &&
      reservationData.returnDate &&
      reservationData.car
    ) {
      const daysDifference = computeRentalDays(
        reservationData.startDate,
        reservationData.returnDate,
        reservationData.pickupTime,
        reservationData.returnTime
      );

      if (daysDifference > 0) {
        const totalPrice = daysDifference * reservationData.car.pricePerDay;
        setReservationData((prevData) => ({
          ...prevData,
          totalPrice: totalPrice,
          numberOfDays: daysDifference,
        }));
      } else {
        setReservationData((prevData) => ({
          ...prevData,
          totalPrice: 0,
          numberOfDays: 0,
        }));
      }
    }
  }, [
    reservationData.startDate,
    reservationData.returnDate,
    reservationData.car,
    setReservationData,
  ]);

  const fetchAgencyDetails = async (agencyId) => {
    try {
      const response = await axios.get(`${BASE_URL}/api/agencies/${agencyId}`);

      setReservationData((prevData) => ({
        ...prevData,
        agency: response.data,
      }));
    } catch (error) {
      console.error("Failed to fetch agency details:", error);
    }
  };

  if (!reservationData.car) {
    return <div>Loading...</div>;
  }

  const handleDateFieldClick = () => {
    setShowDateRangePicker(true);
    setDateSelectionStep("pickup");
    setTempSelectedDates([
      reservationData.startDate,
      reservationData.returnDate,
    ]);
  };

  const handleDateSelection = (selectedDate) => {
    if (dateSelectionStep === "pickup") {
      setTempSelectedDates([selectedDate, null]);
      setDateSelectionStep("return");
    } else {
      const pickupDate = tempSelectedDates[0];
      if (pickupDate && selectedDate < pickupDate) {
        setReservationData((prevData) => ({
          ...prevData,
          startDate: selectedDate,
          returnDate: pickupDate,
        }));
      } else {
        setReservationData((prevData) => ({
          ...prevData,
          startDate: pickupDate,
          returnDate: selectedDate,
        }));
        setTempSelectedDates([pickupDate, selectedDate]);
      }
    }
  };

  const formatDisplayDate = (date) => {
    if (!date) return "Add date";
    return date.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
    });
  };

  const closeDateRangePicker = () => {
    setShowDateRangePicker(false);
    setDateSelectionStep("pickup");
    setTempSelectedDates([null, null]);
  };

  const dateTemplate = (date) => {
    const currentDate = new Date(date.year, date.month, date.day);
    const isPickupDate =
      tempSelectedDates[0] &&
      currentDate.toDateString() === tempSelectedDates[0].toDateString();
    const isReturnDate =
      tempSelectedDates[1] &&
      currentDate.toDateString() === tempSelectedDates[1].toDateString();
    const isInRange =
      tempSelectedDates[0] &&
      tempSelectedDates[1] &&
      currentDate > tempSelectedDates[0] &&
      currentDate < tempSelectedDates[1];

    let className = "custom-date";
    if (isPickupDate) className += " pickup-date";
    if (isReturnDate) className += " return-date";
    if (isInRange) className += " in-range";

    return (
      <span
        className={className}
        onClick={() => handleDateSelection(currentDate)}
      >
        {date.day}
      </span>
    );
  };

  const handleButtonClick = () => {
    const { startDate, returnDate, pickupTime, returnTime } = reservationData;

    // Check for missing dates
    if (!startDate) {
      toast.error("Please select a Start Date", {
        position: "top-right",
        autoClose: 3000,
        hideProgressBar: true,
        closeOnClick: true,
        pauseOnHover: true,
        draggable: true,
      });
      return;
    }

    if (!returnDate) {
      toast.error("Please select a Return Date", {
        position: "top-right",
        autoClose: 3000,
        hideProgressBar: true,
        closeOnClick: true,
        pauseOnHover: true,
        draggable: true,
      });
      return;
    }

    // Check for missing times
    if (!pickupTime) {
      toast.error("Please select a Pickup Time", {
        position: "top-right",
        autoClose: 3000,
        hideProgressBar: true,
        closeOnClick: true,
        pauseOnHover: true,
        draggable: true,
      });
      return;
    }

    if (!returnTime) {
      toast.error("Please select a Return Time", {
        position: "top-right",
        autoClose: 3000,
        hideProgressBar: true,
        closeOnClick: true,
        pauseOnHover: true,
        draggable: true,
      });
      return;
    }

    // Proceed to navigate path if validation passes
    navigatePath();
  };

  // Handler functions
  // const handleRentalTypeChange = (value) => {
  //   setReservationData((prevData) => ({
  //     ...prevData,
  //     rentalType: value,
  //   }));
  // };

  // const handleDepositChange = (value) => {
  //   setReservationData((prevData) => ({
  //     ...prevData,
  //     depositReduction: parseInt(value),
  //   }));
  // };

  const handleDeliveryLocationChange = (value) => {
    setReservationData((prevData) => ({
      ...prevData,
      deliveryLocation: value,
    }));
  };

  const handleReturnLocationChange = (value) => {
    setReservationData((prevData) => ({
      ...prevData,
      returnLocation: value,
    }));
  };

  // const handleStartDateChange = (value) => {
  //   setReservationData((prevData) => ({
  //     ...prevData,
  //     startDate: value,
  //   }));
  // };

  // const handleReturnDateChange = (value) => {
  //   setReservationData((prevData) => ({
  //     ...prevData,
  //     returnDate: value,
  //   }));
  // };

  const handlePickupTimeChange = (selected) => {
    setReservationData((prevData) => ({
      ...prevData,
      pickupTime: selected ? selected.value : null,
      startTime: selected ? selected.value : null,
    }));
  };

  const handleReturnTimeChange = (selected) => {
    setReservationData((prevData) => ({
      ...prevData,
      returnTime: selected ? selected.value : null,
    }));
  };

  const navigatePath = () => {
    navigate(routes.bookingDetail);
  };

  console.log("reservation data stored ", reservationData);

  // const minDeposit = 1000;
  // const maxDeposit = reservationData.car.deposit;
  const currentDailyPrice = reservationData.car.pricePerDay;

  // const getPickupLocation = () => {
  //   if (reservationData.rentalType === "pickup" && reservationData.agency) {
  //     return `${reservationData.agency.address}`;
  //   }
  //   return reservationData.car.city || "";
  // };

  // Helper function to get the number of days
  const getNumberOfDays = () => {
    if (reservationData.startDate && reservationData.returnDate) {
      return computeRentalDays(
        reservationData.startDate,
        reservationData.returnDate,
        reservationData.pickupTime,
        reservationData.returnTime
      );
    }
    return 1;
  };

  
  return (
    <ReservationContext.Provider
      value={{ reservationData, setReservationData, resetReservationData }}
    >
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
                      <li className="active">
                        <span>
                          <ImageWithBasePath
                            src="assets/img/icons/booking-head-icon-01.svg"
                            alt="Booking Icon"
                          />
                        </span>
                        <h6>Location &amp; Time</h6>
                      </li>
                      <li>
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
                  <div className="stickybar">
                    <div className="booking-sidebar">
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
                              <li>
                                <div className="rental-charge">
                                  <h6>
                                    Rental Charges Rate{" "}
                                    <span>
                                      {" "}
                                      ({getNumberOfDays()} day
                                      {getNumberOfDays() > 1 ? "s" : ""} )
                                    </span>
                                  </h6>
                                  {/* <span className="text-danger">
                                    (This does not include fuel)
                                  </span> */}
                                </div>
                                <h5>{fmtPrice(Number(currentDailyPrice) || 0)}</h5>
                              </li>
                              <li className="total-rate">
                                <h6>Subtotal</h6>
                                <h5>
                                  {reservationData.totalPrice > 0
                                    ? fmtPrice(reservationData.totalPrice)
                                    : fmtPrice(Number(currentDailyPrice) || 0)}
                                </h5>
                              </li>
                            </ul>
                          </div>
                        </div>
                      </div>

                      {/* <div className="booking-sidebar-card">
                        <div className="booking-sidebar-head d-flex justify-content-between align-items-center">
                          <h5>Coupon</h5>
                          <Link to="#" className="coupon-view">
                            View Coupons
                          </Link>
                        </div>
                        <div className="booking-sidebar-body">
                          <form>
                            <div className="d-flex align-items-center">
                              <div className="form-custom flex-fill">
                                <input
                                  type="text"
                                  className="form-control mb-0"
                                  placeholder="Coupon code"
                                />
                              </div>
                              <button
                                type="submit"
                                className="btn btn-secondary apply-coupon-btn d-flex align-items-center ms-2"
                              >
                                Apply
                                <i className="feather icon-arrow-right ms-2" />
                              </button>
                            </div>
                          </form>
                        </div>
                      </div> */}

                      <div className="total-rate-card">
                        <div className="vehicle-total-price">
                          <h5>Total</h5>
                          <span>
                            {reservationData.totalPrice > 0
                              ? fmtPrice(reservationData.totalPrice)
                              : reservationData.startDate &&
                                  reservationData.returnDate
                                ? "Calculating..."
                                : "Please select valid dates"}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
                <div className="col-lg-8">
                  <div className="booking-information-main">
                    <form>
                      {/* Deposit Reduction Selection */}
                      {/* <div className="booking-information-card">
                        <div className="booking-info-head">
                          <span>
                            <i className="bx bxs-car-garage" />
                          </span>
                          <div>
                            <h5>Deposit Reduction</h5>
                            <div className="deposit-description">
                              Reduce your deposit amount and adjust your daily
                              rate
                            </div>
                          </div>
                        </div>
                        <div className="booking-info-body">
                          <div className="deposit-reduction-container">
                            <div className="deposit-slider-container">
                              <div className="deposit-labels">
                                <span className="min-label">Min Deposit</span>
                                <span className="max-label">Max Deposit</span>
                              </div>

                              <div className="slider-wrapper">
                                <input
                                  type="range"
                                  min={minDeposit}
                                  max={maxDeposit}
                                  value={
                                    reservationData.depositReduction ||
                                    minDeposit
                                  }
                                  onChange={(e) =>
                                    handleDepositChange(e.target.value)
                                  }
                                  className="deposit-slider"
                                  style={{
                                    "--progress": `${(((reservationData.depositReduction || minDeposit) - minDeposit) / (maxDeposit - minDeposit)) * 100}%`,
                                  }}
                                />
                              </div>

                              <div className="deposit-values">
                                <span className="min-value">{minDeposit}</span>
                                <span className="max-value">
                                  {maxDeposit.toLocaleString()}
                                </span>
                              </div>
                            </div>

                            <div className="daily-price-display">
                              <div className="price-box">
                                {currentDailyPrice} MAD/Day
                              </div>
                            </div>
                          </div>
                        </div>
                      </div> */}

                      {/* Rental Type Selection */}
                      {/* <div className="booking-information-card">
                        <div className="booking-info-head">
                          <span>
                            <i className="bx bxs-car-garage" />
                          </span>
                          <h5>Rental Type</h5>
                        </div>
                        <div className="booking-info-body">
                          <ul className="booking-radio-btns">
                            <li>
                              <label className="booking_custom_check">
                                <input
                                  type="radio"
                                  name="rent_type"
                                  id="location_pickup"
                                  value="pickup"
                                  checked={
                                    reservationData.rentalType === "pickup"
                                  }
                                  onChange={(e) =>
                                    handleRentalTypeChange(e.target.value)
                                  }
                                />
                                <span className="booking_checkmark">
                                  <span className="checked-title">
                                    Self Pickup
                                  </span>
                                </span>
                              </label>
                            </li>
                          </ul>
                        </div>
                      </div> */}

                      {/* Delivery Location Section */}
                      {reservationData.rentalType === "delivery" && (
                        <div className="booking-information-card delivery-location">
                          <div className="booking-info-head">
                            <span>
                              <i className="bx bxs-car-garage" />
                            </span>
                            <h5>Location</h5>
                          </div>
                          <div className="booking-info-body">
                            <div className="form-custom">
                              <label className="form-label">
                                Delivery Location
                              </label>
                              <div className="d-flex align-items-center">
                                <input
                                  type="text"
                                  className="form-control mb-0"
                                  placeholder="Add Delivery Location"
                                  value={reservationData.deliveryLocation || ""}
                                  onChange={(e) =>
                                    handleDeliveryLocationChange(e.target.value)
                                  }
                                />
                                <Link
                                  to="#"
                                  className="btn btn-secondary location-btn d-flex align-items-center"
                                >
                                  <i className="bx bx-current-location me-2" />
                                  Current Location
                                </Link>
                              </div>
                            </div>

                            {/*<div className="input-block m-0">
                              <label className="custom_check d-inline-flex location-check">
                                <span>Return to same location</span>
                                <input
                                  type="checkbox"
                                  name="return_same_location"
                                  checked={
                                    reservationData.sameReturnLocation || false
                                  }
                                  onChange={(e) =>
                                    handleSameReturnLocationChange(
                                      e.target.checked
                                    )
                                  }
                                />
                                <span className="checkmark" />
                              </label>
                            </div> */}

                            {!reservationData.sameReturnLocation && (
                              <div className="form-custom">
                                <label className="form-label">
                                  Return Location
                                </label>
                                <div className="d-flex align-items-center">
                                  <input
                                    type="text"
                                    className="form-control mb-0"
                                    placeholder="Add Return Location"
                                    value={reservationData.returnLocation || ""}
                                    onChange={(e) =>
                                      handleReturnLocationChange(e.target.value)
                                    }
                                  />
                                  <Link
                                    to="#"
                                    className="btn btn-secondary location-btn d-flex align-items-center"
                                  >
                                    <i className="bx bx-current-location me-2" />
                                    Current Location
                                  </Link>
                                </div>
                              </div>
                            )}
                          </div>
                        </div>
                      )}

                      {/* Pickup Location Section */}
                      {/* {reservationData.rentalType === "pickup" && (
                        <div className="booking-information-card pickup-location">
                          <div className="booking-info-head">
                            <span>
                              <i className="bx bxs-car-garage" />
                            </span>
                            <h5>Location</h5>
                          </div>
                          <div className="booking-info-body">
                            <div className="form-custom">
                              <label className="form-label">
                                Pickup Location
                              </label>
                              <div className="d-flex align-items-center">
                                <input
                                  type="text"
                                  className="form-control mb-0"
                                  value={getPickupLocation()}
                                  readOnly
                                  placeholder={
                                    !reservationData.agency
                                      ? "Loading agency location..."
                                      : ""
                                  }
                                />
                              </div>
                            </div> */}

                      {/* <div className="input-block m-0">
                              <label className="custom_check d-inline-flex location-check">
                                <span>Return to same location</span>
                                <input
                                  type="checkbox"
                                  name="return_same_location"
                                  checked={
                                    reservationData.sameReturnLocation || false
                                  }
                                  onChange={(e) =>
                                    handleSameReturnLocationChange(
                                      e.target.checked
                                    )
                                  }
                                />
                                <span className="checkmark" />
                              </label>
                            </div> */}
                      {/* 
                            {!reservationData.sameReturnLocation && (
                              <div className="form-custom">
                                <label className="form-label">
                                  Return Location
                                </label>
                                <div className="d-flex align-items-center">
                                  <input
                                    type="text"
                                    className="form-control mb-0"
                                    placeholder="Add Return Location"
                                    value={reservationData.returnLocation || ""}
                                    onChange={(e) =>
                                      handleReturnLocationChange(e.target.value)
                                    }
                                  />
                                  <Link
                                    to="#"
                                    className="btn btn-secondary location-btn d-flex align-items-center"
                                  >
                                    <i className="bx bx-current-location me-2" />
                                    Current Location
                                  </Link>
                                </div>
                              </div>
                            )}
                          </div>
                        </div>
                      )} */}

                      <div className="booking-information-card booking-type-card">
                        <div className="booking-info-head">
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
                            <i className="bx bxs-location-plus" />
                          </span>
                          <h5>Booking Date &amp; Time</h5>
                        </div>
                        <div className="booking-info-body">
                          <div className="booking-timings">
                            {/* Date Section */}
                            <div className="row">
                              {/* Combined Date Range Field */}
                              <div className="col-md-12">
                                <div
                                  className="input-block date-range-widget"
                                  ref={dateRangeRef}
                                >
                                  <label className="form-label">
                                    {dateSelectionStep === "pickup" &&
                                    showDateRangePicker
                                      ? "Pickup Date"
                                      : dateSelectionStep === "return" &&
                                          showDateRangePicker
                                        ? "Return Date"
                                        : "Date"}
                                  </label>
                                  <div className="group-img">
                                    <input
                                      type="text"
                                      className="form-control date-range-input"
                                      value={`${formatDisplayDate(reservationData.startDate)} - ${formatDisplayDate(reservationData.returnDate)}`}
                                      onClick={handleDateFieldClick}
                                      placeholder="Pickup Date - Return Date"
                                      readOnly
                                    />
                                    <span className="input-cal-icon">
                                      <i className="bx bx-calendar" />
                                    </span>

                                    {showDateRangePicker && (
                                      <div className="date-range-picker-container">
                                        <div className="date-range-header">
                                          <div className="date-selection-steps">
                                            <div
                                              className={`step ${dateSelectionStep === "pickup" ? "active" : "completed"}`}
                                            >
                                              <span className="step-number">
                                                1
                                              </span>
                                              <span className="step-label">
                                                Pickup Date
                                              </span>
                                            </div>
                                            <div
                                              className={`step ${dateSelectionStep === "return" ? "active" : ""}`}
                                            >
                                              <span className="step-number">
                                                2
                                              </span>
                                              <span className="step-label">
                                                Return Date
                                              </span>
                                            </div>
                                          </div>
                                        </div>
                                        <PrimeReactProvider>
                                          <Calendar
                                            value={
                                              dateSelectionStep === "pickup"
                                                ? tempSelectedDates[0]
                                                : tempSelectedDates[1]
                                            }
                                            onChange={(e) => {
                                              if (e.value) {
                                                handleDateSelection(e.value);
                                              }
                                            }}
                                            inline
                                            minDate={
                                              dateSelectionStep === "pickup"
                                                ? new Date()
                                                : tempSelectedDates[0] ||
                                                  new Date()
                                            }
                                            className="range-calendar"
                                            dateTemplate={dateTemplate}
                                          />
                                        </PrimeReactProvider>
                                      </div>
                                    )}
                                  </div>
                                </div>
                              </div>

                              {/* Time Section */}
                              <div className="col-md-6">
                                <div className="input-block date-widget">
                                  <label className="form-label">
                                    Pickup Time
                                  </label>
                                  <div className="group-img">
                                    <Select
                                      options={timeOptions}
                                      value={timeOptions.find(
                                        (option) =>
                                          option.value ===
                                          reservationData.pickupTime
                                      )}
                                      onChange={handlePickupTimeChange}
                                      onMenuOpen={closeDateRangePicker}
                                      placeholder="Select time"
                                      components={{
                                        DropdownIndicator: () => null,
                                      }}
                                      styles={{
                                        control: (provided) => ({
                                          ...provided,
                                          minHeight: "22px",
                                          border: "none",
                                          background: "#ffffff",
                                          boxShadow: "none",
                                          cursor: "pointer",
                                          fontSize: "13px",
                                        }),
                                        valueContainer: (provided) => ({
                                          ...provided,
                                          paddingLeft: "0px",
                                          paddingRight: "0px",
                                        }),
                                        singleValue: (provided) => ({
                                          ...provided,
                                          marginLeft: "0px",
                                          paddingLeft: "0px",
                                          color: "#333",
                                        }),
                                        input: (provided) => ({
                                          ...provided,
                                          margin: "0px",
                                          padding: "0px",
                                        }),
                                        indicatorsContainer: (provided) => ({
                                          ...provided,
                                          padding: "0px",
                                        }),
                                        indicatorSeparator: () => ({
                                          display: "none",
                                        }),
                                        menu: (provided) => ({
                                          ...provided,
                                          maxHeight: "400px",
                                          width: "200px",
                                          marginTop: "10px",
                                          borderRadius: "24px",
                                          overflow: "auto",
                                          zIndex: "10",
                                        }),
                                        option: (provided, state) => ({
                                          ...provided,
                                          fontSize: "14px",
                                          backgroundColor: state.isFocused
                                            ? "#333"
                                            : "#fffff",
                                          color: state.isFocused
                                            ? "#ffffff"
                                            : "#333",
                                          fontWeight: "normal",
                                          cursor: "pointer",
                                        }),
                                      }}
                                    />
                                    <span className="input-cal-icon">
                                      <i className="bx bx-time" />
                                    </span>
                                  </div>
                                </div>
                              </div>
                              <div className="col-md-6">
                                <div className="input-block date-widget">
                                  <label className="form-label">
                                    Return Time
                                  </label>
                                  <div className="group-img">
                                    <Select
                                      options={timeOptions}
                                      value={timeOptions.find(
                                        (option) =>
                                          option.value ===
                                          reservationData.returnTime
                                      )}
                                      onChange={handleReturnTimeChange}
                                      onMenuOpen={closeDateRangePicker}
                                      placeholder="Select time"
                                      components={{
                                        DropdownIndicator: () => null,
                                      }}
                                      styles={{
                                        control: (provided) => ({
                                          ...provided,
                                          minHeight: "22px",
                                          border: "none",
                                          background: "#ffffff",
                                          boxShadow: "none",
                                          cursor: "pointer",
                                          fontSize: "13px",
                                          paddingLeft: "1px",
                                        }),
                                        valueContainer: (provided) => ({
                                          ...provided,
                                          paddingLeft: "0px",
                                          paddingRight: "0px",
                                        }),
                                        singleValue: (provided) => ({
                                          ...provided,
                                          marginLeft: "0px",
                                          paddingLeft: "0px",
                                          color: "#333",
                                        }),
                                        input: (provided) => ({
                                          ...provided,
                                          margin: "0px",
                                          padding: "0px",
                                        }),
                                        indicatorsContainer: (provided) => ({
                                          ...provided,
                                          padding: "0px",
                                        }),
                                        indicatorSeparator: () => ({
                                          display: "none",
                                        }),
                                        menu: (provided) => ({
                                          ...provided,
                                          maxHeight: "400px",
                                          width: "200px",
                                          marginTop: "10px",
                                          borderRadius: "24px",
                                          overflow: "auto",
                                          zIndex: "10",
                                        }),
                                        option: (provided, state) => ({
                                          ...provided,
                                          fontSize: "14px",
                                          backgroundColor: state.isFocused
                                            ? "#333"
                                            : "#fffff",
                                          color: state.isFocused
                                            ? "#ffffff"
                                            : "#333",
                                          fontWeight: "normal",
                                          cursor: "pointer",
                                        }),
                                      }}
                                    />
                                    <span className="input-cal-icon">
                                      <i className="bx bx-time" />
                                    </span>
                                  </div>
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Navigation Buttons */}
                      <div className="booking-info-btns d-flex justify-content-end">
                        <Link
                          to={`${routes.listingDetails}/${reservationData.car._id}`}
                          className="btn btn-secondary"
                        >
                          Back to Car details
                        </Link>
                        <button
                          onClick={handleButtonClick}
                          className="btn btn-primary continue-book-btn"
                          type="button"
                        >
                          Continue Booking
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
    </ReservationContext.Provider>
  );
};

export default BookingCheckout;
