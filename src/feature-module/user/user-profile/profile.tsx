import React, { useState, useEffect } from "react";
import Header2 from "../../common/header2";
import "../../../style/scss/pages/profile.scss";
import { useAuth } from "../../../core/context/AuthContext";
import { Link } from "react-router-dom";
import { useNavigate } from "react-router-dom";
import { all_routes } from "../../router/all_routes";
import { useLanguage } from "../../../core/context/LanguageContext";
import Footer from "../../common/footer";

const profile = () => {
  const routes = all_routes;
  const { translations } = useLanguage();
  const { isAuthenticated, client } = useAuth();
  const navigate = useNavigate();
  const [stats, setStats] = useState({
    totalReservations: 0,
    totalReviews: 0,
    statusCounts: {
      pending: 0,
      confirmed: 0,
      cancelled: 0,
      declined: 0,
    },
    loading: true,
    error: null,
  });

  const [yearsOnPlatform, setYearsOnPlatform] = useState(0);

  if (!isAuthenticated || !client) {
    navigate("/");
  }

  useEffect(() => {
    if (isAuthenticated && client) {
      fetchClientStats();
      calculateMonthsOnPlatform();
    } else {
      console.log("Auth conditions not met:", {
        isAuthenticated,
        hasClient: !!client,
      });
    }
  }, [isAuthenticated, client]);

  const fetchClientStats = async () => {
    try {
      setStats((prev) => ({ ...prev, loading: true, error: null }));

      const token = localStorage.getItem("jwt_token");

      if (!token) {
        throw new Error("No authentication token found");
      }

      const apiUrl = process.env.REACT_APP_API_URL || "http://localhost:5001";
      const url = `${apiUrl}/api/stats/client/dashboard`;

      console.log("Making request to:", url);

      const response = await fetch(url, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error("Response error:", errorText);
        throw new Error(`HTTP ${response.status}: ${errorText}`);
      }

      const data = await response.json();
      console.log("Stats data received:", data);

      if (data && data.summary) {
        setStats({
          totalReservations: data.summary.totalReservations || 0,
          totalReviews: data.summary.totalReviews || 0,
          statusCounts: data.summary.statusCounts || {
            pending: 0,
            confirmed: 0,
            cancelled: 0,
            declined: 0,
          },
          loading: false,
          error: null,
        });
      } else {
        throw new Error("Invalid data structure received from API");
      }
    } catch (error) {
      console.error("Error fetching client stats:", error);
      setStats((prev) => ({
        ...prev,
        loading: false,
        error: error.message,
      }));
    }
  };

  const calculateMonthsOnPlatform = () => {
    if (!client || !client.createdAt) {
      setYearsOnPlatform(0);
      return;
    }

    const joinDate = new Date(client.createdAt);
    const now = new Date();

    const yearsDiff = now.getFullYear() - joinDate.getFullYear();
    const monthsDiff = now.getMonth() - joinDate.getMonth();

    const totalMonths = yearsDiff * 12 + monthsDiff;

    setYearsOnPlatform(Math.max(totalMonths, 1));
  };

  const getAvatarLetter = (name) => {
    return name ? name.charAt(0).toUpperCase() : "A";
  };

  const formatLocation = () => {
    return "Morocco";
  };

  const username =
    isAuthenticated && client ? client.clientname : "No User Found";
  const userLocation = isAuthenticated && client && formatLocation();

  return (
    <>
      <Header2 />
      <div className="profile-container">
        <div className="profile-header">
          <h1 className="page-title">{translations.Profile.Aboutme}</h1>
          <button className="edit-button">Edit</button>
        </div>
        <div className="profile-card">
          <div className="profile-content">
            <div className="profile-main">
              <div className="profile-layout">
                <div className="left-section">
                  <div className="avatar">
                    <span className="avatar-letter">
                      {getAvatarLetter(username)}
                    </span>
                    <div className="verification-badge">
                      <svg
                        width="18"
                        height="18"
                        viewBox="0 0 16 16"
                        fill="none"
                      >
                        <path
                          d="M13.854 4.146a.5.5 0 0 1 0 .708l-7 7a.5.5 0 0 1-.708 0l-3-3a.5.5 0 1 1 .708-.708L6 10.293l6.646-6.647a.5.5 0 0 1 .708 0z"
                          fill="white"
                        />
                      </svg>
                    </div>
                  </div>
                  <div className="user-info">
                    <h2 className="user-name">{username}</h2>
                    <p className="user-location">{userLocation}</p>
                  </div>
                </div>

                <div className="right-section">
                  <div className="stats-grid">
                    <div className="stat-item">
                      <span className="stat-number">
                        {stats.loading ? "..." : stats.totalReservations}
                      </span>
                      <span className="stat-label">
                        {translations.Profile.Reservations}
                      </span>
                    </div>
                    <div className="stat-divider"></div>
                    <div className="stat-item">
                      <span className="stat-number">
                        {stats.loading ? "..." : stats.totalReviews}
                      </span>
                      <span className="stat-label">
                        {translations.Profile.Reviews}
                      </span>
                    </div>
                    <div className="stat-divider"></div>
                    <div className="stat-item">
                      <span className="stat-number">{yearsOnPlatform}</span>
                      <span className="stat-label">
                        {translations.Profile.Months} Cardnd
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="profile-details">
          <div className="detail-item">
            <div className="detail-icon">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                <path
                  d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z"
                  fill="currentColor"
                />
              </svg>
            </div>
            <span className="detail-text">{translations.Profile.Language}</span>
          </div>
          <div className="detail-item">
            <div className="detail-icon">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                <path
                  d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"
                  fill="currentColor"
                />
              </svg>
            </div>
            <Link
              to={routes.becamePartner}
              className="detail-text become-partner"
            >
              {translations.Profile.Partner}
            </Link>
          </div>
        </div>
      </div>
      <Footer/>
    </>
  );
};

export default profile;
