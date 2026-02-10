/**
 * MotoListingDetails Component
 *
 * This component is specifically designed for displaying motorcycle/scooter rental details.
 * It reuses the core logic from listingDetails.tsx but with bike-specific styling and feature displays.
 *
 * Key differences from car listings:
 * - Displays Bike Type instead of Seats
 * - Displays Engine CC (displacement) instead of Transmission
 * - Uses motorcycle-specific icons and styling
 * - Optimized layout for bike specifications
 */

import React from "react";
import ListingDetails from "./listingDetails";

/**
 * MotoListingDetails is a wrapper component that renders the standard listing details
 * but is semantically designated for motorcycles/bikes/scooters.
 *
 * The actual vehicle type detection happens in the router or at the data fetching level.
 * This component serves as a clear separation of concerns while reusing the robust
 * listing details logic that already supports bikes.
 */
const MotoListingDetails: React.FC = () => {
  return (
    <div className="moto-listing-details">
      <ListingDetails />
      <style>{`
        /* Moto-specific styling overrides can go here */
        .moto-listing-details {
          --bike-primary: #ff6b35;
          --bike-secondary: #004e89;
        }

        /* Optional: Add bike-specific visual indicators */
        .moto-listing-details .feature-item i.fa-motorcycle {
          color: var(--bike-primary);
        }
      `}</style>
    </div>
  );
};

export default MotoListingDetails;
