import React, { useEffect, useMemo, useState } from "react";
import { loadStripe, Stripe } from "@stripe/stripe-js";
import {
  Elements,
  PaymentElement,
  useStripe,
  useElements,
} from "@stripe/react-stripe-js";
import axiosInstance from "../../core/services/axiosInstance";
import "./payment-modal.css";

/**
 * PaymentModal — Airbnb-style online-payment popup.
 *
 * The client pays the booking deposit/commission online now; the rest is settled
 * in cash at the agency. Shows a clear price split + the cancellation policy
 * (full refund > 48h before pickup, 50% within 24–48h, none under 24h) so the
 * client knows the terms before paying. On success the backend finalises the
 * reservation (straight to diffusion).
 */

const mad = (n?: number) =>
  new Intl.NumberFormat("fr-MA", { style: "currency", currency: "MAD" }).format(
    Number(n || 0)
  );

const fmtDay = (d: Date) =>
  d.toLocaleDateString("fr-MA", { day: "2-digit", month: "long", year: "numeric" });

let _stripePromise: Promise<Stripe | null> | null = null;
const getStripe = (pk: string) => (_stripePromise ||= loadStripe(pk));

export interface PaymentModalProps {
  open: boolean;
  onClose: () => void;
  onPaid: () => void;
  clientSecret?: string;
  paymentIntentId?: string;
  amountOnline?: number;
  /** Omit (or undefined) for fully-online flows (e.g. activities) — hides the on-site row. */
  amountOnSite?: number;
  totalPrice?: number;
  startDate?: string;
  pickupTime?: string;
  carLabel?: string;
  /** Custom cancellation note (e.g. activities, slot-based). Replaces the vehicle pickup-window policy. */
  policyText?: string;
}

const PayForm: React.FC<{
  paymentIntentId?: string;
  amountOnline?: number;
  onPaid: () => void;
}> = ({ paymentIntentId, amountOnline, onPaid }) => {
  const stripe = useStripe();
  const elements = useElements();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stripe || !elements) return;
    setSubmitting(true);
    setError(null);

    const { error: stripeError, paymentIntent } = await stripe.confirmPayment({
      elements,
      redirect: "if_required",
      confirmParams: { return_url: window.location.href },
    });

    if (stripeError) {
      setError(stripeError.message || "Le paiement a échoué. Veuillez réessayer.");
      setSubmitting(false);
      return;
    }
    if (paymentIntent && paymentIntent.status === "succeeded") {
      try {
        await axiosInstance.post("/api/payments/finalize", {
          paymentIntentId: paymentIntent.id || paymentIntentId,
        });
      } catch {
        /* webhook is the backstop */
      }
      onPaid();
    } else {
      setError("Le paiement n'a pas abouti. Statut : " + (paymentIntent?.status || "inconnu"));
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="pm-form">
      <PaymentElement />
      {error && <div className="pm-error">{error}</div>}
      <button type="submit" className="pm-pay-btn" disabled={!stripe || submitting}>
        {submitting ? "Paiement en cours…" : `Payer ${mad(amountOnline)}`}
      </button>
    </form>
  );
};

const PaymentModal: React.FC<PaymentModalProps> = ({
  open,
  onClose,
  onPaid,
  clientSecret,
  paymentIntentId,
  amountOnline,
  amountOnSite,
  totalPrice,
  startDate,
  pickupTime,
  carLabel,
  policyText,
}) => {
  // Fully-online flow (activities): client pays the whole total now, nothing on site.
  const fullyOnline = amountOnSite == null;
  const [stripePromise, setStripePromise] =
    useState<Promise<Stripe | null> | null>(null);
  const [configError, setConfigError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !clientSecret) return;
    let cancelled = false;
    axiosInstance
      .get("/api/payments/config")
      .then((res) => {
        if (cancelled) return;
        const { configured, publishableKey } = res.data || {};
        if (!configured || !publishableKey) {
          setConfigError("Le paiement en ligne n'est pas disponible pour le moment.");
          return;
        }
        setStripePromise(getStripe(publishableKey));
      })
      .catch(() => !cancelled && setConfigError("Impossible de charger le module de paiement."));
    return () => {
      cancelled = true;
    };
  }, [open, clientSecret]);

  const elementsOptions = useMemo(
    () =>
      clientSecret
        ? { clientSecret, appearance: { theme: "stripe" as const } }
        : undefined,
    [clientSecret]
  );

  // Cancellation policy dates (mirror backend 'moderate': 48h / 24h before pickup).
  const policy = useMemo(() => {
    if (!startDate) return null;
    const d = new Date(startDate);
    const [h, m] = String(pickupTime || "12:00").split(":").map(Number);
    const pickup = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), h || 0, m || 0));
    return {
      fullUntil: new Date(pickup.getTime() - 48 * 3600 * 1000),
      partialUntil: new Date(pickup.getTime() - 24 * 3600 * 1000),
    };
  }, [startDate, pickupTime]);

  if (!open) return null;

  return (
    <div className="pm-overlay" role="dialog" aria-modal="true">
      <div className="pm-card">
        <div className="pm-header">
          <h5 className="pm-title">Confirmer et payer</h5>
          <button type="button" className="pm-close" onClick={onClose} aria-label="Fermer">
            ×
          </button>
        </div>

        <div className="pm-body">
          {carLabel ? <div className="pm-car">{carLabel}</div> : null}

          {/* Price split */}
          <div className="pm-section">
            {fullyOnline ? (
              <div className="pm-row pm-total">
                <span>Total à payer</span>
                <span>{mad(amountOnline ?? totalPrice)}</span>
              </div>
            ) : (
              <>
                <div className="pm-row">
                  <span>À payer maintenant</span>
                  <strong>{mad(amountOnline)}</strong>
                </div>
                <div className="pm-row pm-muted">
                  <span>À régler à l’agence (sur place)</span>
                  <span>{mad(amountOnSite)}</span>
                </div>
                <div className="pm-divider" />
                <div className="pm-row pm-total">
                  <span>Total</span>
                  <span>{mad(totalPrice)}</span>
                </div>
              </>
            )}
          </div>

          {/* Cancellation policy — custom note (activities) takes precedence over the vehicle window. */}
          {policyText ? (
            <div className="pm-policy">
              <div className="pm-policy-head">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                </svg>
                <span>Conditions d’annulation</span>
              </div>
              <ul className="pm-policy-list">
                <li className="pm-policy-free">{policyText}</li>
              </ul>
            </div>
          ) : policy && (
            <div className="pm-policy">
              <div className="pm-policy-head">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                </svg>
                <span>Conditions d’annulation</span>
              </div>
              <ul className="pm-policy-list">
                <li className="pm-policy-free">
                  Annulation gratuite jusqu’au <strong>{fmtDay(policy.fullUntil)}</strong> — remboursement intégral.
                </li>
                <li>
                  Remboursement de 50 % jusqu’au <strong>{fmtDay(policy.partialUntil)}</strong>.
                </li>
                <li className="pm-muted">Non remboursable après cette date.</li>
              </ul>
            </div>
          )}

          {configError && <div className="pm-error">{configError}</div>}

          {stripePromise && elementsOptions ? (
            <Elements stripe={stripePromise} options={elementsOptions}>
              <PayForm paymentIntentId={paymentIntentId} amountOnline={amountOnline} onPaid={onPaid} />
            </Elements>
          ) : (
            !configError && <div className="pm-loading">Chargement du paiement…</div>
          )}

          <div className="pm-secure">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
              <path d="M7 11V7a5 5 0 0 1 10 0v4" />
            </svg>
            Paiement sécurisé · propulsé par Stripe
          </div>
        </div>
      </div>
    </div>
  );
};

export default PaymentModal;
