import React, { useEffect, useMemo, useState } from "react";
import { loadStripe, Stripe } from "@stripe/stripe-js";
import {
  Elements,
  PaymentElement,
  useStripe,
  useElements,
} from "@stripe/react-stripe-js";
import axiosInstance from "../../core/services/axiosInstance";
import "./payment-test.css";

/**
 * Standalone Stripe payment test page (Phase 2 step 1).
 *
 * NOT wired into the real booking flow yet — it lives on its own route so we
 * can prove the browser → Stripe Elements → backend → Stripe chain end to end
 * with test cards before touching reservation code.
 *
 * Flow:
 *   1. GET  /api/payments/config         → publishable key
 *   2. POST /api/payments/create-intent  → clientSecret for the amount
 *   3. <PaymentElement> collects the card, confirmPayment() charges it
 */

/** Inner form — only mounts once we have a clientSecret + Stripe loaded. */
const CheckoutForm: React.FC<{ amountMad: number; onSuccess: () => void }> = ({
  amountMad,
  onSuccess,
}) => {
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
      // Resolve inline for card payments; only redirect if the method requires it.
      redirect: "if_required",
      confirmParams: {
        return_url: window.location.origin + "/pages/payment-test",
      },
    });

    if (stripeError) {
      setError(stripeError.message || "Le paiement a échoué. Veuillez réessayer.");
      setSubmitting(false);
      return;
    }

    if (paymentIntent && paymentIntent.status === "succeeded") {
      onSuccess();
    } else {
      setError("Le paiement n'a pas abouti. Statut : " + paymentIntent?.status);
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
        {submitting ? "Paiement en cours…" : `Payer ${amountMad} MAD`}
      </button>
      <p className="payment-test-hint">
        {"Carte de test : 4242 4242 4242 4242 · n'importe quelle date future · CVC au choix"}
      </p>
    </form>
  );
};

const PaymentTest: React.FC = () => {
  const [stripePromise, setStripePromise] =
    useState<Promise<Stripe | null> | null>(null);
  const [configError, setConfigError] = useState<string | null>(null);

  const [amountMad, setAmountMad] = useState<number>(50);
  const [clientSecret, setClientSecret] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [succeeded, setSucceeded] = useState(false);

  // 1. Load the publishable key and boot Stripe.js once.
  useEffect(() => {
    axiosInstance
      .get("/api/payments/config")
      .then((res) => {
        const { configured, publishableKey } = res.data || {};
        if (!configured || !publishableKey) {
          setConfigError("Le paiement en ligne n'est pas configuré.");
          return;
        }
        setStripePromise(loadStripe(publishableKey));
      })
      .catch(() => setConfigError("Impossible de charger la configuration de paiement."));
  }, []);

  // 2. Create the PaymentIntent for the chosen amount.
  const startPayment = async () => {
    if (amountMad <= 0) {
      setCreateError("Le montant doit être supérieur à 0.");
      return;
    }
    setCreating(true);
    setCreateError(null);
    try {
      const res = await axiosInstance.post("/api/payments/create-intent", {
        amountMad,
        description: "Paiement test CARDND",
      });
      setClientSecret(res.data.clientSecret);
    } catch (err: any) {
      setCreateError(
        err?.response?.data?.detail || "Échec de la création du paiement."
      );
    } finally {
      setCreating(false);
    }
  };

  const elementsOptions = useMemo(
    () =>
      clientSecret
        ? { clientSecret, appearance: { theme: "stripe" as const } }
        : undefined,
    [clientSecret]
  );

  return (
    <div className="payment-test-page">
      <div className="container">
        <div className="payment-test-card">
          <h3 className="payment-test-title">Paiement en ligne — test</h3>

          {configError && <div className="payment-test-error">{configError}</div>}

          {succeeded ? (
            <div className="payment-test-success">
              <div className="payment-test-success-icon">✓</div>
              <h4>Paiement réussi</h4>
              <p>Votre paiement test de {amountMad} MAD a été accepté.</p>
            </div>
          ) : !clientSecret ? (
            // Step 1 — choose amount
            <div className="payment-test-amount">
              <label htmlFor="amountMad">Montant à payer (MAD)</label>
              <input
                id="amountMad"
                type="number"
                min={1}
                value={amountMad}
                onChange={(e) => setAmountMad(Number(e.target.value))}
                className="payment-test-input"
              />
              {createError && (
                <div className="payment-test-error">{createError}</div>
              )}
              <button
                type="button"
                className="payment-test-btn"
                onClick={startPayment}
                disabled={creating || !stripePromise}
              >
                {creating ? "Préparation…" : "Continuer vers le paiement"}
              </button>
            </div>
          ) : (
            // Step 2 — pay with the card form
            stripePromise &&
            elementsOptions && (
              <Elements stripe={stripePromise} options={elementsOptions}>
                <CheckoutForm
                  amountMad={amountMad}
                  onSuccess={() => setSucceeded(true)}
                />
              </Elements>
            )
          )}
        </div>
      </div>
    </div>
  );
};

export default PaymentTest;
