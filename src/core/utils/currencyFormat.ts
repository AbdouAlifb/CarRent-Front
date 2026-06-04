export type CurrencyCode = 'MAD' | 'EUR' | 'USD';

export const EXCHANGE_RATES: Record<CurrencyCode, number> = {
  MAD: 1,
  EUR: 0.0925,
  USD: 0.101,
};

const LOCALES: Record<CurrencyCode, string> = {
  MAD: 'fr-MA',
  EUR: 'fr-FR',
  USD: 'en-US',
};

export function formatPrice(madAmount: number, currency: CurrencyCode, decimals = 0): string {
  const converted = (madAmount || 0) * EXCHANGE_RATES[currency];
  return new Intl.NumberFormat(LOCALES[currency], {
    style: 'currency',
    currency,
    maximumFractionDigits: decimals,
  }).format(converted);
}
