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

  const currentDays = calculateCurrentDays();
  const extraDays = newReturnDate
    ? Math.ceil((newReturnDate.getTime() - new Date(reservation.returnDate).getTime()) / 86400000)
    : 0;

  return (
    <>
      <style>{`
        .ext-modal-overlay {
          position: fixed; inset: 0;
          background: rgba(15, 23, 42, 0.55);
          backdrop-filter: blur(2px);
          z-index: 1055;
          display: flex; align-items: center; justify-content: center;
          padding: 16px;
        }
        .ext-modal {
          background: #fff;
          border-radius: 18px;
          width: 100%; max-width: 540px;
          box-shadow: 0 24px 60px rgba(0,0,0,0.18);
          overflow: hidden;
          animation: ext-slide-up 0.22s ease;
        }
        @keyframes ext-slide-up {
          from { transform: translateY(20px); opacity: 0; }
          to   { transform: translateY(0);    opacity: 1; }
        }

        /* Header */
        .ext-header {
          padding: 22px 24px 18px;
          border-bottom: 1px solid #f1f5f9;
          display: flex; align-items: center; justify-content: space-between;
        }
        .ext-header-left { display: flex; align-items: center; gap: 12px; }
        .ext-header-icon {
          width: 42px; height: 42px; border-radius: 12px;
          background: #f0fdf4;
          display: flex; align-items: center; justify-content: center;
          font-size: 18px; color: #16a34a; flex-shrink: 0;
        }
        .ext-header-title { font-size: 1.05rem; font-weight: 700; color: #0f172a; margin: 0; }
        .ext-header-sub   { font-size: 0.78rem; color: #94a3b8; margin: 2px 0 0; }
        .ext-close-btn {
          width: 32px; height: 32px; border-radius: 8px;
          border: 1px solid #e2e8f0; background: #fff;
          display: flex; align-items: center; justify-content: center;
          cursor: pointer; color: #64748b; font-size: 14px;
          transition: all 0.15s;
        }
        .ext-close-btn:hover { background: #f8fafc; color: #0f172a; }

        /* Body */
        .ext-body { padding: 22px 24px; }

        /* Info notice */
        .ext-notice {
          background: #eff6ff; border: 1px solid #bfdbfe;
          border-radius: 10px; padding: 10px 14px;
          display: flex; align-items: flex-start; gap: 10px;
          margin-bottom: 22px;
          font-size: 0.83rem; color: #1d4ed8;
        }
        .ext-notice i { margin-top: 1px; flex-shrink: 0; }

        /* Section label */
        .ext-section-label {
          font-size: 0.68rem; font-weight: 700; text-transform: uppercase;
          letter-spacing: .07em; color: #94a3b8;
          margin-bottom: 10px;
          display: flex; align-items: center; gap: 7px;
        }
        .ext-section-label::before {
          content: ''; width: 3px; height: 12px;
          background: #10b981; border-radius: 2px;
        }

        /* Current dates row */
        .ext-current-row {
          display: flex; gap: 10px;
          background: #f8fafc; border: 1px solid #e2e8f0;
          border-radius: 10px; padding: 12px 16px;
          margin-bottom: 20px;
        }
        .ext-date-chip {
          flex: 1; display: flex; flex-direction: column; gap: 2px;
        }
        .ext-date-chip-label { font-size: 0.72rem; color: #94a3b8; }
        .ext-date-chip-value { font-size: 0.9rem; font-weight: 600; color: #334155; }
        .ext-date-divider {
          width: 1px; background: #e2e8f0; margin: 2px 0;
        }

        /* Form fields */
        .ext-field { margin-bottom: 16px; }
        .ext-label {
          font-size: 0.8rem; font-weight: 600; color: #334155;
          margin-bottom: 6px; display: block;
        }
        .ext-label span { color: #ef4444; margin-left: 2px; }
        .ext-input {
          width: 100%; padding: 10px 13px;
          border: 1.5px solid #e2e8f0; border-radius: 9px;
          font-size: 0.88rem; color: #0f172a;
          transition: border-color 0.15s;
          outline: none; background: #fff;
        }
        .ext-input:focus { border-color: #10b981; box-shadow: 0 0 0 3px rgba(16,185,129,0.1); }
        .ext-input:disabled { background: #f8fafc; color: #94a3b8; }
        .ext-hint { font-size: 0.72rem; color: #94a3b8; margin-top: 4px; }

        .ext-row { display: flex; gap: 12px; }
        .ext-row > * { flex: 1; }

        /* Datepicker override */
        .ext-dp-wrap .react-datepicker-wrapper,
        .ext-dp-wrap .react-datepicker__input-container { width: 100%; }

        /* Textarea */
        .ext-textarea {
          width: 100%; padding: 10px 13px;
          border: 1.5px solid #e2e8f0; border-radius: 9px;
          font-size: 0.88rem; color: #0f172a; resize: vertical; min-height: 80px;
          transition: border-color 0.15s; outline: none; font-family: inherit;
        }
        .ext-textarea:focus { border-color: #10b981; box-shadow: 0 0 0 3px rgba(16,185,129,0.1); }

        /* Price summary */
        .ext-price-box {
          border: 1.5px solid #e2e8f0; border-radius: 12px;
          overflow: hidden; margin-bottom: 20px;
        }
        .ext-price-cols {
          display: flex;
        }
        .ext-price-col {
          flex: 1; padding: 14px 16px;
          display: flex; flex-direction: column; gap: 3px;
        }
        .ext-price-col + .ext-price-col { border-left: 1px solid #e2e8f0; }
        .ext-price-col-label { font-size: 0.72rem; color: #94a3b8; }
        .ext-price-col-value { font-size: 1.05rem; font-weight: 700; color: #0f172a; }
        .ext-price-col-value.green  { color: #16a34a; }
        .ext-price-col-value.orange { color: #ea580c; }
        .ext-price-footer {
          background: #f8fafc; border-top: 1px solid #e2e8f0;
          padding: 10px 16px;
          display: flex; align-items: center; justify-content: space-between;
          font-size: 0.8rem;
        }
        .ext-price-footer-label { color: #64748b; }
        .ext-price-footer-value { font-weight: 700; color: #16a34a; font-size: 0.9rem; }

        /* Footer */
        .ext-footer {
          padding: 0 24px 22px;
          display: flex; gap: 10px;
        }
        .ext-btn {
          flex: 1; padding: 11px 16px;
          border-radius: 10px; font-size: 0.88rem; font-weight: 600;
          border: none; cursor: pointer;
          transition: all 0.15s; display: flex; align-items: center; justify-content: center; gap: 7px;
        }
        .ext-btn:disabled { opacity: 0.55; cursor: not-allowed; }
        .ext-btn-cancel  { background: #f1f5f9; color: #475569; }
        .ext-btn-cancel:hover:not(:disabled)  { background: #e2e8f0; }
        .ext-btn-submit  { background: #16a34a; color: #fff; }
        .ext-btn-submit:hover:not(:disabled)  { background: #15803d; }
        .ext-btn-submit:disabled { background: #bbf7d0; color: #86efac; }
      `}</style>

      <div className="ext-modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
        <div className="ext-modal" role="dialog" aria-modal="true">

          {/* ── Header ── */}
          <div className="ext-header">
            <div className="ext-header-left">
              <div className="ext-header-icon">
                <i className="fas fa-calendar-plus" />
              </div>
              <div>
                <p className="ext-header-title">Étendre la réservation</p>
                <p className="ext-header-sub">Prolongez votre location · max +30 jours</p>
              </div>
            </div>
            <button className="ext-close-btn" onClick={onClose} disabled={loading} aria-label="Fermer">
              <i className="fas fa-times" />
            </button>
          </div>

          {/* ── Body ── */}
          <div className="ext-body">

            {/* Notice */}
            <div className="ext-notice">
              <i className="fas fa-info-circle" />
              <span>Cette demande sera soumise à l&apos;agence. Vous ne pouvez étendre qu&apos;<strong>une seule fois</strong>.</span>
            </div>

            <form onSubmit={handleSubmit}>

              {/* Current dates */}
              <div className="ext-section-label">Dates actuelles</div>
              <div className="ext-current-row">
                <div className="ext-date-chip">
                  <span className="ext-date-chip-label">Début</span>
                  <span className="ext-date-chip-value">
                    {new Date(reservation.startDate).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' })}
                  </span>
                </div>
                <div className="ext-date-divider" />
                <div className="ext-date-chip" style={{ textAlign: 'center' }}>
                  <span className="ext-date-chip-label">Durée</span>
                  <span className="ext-date-chip-value" style={{ color: '#10b981' }}>{currentDays}j</span>
                </div>
                <div className="ext-date-divider" />
                <div className="ext-date-chip" style={{ textAlign: 'right' }}>
                  <span className="ext-date-chip-label">Retour actuel</span>
                  <span className="ext-date-chip-value">
                    {new Date(reservation.returnDate).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' })}
                  </span>
                </div>
              </div>

              {/* New dates */}
              <div className="ext-section-label">Nouvelle date de retour</div>
              <div className="ext-row" style={{ marginBottom: 16 }}>
                <div className="ext-field" style={{ marginBottom: 0 }}>
                  <label className="ext-label">Date <span>*</span></label>
                  <div className="ext-dp-wrap">
                    <DatePicker
                      selected={newReturnDate}
                      onChange={handleDateChange}
                      minDate={minDate}
                      maxDate={maxDate}
                      dateFormat="dd/MM/yyyy"
                      className="ext-input"
                      placeholderText="jj/mm/aaaa"
                      disabled={loading}
                    />
                  </div>
                  <p className="ext-hint">Entre le {minDate.toLocaleDateString('fr-FR')} et le {maxDate.toLocaleDateString('fr-FR')}</p>
                </div>
                <div className="ext-field" style={{ marginBottom: 0 }}>
                  <label className="ext-label">Heure de retour <span>*</span></label>
                  <input
                    type="time"
                    className="ext-input"
                    value={newReturnTime}
                    onChange={(e) => setNewReturnTime(e.target.value)}
                    disabled={loading}
                  />
                </div>
              </div>

              {/* Reason */}
              <div className="ext-field">
                <label className="ext-label">Raison <span style={{ color: '#94a3b8', fontWeight: 400 }}>(optionnel)</span></label>
                <textarea
                  className="ext-textarea"
                  rows={2}
                  placeholder="Pourquoi souhaitez-vous prolonger votre location ?"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  disabled={loading}
                />
              </div>

              {/* Price summary — only when a date is selected */}
              {newReturnDate && (
                <div className="ext-price-box">
                  <div className="ext-price-cols">
                    <div className="ext-price-col">
                      <span className="ext-price-col-label">Prix actuel</span>
                      <span className="ext-price-col-value">{reservation.totalPrice} MAD</span>
                    </div>
                    <div className="ext-price-col" style={{ textAlign: 'center' }}>
                      <span className="ext-price-col-label">Jours ajoutés</span>
                      <span className="ext-price-col-value orange">+{extraDays}j</span>
                    </div>
                    <div className="ext-price-col" style={{ textAlign: 'right' }}>
                      <span className="ext-price-col-label">Nouveau total</span>
                      <span className="ext-price-col-value green">{newPrice} MAD</span>
                    </div>
                  </div>
                  <div className="ext-price-footer">
                    <span className="ext-price-footer-label">Supplément estimé</span>
                    <span className="ext-price-footer-value">+ {priceDiff} MAD</span>
                  </div>
                </div>
              )}
            </form>
          </div>

          {/* ── Footer ── */}
          <div className="ext-footer">
            <button type="button" className="ext-btn ext-btn-cancel" onClick={onClose} disabled={loading}>
              Annuler
            </button>
            <button
              type="submit"
              className="ext-btn ext-btn-submit"
              disabled={loading || !newReturnDate}
              onClick={handleSubmit}
            >
              {loading ? (
                <>
                  <span className="spinner-border spinner-border-sm" role="status" aria-hidden="true" />
                  Envoi...
                </>
              ) : (
                <>
                  <i className="fas fa-paper-plane" />
                  Soumettre la demande
                </>
              )}
            </button>
          </div>

        </div>
      </div>
    </>
  );
}
