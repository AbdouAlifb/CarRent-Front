import { useState, useEffect, useCallback } from 'react';
import axiosInstance from '../core/services/axiosInstance';

interface CompletedReservation {
  _id: string;
  car: {
    _id: string;
    name?: string;
    brand?: string;
    subBrand?: string;
    images?: string[];
  };
  returnDate: string;
  hasRating?: boolean;
}

export const useCompletedReservationCheck = (isAuthenticated: boolean, clientId?: string) => {
  const [completedReservation, setCompletedReservation] = useState<CompletedReservation | null>(null);
  const [isChecking, setIsChecking] = useState(false);

  const checkForCompletedReservations = useCallback(async () => {
    if (!isAuthenticated || !clientId) return;

    const sessionKey = `rating_modal_shown_${clientId}`;
    if (sessionStorage.getItem(sessionKey)) return;

    setIsChecking(false);

    try {
      const response = await axiosInstance.get('/api/stats/client/reservations');
      
      if (response.data.success && response.data.data) {
        const reservations = response.data.data;
        const now = new Date();

        //completed reservation without rating
        const unratedCompleted = reservations.find((res: any) => {
          const returnDate = new Date(res.returnDate);
          const isCompleted = res.status === 'completed' && returnDate < now;
          
          return isCompleted;
        });

        if (unratedCompleted) {
          try {
            // `GET /cars/:carId/ratings` resolves the car's AGENCY and returns every
            // rating on every car that agency owns — and the old check matched on
            // clientId alone, so rating any car of the agency suppressed the prompt
            // for all of them. This client-scoped endpoint is one cheap query, and
            // matching on carId asks the question that was actually intended.
            const { data } = await axiosInstance.get('/api/ratings/client');
            const ratings: any[] = Array.isArray(data) ? data : [];
            const hasRating = ratings.some(
              (rating) =>
                String(rating?.carId?._id || rating?.carId || '') ===
                String(unratedCompleted.car._id)
            );

            if (!hasRating) {
              setCompletedReservation(unratedCompleted);
              sessionStorage.setItem(sessionKey, 'true');
            }
          } catch (error) {
            console.error('Error checking ratings:', error);
          }
        }
      }
    } catch (error) {
      console.error('Error checking completed reservations:', error);
    } finally {
      setIsChecking(false);
    }
  }, [isAuthenticated, clientId]);

  useEffect(() => {
    const timer = setTimeout(() => {
      checkForCompletedReservations();
    }, 2000);

    return () => clearTimeout(timer);
  }, [checkForCompletedReservations]);

  const dismissReservation = useCallback(() => {
    setCompletedReservation(null);
  }, []);

  return {
    completedReservation,
    isChecking,
    dismissReservation,
    recheckReservations: checkForCompletedReservations,
  };
};