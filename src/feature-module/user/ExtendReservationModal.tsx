import React, { useState, useEffect } from 'react';
import DatePicker from 'react-datepicker';
import 'react-datepicker/dist/react-datepicker.css';
import axiosInstance from '../../core/services/axiosInstance';
import BASE_URL from '../../config';
import { toast } from 'react-toastify';

interface ExtendReservationModalProps {
  show: boolean;
  onClose: () => void;
  reservation: any;
  onSuccess: () => void;
}

export default function ExtendReservationModal({
  show,
  onClose,
  reservation,
  onSuccess,
}: ExtendReservationModalProps) {
  const [newReturnDate, setNewReturnDate] = useState<Date | null>(null);
  const [newReturnTime, setNewReturnTime] = useState('');
  const [reason, setReason] = useState('');
  const [loading, setLoading] = useState(false);
  const [newPrice, setNewPrice] = useState(0);
  const [priceDiff, setPriceDiff] = useState(0);

  // Reset when modal opens
  useEffect(() => {
    if (show && reservation) {
      setNewReturnDate(null);
      setNewReturnTime(reservation.returnTime || '18:00');
      setReason('');
      setNewPrice(0);
      setPriceDiff(0);
    }
  }, [show, reservation]);

  const calculateNewPrice = (date: Date | null) => {
    if (!date || !reservation) return;

    // Simplified price calculation (backend will do the real one)
    const currentDate = new Date(reservation.returnDate);
    const daysDiff = Math.ceil(
      (date.getTime() - currentDate.getTime()) / (1000 * 60 * 60 * 24)
    );

    const pricePerDay = reservation.totalPrice / calculateCurrentDays();
    const newTotal = reservation.totalPrice + pricePerDay * daysDiff;
    const diff = newTotal - reservation.totalPrice;

    setNewPrice(Math.round(newTotal));
    setPriceDiff(Math.round(diff));
  };

  const calculateCurrentDays = () => {
    if (!reservation) return 0;
    const start = new Date(reservation.startDate);
    const end = new Date(reservation.returnDate);
    return Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
  };

  const handleDateChange = (date: Date | null) => {
    setNewReturnDate(date);
    if (date) {
      calculateNewPrice(date);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!newReturnDate) {
      toast.error('Veuillez sélectionner une nouvelle date');
      return;
    }

    if (!newReturnTime) {
      toast.error('Veuillez sélectionner une heure');
      return;
    }

    try {
      setLoading(true);
      const response = await axiosInstance.post(
        `${BASE_URL}/api/reservations/${reservation._id}/request-extension`,
        {
          newReturnDate: newReturnDate.toISOString().split('T')[0],
          newReturnTime: newReturnTime,
          reason: reason.trim(),
        }
      );

      if (response.data.success) {
        toast.success('Demande d\'extension soumise avec succès!');
        onSuccess();
        onClose();
      }
    } catch (error: any) {
      const errorMsg = error.response?.data?.message || 'Erreur lors de la demande';
      toast.error(errorMsg);
    } finally {
      setLoading(false);
    }
  };

  if (!show || !reservation) return null;

  const minDate = new Date(reservation.returnDate);
  minDate.setDate(minDate.getDate() + 1);

  const maxDate = new Date(reservation.returnDate);
  maxDate.setDate(maxDate.getDate() + 30);

  return (
    <div
      className="modal fade show d-block"
      style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}
      role="dialog"
      aria-modal="true"
    >
      <div className="modal-dialog modal-dialog-centered modal-lg">
        <div className="modal-content">
          <div className="modal-header bg-light border-0">
            <h5 className="modal-title fw-bold">
              <i className="fas fa-calendar-plus me-2"></i>
              Étendre votre réservation
            </h5>
            <button
              type="button"
              className="btn-close"
              onClick={onClose}
              disabled={loading}
              aria-label="Close"
            ></button>
          </div>

          <div className="modal-body">
            <div className="alert alert-info" role="alert">
              <i className="fas fa-info-circle me-2"></i>
              Vous pouvez étendre votre réservation <strong>une seule fois</strong>.
            </div>

            <form onSubmit={handleSubmit}>
              {/* Current dates */}
              <div className="mb-4">
                <h6 className="text-muted text-uppercase fw-bold">Dates actuelles</h6>
                <div className="row">
                  <div className="col-md-6">
                    <div className="form-group">
                      <label className="form-label">Retour</label>
                      <input
                        type="text"
                        className="form-control"
                        disabled
                        value={new Date(reservation.returnDate).toLocaleDateString('fr-FR')}
                      />
                    </div>
                  </div>
                  <div className="col-md-6">
                    <div className="form-group">
                      <label className="form-label">Heure</label>
                      <input
                        type="text"
                        className="form-control"
                        disabled
                        value={reservation.returnTime}
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* New dates */}
              <div className="mb-4">
                <h6 className="text-muted text-uppercase fw-bold">Nouvelles dates</h6>
                <div className="row">
                  <div className="col-md-6">
                    <div className="form-group">
                      <label className="form-label fw-bold">
                        Nouvelle date de retour <span className="text-danger">*</span>
                      </label>
                      <DatePicker
                        selected={newReturnDate}
                        onChange={handleDateChange}
                        minDate={minDate}
                        maxDate={maxDate}
                        dateFormat="dd/MM/yyyy"
                        className="form-control"
                        placeholderText="Sélectionner une date"
                        disabled={loading}
                      />
                      <small className="text-muted d-block mt-1">Maximum +30 jours</small>
                    </div>
                  </div>
                  <div className="col-md-6">
                    <div className="form-group">
                      <label className="form-label fw-bold">
                        Heure de retour <span className="text-danger">*</span>
                      </label>
                      <input
                        type="time"
                        className="form-control"
                        value={newReturnTime}
                        onChange={(e) => setNewReturnTime(e.target.value)}
                        disabled={loading}
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Reason */}
              <div className="mb-4">
                <label className="form-label">Raison (optionnel)</label>
                <textarea
                  className="form-control"
                  rows={3}
                  placeholder="Expliquez pourquoi vous prolongez votre réservation..."
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  disabled={loading}
                ></textarea>
              </div>

              {/* Price info */}
              {newReturnDate && (
                <div className="mb-4">
                  <div className="card bg-light border-0">
                    <div className="card-body">
                      <div className="row">
                        <div className="col-6">
                          <div className="text-muted small">Prix actuel</div>
                          <div className="fw-bold">{reservation.totalPrice} MAD</div>
                        </div>
                        <div className="col-6 text-end">
                          <div className="text-muted small">Nouveau prix</div>
                          <div className="fw-bold text-primary">{newPrice} MAD</div>
                        </div>
                      </div>
                      <hr className="my-2" />
                      <div className="text-end">
                        <div className="text-muted small">Supplément</div>
                        <div className="fw-bold text-success">+{priceDiff} MAD</div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Form actions */}
              <div className="d-flex gap-2">
                <button
                  type="button"
                  className="btn btn-light flex-grow-1"
                  onClick={onClose}
                  disabled={loading}
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="btn btn-primary flex-grow-1"
                  disabled={loading || !newReturnDate}
                >
                  {loading ? (
                    <>
                      <span
                        className="spinner-border spinner-border-sm me-2"
                        role="status"
                        aria-hidden="true"
                      ></span>
                      Envoi en cours...
                    </>
                  ) : (
                    <>
                      <i className="fas fa-check me-2"></i>
                      Soumettre la demande
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
