import React, { useEffect, useState } from "react";
import Aos from "aos";
import { Link } from "react-router-dom";
import { all_routes } from "../../router/all_routes";
import {ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import axiosInstance from '../../../core/services/axiosInstance';
import { useAuth } from '../../../core/context/AuthContext';
import { useNavigate } from "react-router-dom";
import CarCards from "../../home/home-one/CarCards";
import ActivityCard from "../../activities/ActivityCard";
import { ACTIVITIES_ENABLED } from "../../../core/featureFlags";

const UserWishList = () => {
  const routes = all_routes;
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();

  const [activeTab, setActiveTab] = useState<'vehicles' | 'activities'>('vehicles');

  // Vehicle wishlist state
  const [wishlistCars, setWishlistCars] = useState<any[]>([]);
  const [wishlist, setWishlist] = useState<string[]>([]);

  // Activity wishlist state
  const [activityWishlist, setActivityWishlist] = useState<any[]>([]);

  const [error] = useState(null);

  useEffect(() => {
    Aos.init({ duration: 1200, once: true });
  }, []);

  useEffect(() => {
    if (!isAuthenticated) {
      setWishlistCars([]);
      setWishlist([]);
      setActivityWishlist([]);
      return;
    }

    const fetchVehicleWishlist = async () => {
      try {
        const response = await axiosInstance.get('/api/wishlist');
        setWishlistCars(response.data);
        setWishlist(response.data.map((car: any) => car._id));
      } catch (err) {
        console.error('Error fetching vehicle wishlist:', err);
      }
    };

    const fetchActivityWishlist = async () => {
      try {
        const response = await axiosInstance.get('/api/activity-wishlist');
        setActivityWishlist(response.data || []);
      } catch (err) {
        console.error('Error fetching activity wishlist:', err);
      }
    };

    fetchVehicleWishlist();
    // Activities not launched publicly yet — skip the call entirely.
    if (ACTIVITIES_ENABLED) fetchActivityWishlist();
  }, [isAuthenticated]);

  const handleWishlistClick = async (carId: string) => {
    if (!isAuthenticated) { navigate("/authentication/register"); return; }
    try {
      if (wishlist.includes(carId)) {
        await axiosInstance.delete(`/api/wishlist/${carId}`);
        setWishlist((prev: string[]) => prev.filter(id => id !== carId));
        setWishlistCars((prev: any[]) => prev.filter((car: any) => car._id !== carId));
      } else {
        await axiosInstance.post(`/api/wishlist/${carId}`);
        setWishlist((prev: string[]) => [...prev, carId]);
      }
    } catch (err) {
      console.error('Error updating vehicle wishlist:', err);
    }
  };

  const handleActivityWishlistRemove = async (activityId: string) => {
    try {
      await axiosInstance.delete(`/api/activity-wishlist/${activityId}`);
      setActivityWishlist(prev => prev.filter((a: any) => a._id !== activityId));
    } catch (err) {
      console.error('Error removing activity from wishlist:', err);
    }
  };

  if (error) return <div>{error}</div>;

  return (
    <div>
      <ToastContainer />
      <div className="content dashboard-content">
        <div className="container">
          <div className="welcome-header" data-aos="fade-down">
            <h1 className="welcome-title">Mes Favoris</h1>
          </div>

          {/* Tabs — hidden entirely while the activities vertical is off,
              a lone "Véhicules" tab would be pointless. */}
          {ACTIVITIES_ENABLED && (
          <div className="d-flex gap-3 mb-4" style={{ borderBottom: '2px solid #e2e8f0' }}>
            <button
              className="btn btn-link px-0 pb-2"
              style={{
                fontWeight: activeTab === 'vehicles' ? 700 : 400,
                color: activeTab === 'vehicles' ? '#e11d48' : '#64748b',
                borderBottom: activeTab === 'vehicles' ? '2px solid #e11d48' : '2px solid transparent',
                borderRadius: 0,
                marginBottom: -2,
                textDecoration: 'none',
              }}
              onClick={() => setActiveTab('vehicles')}
            >
              Véhicules
            </button>
            <button
              className="btn btn-link px-0 pb-2"
              style={{
                fontWeight: activeTab === 'activities' ? 700 : 400,
                color: activeTab === 'activities' ? '#e11d48' : '#64748b',
                borderBottom: activeTab === 'activities' ? '2px solid #e11d48' : '2px solid transparent',
                borderRadius: 0,
                marginBottom: -2,
                textDecoration: 'none',
              }}
              onClick={() => setActiveTab('activities')}
            >
              Activités
            </button>
          </div>
          )}

          {/* Vehicles tab */}
          {activeTab === 'vehicles' && (
            wishlistCars.length === 0 ? (
              <div className="row">
                <div className="col-md-12">
                  <div className="wishlist-wrap">
                    <div className="text-center py-5">
                      <h5 className="mb-2" style={{ color: 'black' }}>Votre liste de véhicules favoris est vide.</h5>
                      <p className="mb-4">Explorez nos véhicules et ajoutez-en à vos favoris !</p>
                      <Link to={routes.listingGrid} className="btn btn-primary">
                        Voir les véhicules
                      </Link>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <CarCards
                cars={wishlistCars}
                wishlist={wishlist}
                onWishlistClick={handleWishlistClick}
              />
            )
          )}

          {/* Activities tab */}
          {ACTIVITIES_ENABLED && activeTab === 'activities' && (
            activityWishlist.length === 0 ? (
              <div className="row">
                <div className="col-md-12">
                  <div className="wishlist-wrap">
                    <div className="text-center py-5">
                      <h5 className="mb-2" style={{ color: 'black' }}>Aucune activité sauvegardée.</h5>
                      <p className="mb-4">Explorez nos activités et ajoutez-en à vos favoris !</p>
                      <Link to={all_routes.activities} className="btn btn-primary">
                        Voir les activités
                      </Link>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 20 }}>
                {activityWishlist.map((activity: any) => (
                  <ActivityCard
                    key={activity._id}
                    activity={activity}
                    isWishlisted={true}
                    onWishlistClick={() => handleActivityWishlistRemove(activity._id)}
                  />
                ))}
              </div>
            )
          )}
        </div>
      </div>
    </div>
  );
};

export default UserWishList;
