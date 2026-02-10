import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import ImageWithBasePath from "../../core/data/img/ImageWithBasePath";
import CountUp from "react-countup";
import Slider from "react-slick";
import "slick-carousel/slick/slick.css";
import "slick-carousel/slick/slick-theme.css";
// import Breadcrumbs from "../common/breadcrumbs";
import Aos from "aos";
import { Link } from "react-router-dom";
import BASE_URL from '../../config';
import { all_routes } from "../router/all_routes";
import { toast, ToastContainer } from 'react-toastify';

// import axios from 'axios';
import { useAuth } from '../../core/context/AuthContext';
import axiosInstance from '../../core/services/axiosInstance';
import 'react-toastify/dist/ReactToastify.css';
import { useNavigate } from 'react-router-dom';

const Agency = () => {
  const routes = all_routes;
  
  const testimonials = [
    {
      id: 1,
      name: "Rabien Ustoc",
      image: "/assets/img/profiles/avatar-02.jpg",
      rating: 5.0,
      review:
        " Ut enim ad minim veniam,",
    },
    {
      id: 2,
      name: "Valerie L. Ellis",
      image: "/assets/img/profiles/avatar-03.jpg",
      rating: 5.0,
      review:
        "Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat.",
    },
    {
      id: 3,
      name: "Laverne Marier",
      image: "/assets/img/profiles/avatar-04.jpg",
      rating: 5.0,
      review:
        "Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat.",
    },
    {
      id: 4,
      name: "Sydney Salmons",
      image: "/assets/img/profiles/avatar-06.jpg",
      rating: 5.0,
      review:
        "Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat.",
    },
    {
      id: 5,
      name: "Lucas Moquin",
      image: "/assets/img/profiles/avatar-07.jpg",
      rating: 5.0,
      review:
        "Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat.",
    },
    // Add more testimonials as needed
  ];

  const settings = {
    dots: true,
    infinite: true,
    speed: 500,
    slidesToShow: 2,
    slidesToScroll: 1,
  };
  useEffect(() => {
    Aos.init({ duration: 1200, once: true });
  }, []);
  const { agencyName } = useParams(); // Get the agencyName from the URL parameters
  const [agencyData, setAgencyData] = useState(null);
  const [error, setError] = useState(null);
  const [cars, setCars] = useState([]);

  const [wishlistCars, setWishlistCars] = useState([]);
  const [wishlist, setWishlist] = useState([]);
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate(); // Don't forget to import useNavigate

  // Fetch agency data and cars
  useEffect(() => {
    if (agencyName) {
      // Fetch agency data
      fetch(`${BASE_URL}/api/agencies/name/${encodeURIComponent(agencyName)}`)
        .then((response) => {
          if (!response.ok) {
            throw new Error(`Agency fetch error: ${response.status}`);
          }
          return response.json();
        })
        .then((data) => {
          setAgencyData(data);
          // Fetch cars for the agency
          return fetch(`${BASE_URL}/api/agency/${encodeURIComponent(agencyName)}`);
        })
        .then((response) => {
          if (!response.ok) {
            throw new Error(`Cars fetch error: ${response.status}`);
          }
          return response.json();
        })
        .then((carsData) => {
          setCars(carsData);
        })
        .catch((error) => {
          console.error('Error:', error);
          setError(error.message);
        });
    }
  }, [agencyName]);

  // Fetch wishlist cars
  useEffect(() => {
    if (isAuthenticated) {
      const fetchWishlistCars = async () => {
        try {
          const response = await axiosInstance.get('/api/wishlist');
          setWishlistCars(response.data);
          // Store wishlist car IDs for easy lookup
          setWishlist(response.data.map((car) => car._id));
        } catch (error) {
          console.error('Error fetching wishlist cars:', error);
        }
      };

      fetchWishlistCars();
    } else {
      // Clear wishlist data if not authenticated
      setWishlistCars([]);
      setWishlist([]);
    }
  }, [isAuthenticated]);

  const handleWishlistClick = async (carId) => {
    if (!isAuthenticated) {
      // Redirect to register page
      navigate('/authentication/register');
      return;
    }

    try {
      if (wishlist.includes(carId)) {
        // Remove from wishlist
        await axiosInstance.delete(`/api/wishlist/${carId}`);
        setWishlist((prevWishlist) => prevWishlist.filter((id) => id !== carId));
        toast.error('Removed from the WishList successfully!');
      } else {
        // Add to wishlist
        await axiosInstance.post(`/api/wishlist/${carId}`);
        setWishlist((prevWishlist) => [...prevWishlist, carId]);
        toast.success('Added to the WishList successfully!');
      }
    } catch (error) {
      console.error('Error updating wishlist:', error);
    }
  };

  console.log(wishlistCars);

  if (error) {
    return <div>Error: {error}</div>;
  }

  if (!agencyData) {
    return <div>Loading agency data...</div>;
  }


  return (
    <>
      {/* Breadscrumb Section */}
      {/* <Breadcrumbs title={agencyData?.agencyName} subtitle="Listings" /> */}
      {/* <Breadcrumbs title="Car Listings" subtitle="Listings" /> */}
      <div className="breadcrumb-bar">
        <div className="container">
          <div className="row align-items-center text-center">
            <div className="col-md-12 col-12">
              <h2 className="breadcrumb-title"></h2>
              <nav aria-label="breadcrumb" className="page-breadcrumb">
                <ol className="breadcrumb">
                  <li className="breadcrumb-item">
                    <Link>Home</Link>
                  </li>
                  {/* <li className="breadcrumb-item">
                    <Link to="#">Agence </Link>
                  </li> */}
                  <li className="breadcrumb-item active" aria-current="page">
                  {agencyData?.agencyName}
                  </li>
                </ol>
              </nav>
            </div>
          </div>
        </div>
      </div>
      {/* /Breadscrumb Section */}
      {/* About */}
      <section className="section about-sec">
        <div className="container">
       <ToastContainer  />

          <div className="row align-items-center">
            <div className="col-lg-6" data-aos="fade-down">
              <div className="about-img">
                <div className="about-exp">
                  <span>12+ years of experiences</span>
                </div>
                <div className="abt-img">
                  <ImageWithBasePath
                    src="assets/img/about-us.png"
                    className="img-fluid"
                    alt="About us"
                  />
                </div>
              </div>
            </div>
            <div className="col-lg-6" data-aos="fade-down">
              <div className="about-content">
                <h6>ABOUT OUR Agency{agencyData.agencyName} </h6>
                <h2>Best Solution For Cleaning Services</h2>
                <p>
                {cars.length > 0 ? (
                  <ul>
                    {cars.map((car) => (
                      <li key={car._id}>
                        {typeof car.brand === 'object' ? car.brand?.name : car.brand} {typeof car.subBrand === 'object' ? car.subBrand?.name : car.subBrand} - {car.name}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p>No cars available for this agency.</p>
                )}
                </p>
                <p>
                  Sed ut perspiciatis unde omnis iste natus error sit voluptatem
                  accusantium doloremque laudantium, totam rem aperiam, eaque
                  ipsa quae ab illo inventore veritatis et quasi architecto
                  beatae vitae dicta sunt explicabo.
                </p>
                <div className="row">
                  <div className="col-md-6">
                    <ul>
                      <li>At vero et accusamus iusto dignissimos</li>
                      <li>At vero et accusamus iusto dignissimos</li>
                    </ul>
                  </div>
                  <div className="col-md-6">
                    <ul>
                      <li>Nam libero tempore, cum soluta nobis</li>
                      <li>Nam libero tempore, cum soluta nobis</li>
                    </ul>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
      {/* /About */}
      <div className="container">
          {/* Heading title*/}
          <div className="section-heading" data-aos="fade-down">
            <h2>Our Cars </h2>
            <p>
              Best cars ever 
            </p>
          </div>
        <div className="tab-pane active" id="Carmazda">
                <div className="row">
                  {/*  car card start */}
                  {cars.map((car) => (

                    <>
                      {/* col */}
                      <div
                      key={car._id}
                        className="col-lg-4 col-md-6 col-12"
                        data-aos="fade-down"
                      >
                        <div className="listing-item">
                          <div className="listing-img">
                            {car.images && car.images.length > 0 ? (
                              <Link to={`${routes.listingDetails}/${car._id}`}>
                                <img
                                  src={`${BASE_URL}/api/uploads/${car.images[0]}`} // Fetching the first image dynamically
                                  className="img-fluid"
                                  alt={car.name}
                                />
                              </Link>
                            ) : (
                              <div>No Image Available</div>
                            )}
                          <div className="fav-item justify-content-end">
                              <button
                                className={`fav-icon ${wishlist.includes(car._id) ? 'selected' : ''}`}
                                onClick={() => handleWishlistClick(car._id)}
                              >
                                <i className="feather icon-heart" />
                              </button>
                            </div>
                            <span className="featured-text">
                              {car.name}
                            </span>
                          </div>
                          <div className="listing-content">
                            <div className="listing-features d-flex align-items-end justify-content-between">
                              <div className="list-rating">
                                <Link
                                  to="#"
                                  className="author-img"
                                >
                                  <ImageWithBasePath
                                    src="assets/img/profiles/avatar-03.jpg"
                                    alt="author"
                                  />
                                </Link>
                                <h3 className="listing-title">
                                  <Link to={routes.listingDetails}>
                                  {car.name}

                                  </Link>
                                </h3>
                                {/*  */}
                                <div className="list-rating">
                                  {Array.from({ length: 5 }, (_, index) => {
                                    // const ratingValue = index + 1;
                                    const difference = car.averageRating - index;

                                    let starClass = 'far fa-star'; // Empty star

                                    if (difference >= 1) {
                                      // Full star
                                      starClass = 'fas fa-star filled';
                                    } else if (difference >= 0.5) {
                                      // Half star
                                      starClass = 'fas fa-star-half-alt filled';
                                    }

                                    return <i key={index} className={starClass} />;
                                  })}
                                  <span>
                                    ({car.averageRating}) {car.totalReviews} Reviews
                                  </span>
                                </div>

                              </div>
                              <div className="list-km">
                                <span className="km-count">
                                  <ImageWithBasePath
                                    src="assets/img/icons/map-pin.svg"
                                    alt="author"
                                  />
                                  3.5m
                                </span>
                              </div>
                            </div>
                            <div className="listing-details-group">
                              <ul>
                                <li>
                                  <span>
                                    <ImageWithBasePath
                                      src="assets/img/icons/car-parts-05.svg"
                                      alt="Manual"
                                    />
                                  </span>
                                  <p>{car.transmission}</p>
                                </li>
                                <li>
                                  <span>
                                    <ImageWithBasePath
                                      src="assets/img/icons/car-parts-02.svg"
                                      alt="10 KM"
                                    />
                                  </span>
                                  <p>{car.mileage} KM</p>
                                </li>
                                <li>
                                  <span>
                                    <ImageWithBasePath
                                      src="assets/img/icons/car-parts-03.svg"
                                      alt="Petrol"
                                    />
                                  </span>
                                  <p>{car.fuelType}</p>
                                </li>
                              </ul>
                              <ul>
                                <li>
                                  <span>
                                    <ImageWithBasePath
                                      src="assets/img/icons/car-parts-04.svg"
                                      alt="Power"
                                    />
                                  </span>
                                  <p>Power</p>
                                </li>
                                <li>
                                  <span>
                                    <ImageWithBasePath
                                      src="assets/img/icons/car-parts-05.svg"
                                      alt={car.registrationYear}
                                    />
                                  </span>
                                  <p>{car.registrationYear}</p>
                                </li>
                                <li>
                                  <span>
                                    <ImageWithBasePath
                                      src="assets/img/icons/car-parts-06.svg"
                                      alt="Persons"
                                    />
                                  </span>
                                  <p>{car.seats}Persons</p>
                                </li>
                              </ul>
                            </div>
                            <div className="listing-location-details">
                              <div className="listing-price">
                                <span>
                                  <i className="feather icon-map-pin" />
                                </span>
                                {car.city}

                              </div>
                              <div className="listing-price">
                                <h6>
                                MAD {car.pricePerDay}  <span>/ Day</span>
                                </h6>
                              </div>
                            </div>
                            <div className="mt-3">
                              <div className="listing-button">
                                <button
                                  className="btn btn-order w-100"
                                  
                                  onClick={() => handleRentNow(car.id)}
                                >
                                  <i className="feather icon-calendar me-2" ></i>
                                  Rent Now
                                </button>
                              </div>
                            </div>
                            
                            {/* <div className="listing-button">
                              <Link
                                to={routes.listingDetails}
                                className="btn btn-order"
                              >
                                <span>
                                  <i className="feather icon-calendar me-2" />
                                </span>
                                Rent Now
                              </Link>
                  
                            </div>  */}
                          
                          </div>
                        </div>
                      </div>
                      {/* /col */}
                    </>
                    ))}
    

                    {/* car card ends hhhheh */}
                </div>
              </div>
              </div>
      {/* services */}
      <section className="section services bg-light-primary">
        <div className="service-right">
          <ImageWithBasePath
            src="assets/img/bg/service-right.svg"
            className="img-fluid"
            alt="services right"
          />
        </div>
        <div className="container">
          {/* Heading title*/}
          <div className="section-heading" data-aos="fade-down">
            <h2>How It Works</h2>
            <p>
              Lorem Ipsum has been the industry standard dummy text ever since
              the 1500s,
            </p>
          </div>
          {/* /Heading title */}
          <div className="services-work">
            <div className="row">
              <div className="col-lg-4 col-md-4 col-12" data-aos="fade-down">
                <div className="services-group">
                  <div className="services-icon border-secondary">
                    <ImageWithBasePath
                      className="icon-img bg-secondary"
                      src="assets/img/icons/services-icon-01.svg"
                      alt="Choose Locations"
                    />
                  </div>
                  <div className="services-content">
                    <h3>1. Choose Locations</h3>
                    <p>
                      Lorem Ipsum is simply dummy text of the printing and
                      typesetting industry. Lorem Ipsum has been the industry
                      standard dummy text ever since the 1500s,
                    </p>
                  </div>
                </div>
              </div>
              <div className="col-lg-4 col-md-4 col-12" data-aos="fade-down">
                <div className="services-group">
                  <div className="services-icon border-warning">
                    <ImageWithBasePath
                      className="icon-img bg-warning"
                      src="assets/img/icons/services-icon-01.svg"
                      alt="Choose Locations"
                    />
                  </div>
                  <div className="services-content">
                    <h3>2. Pick-Up Locations</h3>
                    <p>
                      Lorem Ipsum is simply dummy text of the printing and
                      typesetting industry. Lorem Ipsum has been the industry
                      standard dummy text ever since the 1500s,
                    </p>
                  </div>
                </div>
              </div>
              <div className="col-lg-4 col-md-4 col-12" data-aos="fade-down">
                <div className="services-group">
                  <div className="services-icon border-dark">
                    <ImageWithBasePath
                      className="icon-img bg-dark"
                      src="assets/img/icons/services-icon-01.svg"
                      alt="Choose Locations"
                    />
                  </div>
                  <div className="services-content">
                    <h3>3. Book your Car</h3>
                    <p>
                      Lorem Ipsum is simply dummy text of the printing and
                      typesetting industry. Lorem Ipsum has been the industry
                      standard dummy text ever since the 1500s,
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
      {/* /services */}

      <section className="section facts-number">
        <div className="facts-left">
          <ImageWithBasePath
            src="assets/img/bg/facts-left.png"
            className="img-fluid"
            alt="facts left"
          />
        </div>
        <div className="facts-right">
          <ImageWithBasePath
            src="assets/img/bg/facts-right.png"
            className="img-fluid"
            alt="facts right"
          />
        </div>
        <div className="container">
          {/* Heading title*/}
          <div className="section-heading" data-aos="fade-down">
            <h2 className="title text-white">Facts By The Numbers</h2>
            <p className="description text-white">
              Lorem Ipsum has been the industry standard dummy text ever since
              the 1500s,
            </p>
          </div>
          {/* /Heading title */}
          <div className="counter-group">
            <div className="row">
              <div
                className="col-lg-3 col-md-6 col-12 d-flex"
                data-aos="fade-down"
              >
                <div className="count-group flex-fill">
                  <div className="customer-count d-flex align-items-center">
                    <div className="count-img">
                      <ImageWithBasePath
                        src="assets/img/icons/bx-heart.svg"
                        alt=""
                      />
                    </div>
                    <div className="count-content">
                      <h4>
                        <CountUp
                          className="counterUp"
                          end={16000}
                          duration={3}
                          separator=","
                        />
                        K<br />
                      </h4>
                      <p> Happy Customer </p>
                    </div>
                  </div>
                </div>
              </div>
              <div
                className="col-lg-3 col-md-6 col-12 d-flex"
                data-aos="fade-down"
              >
                <div className="count-group flex-fill">
                  <div className="customer-count d-flex align-items-center">
                    <div className="count-img">
                      <ImageWithBasePath
                        src="assets/img/icons/bx-car.svg"
                        alt=""
                      />
                    </div>
                    <div className="count-content">
                      <h4>
                        <CountUp
                          className="counterUp"
                          end={2547}
                          duration={3}
                          separator=","
                        />
                        +<br />
                      </h4>
                      <p>Count of Cars</p>
                    </div>
                  </div>
                </div>
              </div>
              <div
                className="col-lg-3 col-md-6 col-12 d-flex"
                data-aos="fade-down"
              >
                <div className="count-group flex-fill">
                  <div className="customer-count d-flex align-items-center">
                    <div className="count-img">
                      <ImageWithBasePath
                        src="assets/img/icons/bx-headphone.svg"
                        alt=""
                      />
                    </div>
                    <div className="count-content">
                      <h4>
                        <CountUp
                          className="counterUp"
                          end={625}
                          duration={3}
                          separator=","
                        />
                        K+
                        <br />
                      </h4>
                      <p>Car Center Solutions</p>
                    </div>
                  </div>
                </div>
              </div>
              <div
                className="col-lg-3 col-md-6 col-12 d-flex"
                data-aos="fade-down"
              >
                <div className="count-group flex-fill">
                  <div className="customer-count d-flex align-items-center">
                    <div className="count-img">
                      <ImageWithBasePath
                        src="assets/img/icons/bx-history.svg"
                        alt=""
                      />
                    </div>
                    <div className="count-content">
                      <h4>
                        <CountUp
                          className="counterUp"
                          end={200}
                          duration={3}
                          separator=","
                        />
                        K+
                        <br />
                      </h4>
                      <p>Total Kilometer</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Why Choose Us */}
      <section className="section why-choose">
        <div className="choose-left">
          <ImageWithBasePath
            src="assets/img/bg/choose-left.png"
            className="img-fluid"
            alt="Why Choose Us"
          />
        </div>
        <div className="container">
          {/* Heading title*/}
          <div className="section-heading" data-aos="fade-down">
            <h2>Why Choose Us</h2>
            <p>
              Lorem Ipsum has been the industry standard dummy text ever since
              the 1500s,
            </p>
          </div>
          {/* /Heading title */}
          <div className="why-choose-group">
            <div className="row">
              <div
                className="col-lg-4 col-md-6 col-12 d-flex"
                data-aos="fade-down"
              >
                <div className="card flex-fill">
                  <div className="card-body">
                    <div className="choose-img choose-black">
                      <ImageWithBasePath
                        src="assets/img/icons/bx-user-check.svg"
                        alt=""
                      />
                    </div>
                    <div className="choose-content">
                      <h4>Easy &amp; Fast Booking</h4>
                      <p>
                        Completely carinate e business testing process whereas
                        fully researched customer service. Globally extensive
                        content with quality.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
              <div
                className="col-lg-4 col-md-6 col-12 d-flex"
                data-aos="fade-down"
              >
                <div className="card flex-fill">
                  <div className="card-body">
                    <div className="choose-img choose-secondary">
                      <ImageWithBasePath
                        src="assets/img/icons/bx-user-check.svg"
                        alt=""
                      />
                    </div>
                    <div className="choose-content">
                      <h4>Many Pickup Location</h4>
                      <p>
                        Enthusiastically magnetic initiatives with
                        cross-platform sources. Dynamically target testing
                        procedures through effective.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
              <div
                className="col-lg-4 col-md-6 col-12 d-flex"
                data-aos="fade-down"
              >
                <div className="card flex-fill">
                  <div className="card-body">
                    <div className="choose-img choose-primary">
                      <ImageWithBasePath
                        src="assets/img/icons/bx-user-check.svg"
                        alt=""
                      />
                    </div>
                    <div className="choose-content">
                      <h4>Customer Satisfaction</h4>
                      <p>
                        Globally user centric method interactive. Seamlessly
                        revolutionize unique portals corporate collaboration.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
      {/* /Why Choose Us */}
      {/* About us Testimonials */}
      <section className="section about-testimonial testimonials-section">
        <div className="container">
          {/* Heading title*/}
          <div className="section-heading" data-aos="fade-down">
            <h2 className="title text-white">What People say about us? </h2>
            <p className="description text-white">
              Lorem Ipsum has been the industrys standard dummy text ever since
              the 1500s,
            </p>
          </div>
          {/* /Heading title */}
          <div className="owl-carousel about-testimonials testimonial-group mb-0 owl-theme">
            {/* /Carousel Item  */}
            {/* Carousel Item */}
            <Slider {...settings}>
              {testimonials.map((testimonial) => (
                <div key={testimonial.id} className="testimonial-item d-flex">
                  <div className="card flex-fill">
                    <div className="card-body">
                      <div className="quotes-head" />
                      <div className="review-box">
                        <div className="review-profile">
                          <div className="review-img">
                            <ImageWithBasePath
                              src={testimonial.image}
                              className="img-fluid"
                              alt="img"
                            />
                          </div>
                        </div>
                        <div className="review-details">
                          <h6>{testimonial.name}</h6>
                          <div className="list-rating">
                            <div className="list-rating-star">
                              {[...Array(Math.floor(testimonial.rating))].map(
                                (_, i) => (
                                  <i key={i} className="fas fa-star filled" />
                                )
                              )}
                            </div>
                            <p>
                              <span>({testimonial.rating})</span>
                            </p>
                          </div>
                        </div>
                      </div>
                      <p>{testimonial.review}</p>
                    </div>
                  </div>
                </div>
              ))}
            </Slider>

            {/* /Carousel Item  */}
            {/* Carousel Item */}

            {/* /Carousel Item  */}
          </div>
        </div>
      </section>
      {/* About us Testimonials */}
      <>
        {/* FAQ  */}
        <section className="section faq-section bg-light-primary">
          <div className="container">
            {/* Heading title*/}
            <div className="section-heading" data-aos="fade-down">
              <h2>Frequently Asked Questions </h2>
              <p>
                Lorem Ipsum has been the industrys standard dummy text ever
                since the 1500s,
              </p>
            </div>
            {/* /Heading title */}
            <div className="faq-info">
              <div className="faq-card bg-white" data-aos="fade-down">
                <h4 className="faq-title">
                 <Link
                    className="collapsed"
                    data-bs-toggle="collapse"
                    href="#faqOne"
                    aria-expanded="false"
                  >
                    What is about rental car deals?
                  </Link>
                </h4>
                <div id="faqOne" className="card-collapse collapse">
                  <p>
                    Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed
                    do eiusmod tempor incididunt ut labore et dolore magna
                    aliqua. Ut enim ad minim veniam, quis nostrud exercitation
                    ullamco laboris nisi ut aliquip ex ea commodo consequat.
                  </p>
                </div>
              </div>
              <div className="faq-card bg-white" data-aos="fade-down">
                <h4 className="faq-title">
                 <Link
                    className="collapsed"
                    data-bs-toggle="collapse"
                    href="#faqTwo"
                    aria-expanded="false"
                  >
                    In which areas do you operate?
                  </Link>
                </h4>
                <div id="faqTwo" className="card-collapse collapse">
                  <p>
                    Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed
                    do eiusmod tempor incididunt ut labore et dolore magna
                    aliqua. Ut enim ad minim veniam, quis nostrud exercitation
                    ullamco laboris nisi ut aliquip ex ea commodo consequat.
                  </p>
                </div>
              </div>
              <div className="faq-card bg-white" data-aos="fade-down">
                <h4 className="faq-title">
                 <Link
                    className="collapsed"
                    data-bs-toggle="collapse"
                    href="#faqThree"
                    aria-expanded="false"
                  >
                    Sed ut perspiciatis unde omnis iste natus error sit
                    voluptatem accusantium doloremque laudantium?
                  </Link>
                </h4>
                <div id="faqThree" className="card-collapse collapse">
                  <p>
                    Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed
                    do eiusmod tempor incididunt ut labore et dolore magna
                    aliqua. Ut enim ad minim veniam, quis nostrud exercitation
                    ullamco laboris nisi ut aliquip ex ea commodo consequat.
                  </p>
                </div>
              </div>
              <div className="faq-card bg-white" data-aos="fade-down">
                <h4 className="faq-title">
                 <Link
                    className="collapsed"
                    data-bs-toggle="collapse"
                    href="#faqFour"
                    aria-expanded="false"
                  >
                    Nemo enim ipsam voluptatem quia voluptas sit aspernatur aut
                    odit aut fugit, sed quia?
                  </Link>
                </h4>
                <div id="faqFour" className="card-collapse collapse">
                  <p>
                    Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed
                    do eiusmod tempor incididunt ut labore et dolore magna
                    aliqua. Ut enim ad minim veniam, quis nostrud exercitation
                    ullamco laboris nisi ut aliquip ex ea commodo consequat.
                  </p>
                </div>
              </div>
              <div className="faq-card bg-white" data-aos="fade-down">
                <h4 className="faq-title">
                 <Link
                    className="collapsed"
                    data-bs-toggle="collapse"
                    href="#faqFive"
                    aria-expanded="false"
                  >
                    Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed
                    do eiusmod tempor?
                  </Link>
                </h4>
                <div id="faqFive" className="card-collapse collapse">
                  <p>
                    Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed
                    do eiusmod tempor incididunt ut labore et dolore magna
                    aliqua. Ut enim ad minim veniam, quis nostrud exercitation
                    ullamco laboris nisi ut aliquip ex ea commodo consequat.
                  </p>
                </div>
              </div>
              <div className="faq-card bg-white" data-aos="fade-down">
                <h4 className="faq-title">
                 <Link
                    className="collapsed"
                    data-bs-toggle="collapse"
                    href="#faqSix"
                    aria-expanded="false"
                  >
                    eque porro quisquam est, qui dolorem ipsum quia dolor sit
                    amet, consectetur, adipisci velit?
                  </Link>
                </h4>
                <div id="faqSix" className="card-collapse collapse">
                  <p>
                    Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed
                    do eiusmod tempor incididunt ut labore et dolore magna
                    aliqua. Ut enim ad minim veniam, quis nostrud exercitation
                    ullamco laboris nisi ut aliquip ex ea commodo consequat.
                  </p>
                </div>
              </div>
              <div className="faq-card bg-white" data-aos="fade-down">
                <h4 className="faq-title">
                 <Link
                    className="collapsed"
                    data-bs-toggle="collapse"
                    href="#faqSeven"
                    aria-expanded="false"
                  >
                    Nam libero tempore, cum soluta nobis est eligendi optio
                    cumque nihil impedit quo minus id quod?
                  </Link>
                </h4>
                <div id="faqSeven" className="card-collapse collapse">
                  <p>
                    Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed
                    do eiusmod tempor incididunt ut labore et dolore magna
                    aliqua. Ut enim ad minim veniam, quis nostrud exercitation
                    ullamco laboris nisi ut aliquip ex ea commodo consequat.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>
        {/* /FAQ */}
      </>
    </>
  );
};

export default Agency;
