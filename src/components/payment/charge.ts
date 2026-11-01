/**
 * The amount Stripe pre-authorises, in the currency of the intent (Decision 9): EUR and USD with 2 decimals,
 * MAD whole unless the server amount has cents (a coupon discount can give some).
 */
const NNBSP = '\u202F';
const NBSP = '\u00A0';

export function formatCharge(amount: number, currency: string = 'MAD'): string {
  const cur = currency.toUpperCase();
  const cents = Math.round(amount * 100);
  const decimals = cur === 'MAD' && cents % 100 === 0 ? 0 : 2;
  const [int = '0', dec] = (cents / 100).toFixed(decimals).split('.');
  const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, NNBSP);
  const value = dec ? `${grouped},${dec}` : grouped;
  if (cur === 'EUR') return `${value}${NBSP}€`;
  if (cur === 'USD') return `${value}${NBSP}$`;
  return `${value}${NBSP}${cur}`;
}
