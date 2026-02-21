import React, { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import axiosInstance from "../../core/services/axiosInstance";
import BASE_URL from "../../config";
import ListingDetails from "./listingDetails";
import MotoListingDetails from "./MotoListingDetails";

const ListingDetailsRouter: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const [vehicleType, setVehicleType] = useState<"car" | "bike" | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchVehicleType = async () => {
      try {
        // Try to fetch as car first
        await axiosInstance.get(`${BASE_URL}/api/client/cars/${id}`);
        setVehicleType("car");
      } catch {
        try {
          // Car not found — try as bike
          await axiosInstance.get(`${BASE_URL}/api/client/bikes/${id}`);
          setVehicleType("bike");
        } catch (bikeError) {
          console.error("Vehicle not found:", bikeError);
          setError("Vehicle not found");
          setVehicleType("car");
        }
      } finally {
        setLoading(false);
      }
    };

    if (id) {
      fetchVehicleType();
    }
  }, [id]);

  if (loading) {
    return (
      <div style={{
        display: "flex",
        justifyContent: "center",
        alignItems: "center",
        minHeight: "400px"
      }}>
        <div className="spinner-border" role="status">
          <span className="sr-only">Loading...</span>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div style={{
        padding: "20px",
        textAlign: "center",
        color: "red"
      }}>
        <h2>{error}</h2>
      </div>
    );
  }

  // Render the appropriate component based on vehicle type
  if (vehicleType === "bike") {
    return <MotoListingDetails />;
  }

  return <ListingDetails />;
};

export default ListingDetailsRouter;
