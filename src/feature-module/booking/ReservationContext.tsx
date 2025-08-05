import React, { createContext, useState, ReactNode } from 'react';

// Define the shape of your reservation data
interface ReservationData {
    car: any; // Replace 'any' with the actual type if available
    agency: any;
    rentalType: string;
    sameReturnLocation: boolean;
    startDate: Date | null;
    returnDate: Date | null;
    totalPrice: number;
    deliveryLocation: string;
    returnLocation: string;
    pickupTime: string;   // "09:00"
    returnTime: string;   // "18:00"
    startTime: string;    // Add this for consistency
    // Personal information fields
    firstName: string;
    lastName: string;
    address: string;
    country: any; // This should match the country object structure
    city: string;
    email: string;
    phoneNumber: string;
    additionalInfo: string;
    drivingLicenceNumber: string;
    drivingLicenceDocument: File | null;
    termsAccepted: boolean;
    privacyConsent: boolean;
    idPassportNumber: string;
    numberOfDays: number;
    // Add other fields as needed
    depositReduction: number;
     paymentMethod: 'card' | 'cod'; 
}

// Define the context type
interface ReservationContextType {
  reservationData: ReservationData;
  setReservationData: React.Dispatch<React.SetStateAction<ReservationData>>;
  resetReservationData: () => void;
}

// Create initial reservation data
const getInitialReservationData = (): ReservationData => ({
    car: null,
    agency: null,
    rentalType: 'pickup', 
    sameReturnLocation: true,
    startDate: null,
    returnDate: null,
    totalPrice: 0,
    deliveryLocation: '',
    returnLocation: '',
    pickupTime: '',
    returnTime: '',
    startTime: '',
    firstName: '',
    lastName: '',
    address: '',
    country: null,
    city: '',
    email: '',
    phoneNumber: '',
    additionalInfo: '',
    drivingLicenceNumber: '',
    drivingLicenceDocument: null,
    termsAccepted: false,
    privacyConsent: false,
    idPassportNumber: '',
    numberOfDays: 0,
    depositReduction: 1000,
    paymentMethod: 'card', 
});

// Create the context without a default value
export const ReservationContext = createContext<ReservationContextType | undefined>(undefined);

// Define props for ReservationProvider
interface ReservationProviderProps {
  children: ReactNode;
}

export const ReservationProvider: React.FC<ReservationProviderProps> = ({ children }) => {
    const [reservationData, setReservationData] = useState<ReservationData>(getInitialReservationData());

    // Function to reset reservation data
    const resetReservationData = () => {
        setReservationData(getInitialReservationData());
    };

    return (
        <ReservationContext.Provider value={{ 
            reservationData, 
            setReservationData, 
            resetReservationData,
        }}>
            {children}
        </ReservationContext.Provider>
    );
};