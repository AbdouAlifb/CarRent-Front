import React, { useEffect, useMemo, useState } from "react";
import { loadStripe, Stripe } from "@stripe/stripe-js";
import {
  Elements,
  PaymentElement,
  useStripe,
  useElements,
} from "@stripe/react-stripe-js";
import axiosInstance from "../../core/services/axiosInstance";
import { formatAmount } from "../../core/utils/currencyFormat";
import {
  isPaymentComplete,
  vehiclePickupDateTime,
  refundPolicyPreview,
} from "./paymentFlow";
import "./payment-modal.css";

/**
 * PaymentModal — Airbnb-style online-payment popup.
 *
 * Vehicles: the client pays the platform's online share by card now — the whole
 * total under `onlinePaymentMode: 'full'` (the default), or just Cardnd's
 * commission under 'commission_only', with the balance in cash at the agency
 * (`amountOnSite`). The intent uses MANUAL capture:
 * confirming the card only places a HOLD (`requires_capture`); the money moves
 * when an agency accepts the reservation, and the hold is released if it is
 * declined. Activities: full total, captured immediately (`succeeded`).
 * Both statuses are terminal-success for this form — the backend /finalize
 * endpoint (idempotent, webhook-backstopped) drives the reservation forward.
 */

const mad = (n?: number) => formatAmount(Number(n || 0), "MAD");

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
  /** Amount actually charged online, in `amountCurrency` (payment.amount from the backend). */
  amountOnline?: number;
  /** Currency of `amountOnline` — 'MAD' | 'EUR' | 'USD' (payment.currency). Defaults to MAD. */
  amountCurrency?: string;
  /** Cash remainder due at the agency, in MAD. Omit (or undefined) for fully-online flows. */
  amountOnSite?: number;
  totalPrice?: number;
  startDate?: string;
  pickupTime?: string;
  carLabel?: string;
  /** True for vehicle manual-capture flows: shows the "charged on agency confirmation" note. */
  holdUntilConfirmation?: boolean;
  /** Custom cancellation note (e.g. activities, slot-based). Replaces the vehicle refund schedule. */
  policyText?: string;
}

const PayForm: React.FC<{
  paymentIntentId?: string;
  amountOnline?: number;
  amountCurrency?: string;
  holdUntilConfirmation?: boolean;
  onPaid: () => void;
}> = ({ paymentIntentId, amountOnline, amountCurrency, holdUntilConfirmation, onPaid }) => {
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
      // Declined/abandoned attempts keep the SAME PaymentIntent usable — the
      // client can retry in place (matches the mobile retry-same-intent flow).
      setError(stripeError.message || "Le paiement a échoué. Veuillez réessayer.");
      setSubmitting(false);
      return;
    }
    // Manual-capture intents (vehicles) land at `requires_capture` — that IS the
    // success outcome: the hold is placed and the backend diffuses the booking.
    // Auto-capture intents (activities) land at `succeeded`.
    if (paymentIntent && isPaymentComplete(paymentIntent.status)) {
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
        {submitting
          ? "Paiement en cours…"
          : `Payer ${formatAmount(Number(amountOnline || 0), amountCurrency || "MAD")}`}
      </button>
      {holdUntilConfirmation && (
        <div className="pm-hold-note">
          Votre carte est autorisée aujourd’hui — le débit n’a lieu qu’à la
          confirmation de votre réservation. Sans confirmation, aucun montant
          n’est prélevé.
        </div>
      )}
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
  amountCurrency,
  amountOnSite,
  totalPrice,
  startDate,
  pickupTime,
  carLabel,
  holdUntilConfirmation,
  policyText,
}) => {
  // Fully-online flow: nothing left to pay on site (activities always; vehicles
  // under onlinePaymentMode 'full'). The on-site row is hidden.
  const fullyOnline = amountOnSite == null || amountOnSite <= 0;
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

  // The refund schedule this booking is created under — computed exactly like
  // the backend policy engine (lead time = pickup − now at booking time).
  const policyLines = useMemo(() => {
    if (!startDate) return null;
    const pickup = vehiclePickupDateTime(startDate, pickupTime);
    return refundPolicyPreview(pickup);
  }, [startDate, pickupTime]);

  if (!open) return null;

  const chargedLabel = formatAmount(Number(amountOnline || 0), amountCurrency || "MAD");
  const chargedIsForeign = String(amountCurrency || "MAD").toUpperCase() !== "MAD";

  const policyLineText = (line: { tier: string; until?: Date }) => {
    const until = line.until
      ? ` jusqu’au ${fmtDay(line.until)}`
      : " jusqu’à la prise en charge";
    if (line.tier === "full") return `Annulation gratuite${until} — remboursement intégral.`;
    if (line.tier === "minus_commission")
      return `Remboursement hors frais de service${until}.`;
    return `Remboursement de 50 %${until}.`;
  };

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

          {/* Price split — amounts come from the backend PaymentIntent, never recomputed here. */}
          <div className="pm-section">
            {fullyOnline ? (
              <>
                <div className="pm-row pm-total">
                  <span>Total à payer</span>
                  <span>{chargedLabel}</span>
                </div>
                {chargedIsForeign && totalPrice != null && (
                  <div className="pm-row pm-muted">
                    <span>Valeur de la réservation</span>
                    <span>{mad(totalPrice)}</span>
                  </div>
                )}
              </>
            ) : (
              <>
                <div className="pm-row">
                  <span>À payer maintenant</span>
                  <strong>{chargedLabel}</strong>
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

          {/* Cancellation policy — custom note (activities) takes precedence over the vehicle schedule. */}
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
          ) : policyLines && (
            <div className="pm-policy">
              <div className="pm-policy-head">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                </svg>
                <span>Conditions d’annulation</span>
              </div>
              <ul className="pm-policy-list">
                {policyLines.map((line, i) => (
                  <li key={line.tier} className={i === 0 ? "pm-policy-free" : undefined}>
                    {policyLineText(line)}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {configError && <div className="pm-error">{configError}</div>}

          {stripePromise && elementsOptions ? (
            <Elements stripe={stripePromise} options={elementsOptions}>
              <PayForm
                paymentIntentId={paymentIntentId}
                amountOnline={amountOnline}
                amountCurrency={amountCurrency}
                holdUntilConfirmation={holdUntilConfirmation}
                onPaid={onPaid}
              />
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
