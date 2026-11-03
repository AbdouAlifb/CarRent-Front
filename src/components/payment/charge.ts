/**
 * The amount Stripe pre-authorises, in the currency of the intent (Decision 9). Moved to `lib/format` in P12
 * (it follows the language like every other amount); kept here so existing imports keep working.
 */
export { formatCharge } from '@/lib/format';
