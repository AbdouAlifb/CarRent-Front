/**
 * The facts of the « Vous venez de France ou d’Europe ? » block (Decision 128), from live data only: the city's online
 * cars (cheapest daily price, typical deposit) and the platform config (payment mode, minimum length, the rate the card
 * is charged at). Nothing is invented: a fact without its data is left out. Pure, so the prerender and the browser's
 * first render compute the same figures (hydration).
 */
import { formatMoney } from '@/lib/format';
import type { Locale } from '@/i18n';
import type { PaymentMode, PlatformConfig, VehicleSummary } from '@/services/domain';

export interface TravellerFacts {
  /** Cheapest daily price, in MAD («320 MAD»). */
  fromMad: string | null;
  /** The same in euros at the charge rate («≈ 29 €»); null without a usable EUR rate. */
  fromEur: string | null;
  /** Platform minimum rental length; null when 1 day or unknown. */
  minDays: number | null;
  paymentMode: PaymentMode | null;
  /** Median deposit of the city's cars, in MAD; null without one. */
  depositMad: string | null;
  depositEur: string | null;
}

const median = (xs: number[]): number | null => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  const hi = s[mid] ?? 0;
  return s.length % 2 ? hi : Math.round(((s[mid - 1] ?? hi) + hi) / 2);
};

/** A typical deposit reads better rounded to the hundred (4 950 → 5 000). */
const roundHundred = (n: number) => Math.round(n / 100) * 100;

export function travellerFacts(
  cars: readonly VehicleSummary[] | undefined,
  config: PlatformConfig | undefined,
  locale: Locale,
): TravellerFacts {
  const rates = config?.rates;
  const eurRate = rates?.EUR;
  const usableEur = typeof eurRate === 'number' && Number.isFinite(eurRate) && eurRate > 0;
  const mad = (n: number) => formatMoney(n, 'MAD', { MAD: 1, EUR: null, USD: null }, locale);
  const eur = (n: number) =>
    usableEur ? `≈ ${formatMoney(n, 'EUR', { MAD: 1, EUR: eurRate, USD: null }, locale)}` : null;

  const prices = (cars ?? []).map((c) => c.pricePerDay).filter((p) => Number.isFinite(p) && p > 0);
  const from = prices.length ? Math.min(...prices) : null;
  const deposits = (cars ?? []).map((c) => c.deposit).filter((d) => Number.isFinite(d) && d > 0);
  const dep = median(deposits);
  const deposit = dep === null ? null : roundHundred(dep);
  const minDays = config?.minRentalDays && config.minRentalDays > 1 ? config.minRentalDays : null;

  return {
    fromMad: from === null ? null : mad(from),
    fromEur: from === null ? null : eur(from),
    minDays,
    paymentMode: config?.paymentMode ?? null,
    depositMad: deposit === null ? null : mad(deposit),
    depositEur: deposit === null ? null : eur(deposit),
  };
}
