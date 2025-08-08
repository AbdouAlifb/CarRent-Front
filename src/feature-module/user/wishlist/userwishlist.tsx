import React, { useEffect, useState } from "react";
import Aos from "aos";
import { Link } from "react-router-dom";
import { all_routes } from "../../router/all_routes";
import { toast, ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import axiosInstance from '../../../core/services/axiosInstance';
import { useAuth } from '../../../core/context/AuthContext';
import { useNavigate } from "react-router-dom";
import CarCards from "../../home/home-one/CarCards";

const UserWishList = () => {
  const routes = all_routes;
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth(); 

  const [wishlistCars, setWishlistCars] = useState([]);
  const [wishlist, setWishlist] = useState([]);
  const [error] = useState(null);

  console.log(wishlistCars, wishlist);

  useEffect(() => {
    Aos.init({ duration: 1200, once: true });
  }, []);

  // Wishlist fetching logic 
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

  // Handler for "Rent Now" button
  const handleRentNow = (carId) => {
    console.log("Car ID for future use:", carId);

    if (isAuthenticated) {
      navigate(`/pages/booking-checkout/${carId}`);
    } else {
      // Redirect to /authentication/login if not authenticated
      navigate("/authentication/login", {
        state: { from: `/pages/booking-checkout/${carId}` },
      });
    }
  };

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
        // Update wishlist state to exclude the removed car ID
        setWishlist((prevWishlist) => prevWishlist.filter((id) => id !== carId));
        // Update wishlistCars state to exclude the removed car
        setWishlistCars((prevWishlistCars) => prevWishlistCars.filter((car) => car._id !== carId));
        toast.error('Removed from the WishList successfully!');
      } else {
        // Add to wishlist (shouldn't happen in wishlist page, but keeping for consistency)
        await axiosInstance.post(`/api/wishlist/${carId}`);
        setWishlist((prevWishlist) => [...prevWishlist, carId]);
        toast.success("Added to the WishList successfully!");
      }
    } catch (error) {
      console.error('Error updating wishlist:', error);
    }
  };

  if (error) {
    return <div>{error}</div>;
  }

  return (
    <div>
      <ToastContainer />
      {/* Page Content */}
      <div className="content dashboard-content">
        <div className="container">
          {/* Content Header */}
            <div className="welcome-header" data-aos="fade-down">
              <h1 className="welcome-title">Your Wishlist Collection</h1>
          </div>
          {/* /Content Header */}         
          {/* Check if wishlist is empty */}
          {wishlistCars.length === 0 ? (
            <div className="row">
              <div className="col-md-12">
                <div className="wishlist-wrap">
                  <div className="text-center py-5">
                    <h5 className="mb-2" style={{color: 'black'}}>Your wishlist is empty.</h5>
                    <p className="mb-4">Start adding cars to your wishlist to see them here!</p>
                    <Link to={routes.listingGrid} className="btn btn-primary">
                      Browse Cars
                      
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            // CarCards
            <CarCards
              cars={wishlistCars}
              wishlist={wishlist}
              onRentNow={handleRentNow}
              onWishlistClick={handleWishlistClick}
            />
          )}
        </div>
      </div>
      {/* /Page Content */}
    </div>
  );
};

export default UserWishList;