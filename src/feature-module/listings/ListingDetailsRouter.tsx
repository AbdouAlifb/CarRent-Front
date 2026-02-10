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
        const carResponse = await axiosInstance.get(
          `${BASE_URL}/api/client/cars/${id}`
        );

        if (carResponse.data && carResponse.data.data) {
          // Check if it's actually a bike (has engineCC field)
          if (carResponse.data.data.engineCC !== undefined) {
            setVehicleType("bike");
          } else {
            setVehicleType("car");
          }
        }
      } catch (carError) {
        try {
          // If car fetch fails, try to fetch as bike
          const bikeResponse = await axiosInstance.get(
            `${BASE_URL}/api/client/bikes/${id}`
          );

          if (bikeResponse.data && bikeResponse.data.data) {
            setVehicleType("bike");
          }
        } catch (bikeError) {
          console.error("Error fetching vehicle:", bikeError);
          setError("Vehicle not found");
          setVehicleType("car"); // Default to car if both fail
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
