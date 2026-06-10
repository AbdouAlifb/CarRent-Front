import React, { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate, Link } from "react-router-dom";
import { loadStripe, Stripe } from "@stripe/stripe-js";
import {
  Elements,
  PaymentElement,
  useStripe,
  useElements,
} from "@stripe/react-stripe-js";
import axiosInstance from "../../core/services/axiosInstance";
import { all_routes } from "../router/all_routes";
import "./payment-test.css";

/**
 * Online payment step for a vehicle reservation.
 *
 * The client pays the COMMISSION (platformFee) online here; the rest of the
 * total is settled in cash at the agency. We arrive with a clientSecret created
 * by the backend at reservation creation (status 'awaiting_payment'). On success
 * the backend finalizes the reservation and sends it straight to diffusion.
 */

const mad = (n?: number) =>
  new Intl.NumberFormat("fr-MA", { style: "currency", currency: "MAD" }).format(
    Number(n || 0)
  );

interface PaymentNavState {
  clientSecret?: string;
  paymentIntentId?: string;
  reservationId?: string;
  amountOnline?: number;
  amountOnSite?: number;
  totalPrice?: number;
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
      confirmParams: {
        return_url: window.location.origin + all_routes.bookingSuccess,
      },
    });

    if (stripeError) {
      setError(stripeError.message || "Le paiement a échoué. Veuillez réessayer.");
      setSubmitting(false);
      return;
    }

    if (paymentIntent && paymentIntent.status === "succeeded") {
      // Tell our backend to finalize (authoritative re-check against Stripe).
      try {
        await axiosInstance.post("/api/payments/finalize", {
          paymentIntentId: paymentIntent.id || paymentIntentId,
        });
      } catch {
        // The webhook is the backstop — proceed to success either way.
      }
      onPaid();
    } else {
      setError(
        "Le paiement n'a pas abouti. Statut : " + (paymentIntent?.status || "inconnu")
      );
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="payment-test-form">
      <PaymentElement />
      {error && <div className="payment-test-error">{error}</div>}
      <button
        type="submit"
        className="payment-test-btn"
        disabled={!stripe || submitting}
      >
        {submitting ? "Paiement en cours…" : `Payer ${mad(amountOnline)} en ligne`}
      </button>
    </form>
  );
};

const BookingPayment: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const state = (location.state || {}) as PaymentNavState;

  const [stripePromise, setStripePromise] =
    useState<Promise<Stripe | null> | null>(null);
  const [configError, setConfigError] = useState<string | null>(null);

  useEffect(() => {
    if (!state.clientSecret) return;
    axiosInstance
      .get("/api/payments/config")
      .then((res) => {
        const { configured, publishableKey } = res.data || {};
        if (!configured || !publishableKey) {
          setConfigError("Le paiement en ligne n'est pas disponible pour le moment.");
          return;
        }
        setStripePromise(loadStripe(publishableKey));
      })
      .catch(() =>
        setConfigError("Impossible de charger le module de paiement.")
      );
  }, [state.clientSecret]);

  const elementsOptions = useMemo(
    () =>
      state.clientSecret
        ? { clientSecret: state.clientSecret, appearance: { theme: "stripe" as const } }
        : undefined,
    [state.clientSecret]
  );

  // Arrived without a payment session (e.g. page refresh) — guide back.
  if (!state.clientSecret) {
    return (
      <div className="payment-test-page">
        <div className="container">
          <div className="payment-test-card">
            <h3 className="payment-test-title">Session de paiement expirée</h3>
            <p className="payment-test-hint">
              Veuillez recommencer votre réservation pour effectuer le paiement.
            </p>
            <Link to={all_routes.listingGrid} className="payment-test-btn payment-test-btn-link">
              Retour aux véhicules
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="payment-test-page">
      <div className="container">
        <div className="payment-test-card">
          <h3 className="payment-test-title">Paiement en ligne</h3>

          <div className="payment-test-breakdown">
            <div className="payment-test-row">
              <span>À payer en ligne maintenant</span>
              <strong>{mad(state.amountOnline)}</strong>
            </div>
            <div className="payment-test-row muted">
              <span>{"À régler à l'agence sur place"}</span>
              <span>{mad(state.amountOnSite)}</span>
            </div>
            <div className="payment-test-row total">
              <span>Total de la réservation</span>
              <span>{mad(state.totalPrice)}</span>
            </div>
          </div>

          {configError && <div className="payment-test-error">{configError}</div>}

          {stripePromise && elementsOptions && (
            <Elements stripe={stripePromise} options={elementsOptions}>
              <PayForm
                paymentIntentId={state.paymentIntentId}
                amountOnline={state.amountOnline}
                onPaid={() => navigate(all_routes.bookingSuccess)}
              />
            </Elements>
          )}

          <p className="payment-test-hint">
            {"Carte de test : 4242 4242 4242 4242 · date future · CVC au choix"}
          </p>
        </div>
      </div>
    </div>
  );
};

export default BookingPayment;
