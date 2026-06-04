import React, {
  createContext,
  useState,
  ReactNode,
  useEffect,
  Dispatch,
  SetStateAction,
} from 'react';

/* ------------------------------------------------------------------ */
/* Types                                                               */
/* ------------------------------------------------------------------ */

interface CountryOption {
  name: string;
  code: string;
}

export type PaymentMethod = 'card' | 'cod';

export interface ReservationData {
  car: any;                 // replace with your own type if you have it
  bike: any;                // new bike field
  vehicleType: 'car' | 'bike'; // track which type of vehicle
  agency: any;
  rentalType: string;
  sameReturnLocation: boolean;

  startDate: Date | null;
  returnDate: Date | null;
  pickupTime: string;
  returnTime: string;
  startTime: string;

  totalPrice: number;
  numberOfDays: number;
  depositReduction: number;

  /* locations */
  deliveryLocation: string;
  returnLocation: string;
  deliveryFee: number;

  /* personal info */
  firstName: string;
  lastName: string;
  address: string;
  country: CountryOption | null;
  city: string;
  email: string;
  phoneNumber: string;
  driverLicenceAge: string;
  additionalInfo: string;
  drivingLicenceNumber: string;
//   drivingLicenceDocument: File | null;
  idPassportNumber: string;

  /* agreements & payment */
  termsAccepted: boolean;
  privacyConsent: boolean;
  paymentMethod: PaymentMethod;
}

interface ReservationContextType {
  reservationData: ReservationData;
  setReservationData: Dispatch<SetStateAction<ReservationData>>;
  resetReservationData: () => void;
}

/* ------------------------------------------------------------------ */
/* Helpers for localStorage                                            */
/* ------------------------------------------------------------------ */

const STORAGE_KEY = 'draftReservation';

const loadFromStorage = (): ReservationData | null => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);

    /* dates are saved as ISO strings – convert back to Date objects */
    if (parsed.startDate)  parsed.startDate  = new Date(parsed.startDate);
    if (parsed.returnDate) parsed.returnDate = new Date(parsed.returnDate);

    return parsed as ReservationData;
  } catch {
    return null;
  }
};

const saveToStorage = (data: ReservationData) => {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        ...data,
        /* convert Date objects to ISO strings */
        startDate:  data.startDate  ? data.startDate.toISOString()  : null,
        returnDate: data.returnDate ? data.returnDate.toISOString() : null,
      })
    );
  } catch {
    /* silently ignore quota errors, etc. */
  }
};

const clearStorage = () => localStorage.removeItem(STORAGE_KEY);

/* ------------------------------------------------------------------ */
/* Default / initial value                                             */
/* ------------------------------------------------------------------ */

const getInitialReservationData = (): ReservationData => ({
  car: null,
  bike: null,
  vehicleType: 'car',
  agency: null,
  rentalType: 'pickup',
  sameReturnLocation: true,

  startDate: null,
  returnDate: null,
  pickupTime: '',
  returnTime: '',
  startTime: '',

  totalPrice: 0,
  numberOfDays: 0,
  depositReduction: 1000,

  deliveryLocation: '',
  returnLocation: '',
  deliveryFee: 0,

  firstName: '',
  lastName: '',
  address: '',
  country: null,
  city: '',
  email: '',
  phoneNumber: '',
  driverLicenceAge: '',
  additionalInfo: '',
  drivingLicenceNumber: '',
//   drivingLicenceDocument: null,
  idPassportNumber: '',

  termsAccepted: false,
  privacyConsent: false,
  paymentMethod: 'card',
});

/* ------------------------------------------------------------------ */
/* Context                                                              */
/* ------------------------------------------------------------------ */

export const ReservationContext = createContext<ReservationContextType | undefined>(
  undefined
);

interface ReservationProviderProps {
  children: ReactNode;
}

export const ReservationProvider: React.FC<ReservationProviderProps> = ({ children }) => {
  /* try to hydrate from storage, otherwise fall back to defaults */
  const [reservationData, setReservationData] = useState<ReservationData>(
    () => loadFromStorage() || getInitialReservationData()
  );

  /* every time reservationData changes, persist it */
  useEffect(() => {
    saveToStorage(reservationData);
  }, [reservationData]);

  const resetReservationData = () => {
    clearStorage();
    setReservationData(getInitialReservationData());
  };

  return (
    <ReservationContext.Provider
      value={{ reservationData, setReservationData, resetReservationData }}
    >
      {children}
    </ReservationContext.Provider>
  );
};
