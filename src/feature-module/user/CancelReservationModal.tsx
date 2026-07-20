import React, { useState } from "react";
import axiosInstance from "../../core/services/axiosInstance";
import { formatAmount } from "../../core/utils/currencyFormat";

/**
 * Refund summary returned by PATCH /:id/client-cancel for online-paid
 * reservations (paymentReservationService.refundReservation).
 *   released    → pre-capture: the card hold was cancelled, nothing was charged
 *   refunded    → refund executed (amount in the CHARGED currency, pct of paid)
 *   'pending'   → refund created, settles async (webhook confirms)
 *   pct 0       → policy window allows no refund
 */
interface RefundOutcome {
  refunded?: boolean;
  released?: boolean;
  amount?: number;
  pct?: number;
  status?: string;
  reason?: string;
}

interface AlertAnswers {
  supportReachedOut: boolean | null;
  supportReachedOutNote: string;
  foundCheaperCar: boolean | null;
  foundCheaperCarNote: string;
  plansChanged: boolean | null;
  plansChangedNote: string;
}

interface Props {
  reservationId: string;
  startDate: string;
  onClose: () => void;
  onSuccess: () => void;
}

type ReasonKey = "cheaper_offer" | "plans_changed" | "support_no_contact" | "car_mismatch" | "other";

const REASONS: { value: ReasonKey; label: string }[] = [
  { value: "cheaper_offer",       label: "J'ai trouvé une offre moins chère" },
  { value: "plans_changed",       label: "Mes plans ont changé" },
  { value: "support_no_contact",  label: "Le support ne m'a pas contacté à temps" },
  { value: "car_mismatch",        label: "Le véhicule ne correspond pas à mes besoins" },
  { value: "other",               label: "Autre" },
];

const QUESTIONS = [
  { key: "supportReachedOut",  noteKey: "supportReachedOutNote",  text: "Notre équipe support vous a-t-elle contacté ?" },
  { key: "foundCheaperCar",   noteKey: "foundCheaperCarNote",   text: "Avez-vous trouvé un véhicule moins cher ailleurs ?" },
  { key: "plansChanged",      noteKey: "plansChangedNote",      text: "Vos plans ont-ils changé ?" },
] as const;

const CancelReservationModal: React.FC<Props> = ({ reservationId, startDate, onClose, onSuccess }) => {
  const [reason, setReason]   = useState<ReasonKey | "">("");
  const [note, setNote]       = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError]     = useState<string | null>(null);
  // After a successful cancel of an online-paid reservation: what happened to
  // the money. null → cash reservation, close straight away as before.
  const [refundOutcome, setRefundOutcome] = useState<{
    refund: RefundOutcome;
    currency: string;
  } | null>(null);

  const [answers, setAnswers] = useState<AlertAnswers>({
    supportReachedOut: null, supportReachedOutNote: "",
    foundCheaperCar: null,  foundCheaperCarNote: "",
    plansChanged: null,     plansChangedNote: "",
  });

  const hoursUntil = (new Date(startDate).getTime() - Date.now()) / 3_600_000;
  const isCritical = hoursUntil <= 24;
  const isWarning  = !isCritical && hoursUntil <= 48;
  const showAlert  = isCritical || isWarning;

  const setYN = (key: keyof AlertAnswers, val: boolean) => {
    setAnswers(prev => ({ ...prev, [key]: val }));
  };

  const setNoteVal = (key: keyof AlertAnswers, val: string) => {
    setAnswers(prev => ({ ...prev, [key]: val }));
  };

  const handleSubmit = async () => {
    if (!reason) return;
    setLoading(true);
    setError(null);
    try {
      const body: Record<string, unknown> = { reason, note: note || undefined };
      if (showAlert) body.alertAnswers = answers;

      const { data } = await axiosInstance.patch(
        `/api/reservations/${reservationId}/client-cancel`,
        body,
        { headers: { Authorization: `Bearer ${localStorage.getItem("jwt_token") || ""}` } }
      );
      if (!data.success) {
        setError(data.message || "Erreur lors de l'annulation.");
        return;
      }
      // Online payment → show what happened to the money before closing.
      const refund: RefundOutcome | null = data.refund || null;
      if (refund && refund.reason !== "no_online_payment") {
        setRefundOutcome({
          refund,
          currency: data.data?.payment?.currency || "MAD",
        });
        return;
      }
      onSuccess();
    } catch (err: any) {
      setError(err?.response?.data?.message || "Impossible de joindre le serveur. Veuillez réessayer.");
    } finally {
      setLoading(false);
    }
  };

  // ── Result step: the reservation is cancelled, show the refund outcome ──
  if (refundOutcome) {
    const { refund, currency } = refundOutcome;
    const amountLabel = formatAmount(Number(refund.amount) || 0, currency);
    let outcomeText: string;
    if (refund.released) {
      outcomeText =
        "Aucun montant n'a été prélevé — l'autorisation sur votre carte a été annulée.";
    } else if (refund.status === "pending" && (refund.amount || 0) > 0) {
      outcomeText = `Remboursement de ${amountLabel} en cours de traitement — il apparaîtra sur votre carte sous quelques jours ouvrés.`;
    } else if (refund.refunded && (refund.amount || 0) > 0) {
      outcomeText = `Remboursement de ${amountLabel} (${refund.pct ?? 100} %) effectué sur votre carte.`;
    } else {
      outcomeText =
        "Selon les conditions d'annulation, aucun remboursement n'est applicable pour cette réservation.";
    }
    return (
      <div className="cancel-modal-overlay" onClick={() => onSuccess()}>
        <div className="cancel-modal" onClick={e => e.stopPropagation()}>
          <div className="cancel-modal__title">Réservation annulée</div>
          <div className="cancel-modal__subtitle">{outcomeText}</div>
          <div className="cancel-modal__footer">
            <button
              type="button"
              className="cancel-modal__btn-confirm"
              onClick={() => onSuccess()}
            >
              Fermer
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="cancel-modal-overlay" onClick={onClose}>
      <div className="cancel-modal" onClick={e => e.stopPropagation()}>
        <div className="cancel-modal__title">Annuler la réservation</div>
        <div className="cancel-modal__subtitle">
          Dites-nous pourquoi vous souhaitez annuler afin de vous aider à l&apos;avenir.
        </div>

        {error && (
          <div style={{ background: "#fef2f2", border: "1.5px solid #fca5a5", borderRadius: 8, padding: "10px 14px", marginBottom: 14, fontSize: 13, color: "#b91c1c" }}>
            {error}
          </div>
        )}

        <label className="cancel-modal__label">Raison de l&apos;annulation *</label>
        <select
          className="cancel-modal__select"
          value={reason}
          onChange={e => setReason(e.target.value as ReasonKey)}
        >
          <option value="">Sélectionnez une raison</option>
          {REASONS.map(r => (
            <option key={r.value} value={r.value}>{r.label}</option>
          ))}
        </select>

        <label className="cancel-modal__label">Détails supplémentaires (optionnel)</label>
        <textarea
          className="cancel-modal__textarea"
          placeholder="Partagez plus de détails si vous le souhaitez..."
          value={note}
          onChange={e => setNote(e.target.value)}
          maxLength={500}
        />

        {showAlert && (
          <div className={`cancel-modal__alert cancel-modal__alert--${isCritical ? "critical" : "warning"}`}>
            <div className="alert-title">
              {isCritical
                ? "Attention — votre prise en charge est dans moins de 24h"
                : "Votre prise en charge est dans moins de 48h"}
            </div>

            {QUESTIONS.map(q => {
              const val = answers[q.key] as boolean | null;
              const noteVal = answers[q.noteKey] as string;
              return (
                <div key={q.key} className="cancel-modal__question">
                  <p>{q.text}</p>
                  <div className="cancel-modal__yn-row">
                    <button
                      type="button"
                      className={`cancel-modal__yn-btn${val === true ? " cancel-modal__yn-btn--active-yes" : ""}`}
                      onClick={() => setYN(q.key, true)}
                    >
                      Oui
                    </button>
                    <button
                      type="button"
                      className={`cancel-modal__yn-btn${val === false ? " cancel-modal__yn-btn--active-no" : ""}`}
                      onClick={() => setYN(q.key, false)}
                    >
                      Non
                    </button>
                  </div>
                  {val !== null && (
                    <textarea
                      className="cancel-modal__yn-note"
                      placeholder="Précisez si vous le souhaitez..."
                      value={noteVal}
                      onChange={e => setNoteVal(q.noteKey, e.target.value)}
                    />
                  )}
                </div>
              );
            })}
          </div>
        )}

        <div className="cancel-modal__footer">
          <button type="button" className="cancel-modal__btn-cancel" onClick={onClose} disabled={loading}>
            Retour
          </button>
          <button
            type="button"
            className="cancel-modal__btn-confirm"
            onClick={handleSubmit}
            disabled={!reason || loading}
          >
            {loading ? "Annulation..." : "Confirmer l&apos;annulation"}
          </button>
        </div>
      </div>
    </div>
  );
};

export default CancelReservationModal;
