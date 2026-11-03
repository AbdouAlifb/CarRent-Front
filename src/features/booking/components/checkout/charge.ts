import type { Currency, Quote } from '@/services/domain';

interface Formats {
  /** MAD amount shown in the chosen currency (indicative rates). */
  money: (mad: number) => string;
  /** Amount already in `currency`, 2 decimals for EUR/USD. */
  charge: (amount: number, currency?: string) => string;
}

/**
 * What the card is charged today (PR-11, Decision 45). A server quote asked in EUR or USD carries the online charge
 * at Cardnd's rate (`Quote.converted`, the PaymentIntent's figure before any coupon): shown with 2 decimals. Without
 * it (MAD, a guest estimate, a failed conversion, or a quote still on the previous currency) the MAD amount is shown
 * in the chosen currency, as everywhere else. MAD stays the reference of every other line.
 */
export function todayCharge(quote: Quote, currency: Currency, f: Formats): string {
  const c = quote.converted;
  return c && c.currency === currency ? f.charge(c.payOnline, c.currency) : f.money(quote.payOnline);
}
