export type CurrencyCode = 'MAD' | 'EUR' | 'USD';

const LOCALES: Record<CurrencyCode, string> = {
  MAD: 'fr-MA',
  EUR: 'fr-FR',
  USD: 'en-US',
};

/** Round to 2 decimal places — matches the backend's round2. */
const round2 = (n: number) => Math.round(n * 100) / 100;

const isValidRate = (rate: number | null | undefined): rate is number =>
  rate != null && Number.isFinite(rate) && rate > 0;

/**
 * Convert a MAD amount to the target currency using the backend effective rate
 * (GET /api/currency/rates — the Cardnd FX margin is already baked into it).
 * MAD, or a missing/invalid rate, returns the MAD amount unchanged so callers
 * can fall back to MAD display without ever rendering NaN.
 */
export function convertMad(
  madAmount: number,
  currency: CurrencyCode,
  rate: number | null | undefined
): number {
  const m = Number(madAmount) || 0;
  if (currency === 'MAD' || !isValidRate(rate)) return m;
  return round2(m * rate);
}

/**
 * Format an ALREADY-CONVERTED amount in its currency.
 * MAD → whole dirhams; EUR/USD → 2 decimals (Stripe charges are 2-dp).
 * Accepts lowercase codes ('eur') as Stripe/backend hand them back.
 */
export function formatAmount(amount: number, currency: string): string {
  const c = String(currency || 'MAD').toUpperCase() as CurrencyCode;
  const code: CurrencyCode = LOCALES[c] ? c : 'MAD';
  return new Intl.NumberFormat(LOCALES[code], {
    style: 'currency',
    currency: code,
    maximumFractionDigits: code === 'MAD' ? 0 : 2,
    minimumFractionDigits: code === 'MAD' ? 0 : 2,
  }).format(Number(amount) || 0);
}

/**
 * Format a MAD amount in the target currency using the live effective rate.
 * Safety guarantee: if currency ≠ MAD and the rate is missing or invalid, the
 * amount is shown in MAD — display never diverges from what can be charged.
 */
export function formatPrice(
  madAmount: number,
  currency: CurrencyCode,
  rate: number | null | undefined
): string {
  if (currency !== 'MAD' && !isValidRate(rate)) {
    return formatAmount(madAmount, 'MAD');
  }
  return formatAmount(convertMad(madAmount, currency, rate), currency);
}
