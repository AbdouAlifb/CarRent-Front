import React, { useEffect, useState, useRef } from "react";
import { Link } from "react-router-dom";

// import CountUp from "react-countup";
import "slick-carousel/slick/slick.css";
import "slick-carousel/slick/slick-theme.css";
// import Slider from "react-slick";
import AOS from "aos";
import "aos/dist/aos.css";
// import type { Dayjs } from "dayjs";
// import dayjs from "dayjs";
// import { TimePicker } from "antd";
import { all_routes } from "../../router/all_routes";
import Footer from "../../common/footer";
import Header from "../../common/header";
import CarCards from "./CarCards"; // Import the new component
import BASE_URL from "../../../config";
import { toast } from "react-toastify";
import axios from "axios";
import { useAuth } from "../../../core/context/AuthContext";
import "react-toastify/dist/ReactToastify.css";
import { useNavigate } from "react-router-dom";
import axiosInstance from "../../../core/services/axiosInstance";
import "react-toastify/dist/ReactToastify.css";
import { Helmet } from "react-helmet";
import "../../../style/stylesheet/CategoryChips.css";
import { useLanguage } from "../../../core/context/LanguageContext";

const HomeOne = () => {
  const routes = all_routes;
  const { translations } = useLanguage();

  // const [selectedItems, setSelectedItems] = useState(Array(10).fill(false));

  const { isAuthenticated } = useAuth(); // Access authentication status
  const navigate = useNavigate(); // For programmatic navigation

  const [cars, setCars] = useState([]);
  const [wishlistCars, setWishlistCars] = useState([]);

  const [wishlist, setWishlist] = useState([]);
  console.log(wishlistCars);

  const [, setIsSticky] = useState(false); // État pour fixer ou relâcher la barre
  const searchBarRef = useRef(null); // Référence pour la barre de recherche
  const initialOffset = useRef(0); // Stocke la position initiale

  const [, setIsMobile] = useState(false);

  // Fonction pour détecter la taille de l'écran
  useEffect(() => {
    const handleResize = () => {
      setIsMobile(window.innerWidth < 768);
    };

    handleResize();
    window.addEventListener("resize", handleResize);

    return () => {
      window.removeEventListener("resize", handleResize);
    };
  }, []);

  useEffect(() => {
    // Définit la position initiale après le rendu
    const handleResize = () => {
      if (searchBarRef.current) {
        initialOffset.current = searchBarRef.current.offsetTop;
      }
    };
    handleResize();

    // Ajouter un écouteur pour redimensionnement
    window.addEventListener("resize", handleResize);

    return () => {
      window.removeEventListener("resize", handleResize);
    };
  }, []);

  useEffect(() => {
    const handleScroll = () => {
      if (window.scrollY >= initialOffset.current) {
        setIsSticky(true);
      } else {
        setIsSticky(false);
      }
    };

    window.addEventListener("scroll", handleScroll);

    return () => {
      window.removeEventListener("scroll", handleScroll);
    };
  }, []);

  // const handleItemClick = (index) => {
  //   setSelectedItems((prevSelectedItems) => {
  //     const updatedSelectedItems = [...prevSelectedItems];
  //     updatedSelectedItems[index] = !updatedSelectedItems[index];
  //     return updatedSelectedItems;
  //   });
  // };

  // car fetching logic
  useEffect(() => {
    fetchCars();
  }, []);

  const fetchCars = async () => {
    try {
      const response = await axios.get(`${BASE_URL}/api/client/cars`);
      // Access the cars array in the response
      setCars(response.data.cars);
      console.log("cars", response.data.cars);
    } catch (error) {
      console.error("There was an error fetching the cars!", error);
      toast.error("Failed to load cars.");
    }
  };

  //handle auth when clicking on rent now
  // Handler for "Rent Now" button
  const handleRentNow = (carId) => {
    console.log("Car ID for future use:", carId); // Placeholder for future logic

    if (isAuthenticated) {
      navigate(`/pages/booking-checkout/${carId}`);
      // Example of passing carId in state
    } else {
      // Redirect to /authentication/login if not authenticated
      navigate("/authentication/login", {
        state: { from: `/pages/booking-checkout/${carId}` },
      });
    }
  };

  useEffect(() => {
    if (isAuthenticated) {
      const fetchWishlistCars = async () => {
        try {
          const response = await axiosInstance.get("/api/wishlist");
          setWishlistCars(response.data);
          // Store wishlist car IDs for easy lookup
          setWishlist(response.data.map((car) => car._id));
        } catch (error) {
          console.error("Error fetching wishlist cars:", error);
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
      navigate("/authentication/register");
      return;
    }

    try {
      if (wishlist.includes(carId)) {
        // Remove from wishlist
        await axiosInstance.delete(`/api/wishlist/${carId}`);
        setWishlist((prevWishlist) =>
          prevWishlist.filter((id) => id !== carId)
        );
        toast.error("Removed from the WishList successfully!");
      } else {
        // Add to wishlist
        await axiosInstance.post(`/api/wishlist/${carId}`);
        setWishlist((prevWishlist) => [...prevWishlist, carId]);
        toast.success("Added to the WishList successfully!");
      }
    } catch (error) {
      console.error("Error updating wishlist:", error);
    }
  };

  const [categories, setCategories] = useState([]);

  useEffect(() => {
    fetchCategories();
  }, []);

  const fetchCategories = async () => {
    try {
      const response = await axios.get(`${BASE_URL}/api/categories`);
      setCategories(response.data);
    } catch (error) {
      console.error("Error fetching categories!", error);
    }
  };

  useEffect(() => {
    AOS.init({ duration: 1200, once: true });
  }, []);

  return (
    <>
      <Header />
      {/* Banner */}
      <Helmet>
        <title>{translations.home.helmet.title}</title>
        <meta
          name="description"
          content={translations.home.helmet.description}
        />
        <link rel="canonical" href="https://cardnd.com/" />
      </Helmet>

      {/* categories section */}
      <section className="section popular-services popular-explore">
        <div className="container">
          <div className="categories-wrapper">
            {categories.map((cat) => (
              <Link
                key={cat.id}
                to={`${routes.listingGrid}/${cat.slug}`}
                className="category-chip"
              >
                {cat.name}
              </Link>
            ))}

            {/* Filters – hook up later */}
            <button
              type="button"
              className="category-chip filter-chip"
              // onClick={onOpenFilters}
            >
              <i className="bx bx-filter-alt" />
              Filters
            </button>
          </div>
        </div>
      </section>

      <section className="vehicle-count-section">
        <div className="container">
          <div className="vehicle-count">
            <span style={{color: 'black', fontSize:'14px'}}><b>{cars.length} Available vehicles </b></span>
          </div>
        </div>
      </section>

      {/* Car Cards Section */}
      <CarCards
        cars={cars}
        wishlist={wishlist}
        onRentNow={handleRentNow}
        onWishlistClick={handleWishlistClick}
      />

      <Footer />
    </>
  );
};

export default HomeOne;
