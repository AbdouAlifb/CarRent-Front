/**
 * Stripe.js, loaded on demand (the `pure` entry: nothing is fetched until a card step opens) and memoised
 * per publishable key (PAY-09). A load that fails or hangs resolves to `null` and is forgotten, so a retry
 * fetches again.
 */
import type { Stripe } from '@stripe/stripe-js';
import { loadStripe } from '@stripe/stripe-js/pure';

const cache = new Map<string, Promise<Stripe | null>>();
const TIMEOUT_MS = 15_000;

export function loadStripeOnce(publishableKey: string): Promise<Stripe | null> {
  const hit = cache.get(publishableKey);
  if (hit) return hit;
  const timeout = new Promise<null>((resolve) => setTimeout(() => resolve(null), TIMEOUT_MS));
  const p = Promise.race([loadStripe(publishableKey, { locale: 'fr' }), timeout]).catch(() => null);
  cache.set(publishableKey, p);
  void p.then((s) => {
    if (!s) cache.delete(publishableKey);
  });
  return p;
}
