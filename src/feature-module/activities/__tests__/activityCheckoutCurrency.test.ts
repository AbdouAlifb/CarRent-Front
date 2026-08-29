import * as fs from "fs";
import * as path from "path";

/**
 * The activity checkout must charge in the currency it displays.
 *
 * Until 2026-08-27 activities were MAD-only on the backend while this page priced
 * everything through `fmtPrice` — a EUR client read a euro summary and their card was
 * billed dirhams. The two halves of the fix are easy to half-apply, and neither half
 * throws when it is missing: the page still works, it just charges the wrong currency.
 * So both are asserted at the source level, the same way the "600,00 € MAD" guard is.
 *
 * 1. `currency` must be SENT on create (otherwise the backend defaults to MAD).
 * 2. The popup must be handed the SERVER-quoted amount + currency (otherwise it shows
 *    the MAD total under a euro checkout, which is exactly the bug that was reported).
 */
const DIR = path.resolve(__dirname, "..");
const checkout = fs.readFileSync(path.join(DIR, "ActivityBookingCheckout.tsx"), "utf8");

describe("activity checkout currency wiring", () => {
  it("sends the effective currency when creating the reservation", () => {
    expect(checkout).toMatch(/currency:\s*effectiveCurrency/);
  });

  it("uses effectiveCurrency, not the raw selection (MAD fallback when rates are down)", () => {
    expect(checkout).toMatch(/const\s*\{[^}]*effectiveCurrency[^}]*\}\s*=\s*useCurrency\(\)/);
  });

  it("hands the payment popup the server-quoted amount and its currency", () => {
    expect(checkout).toMatch(/amountOnline=\{paymentModal\.amount\s*\?\?\s*totalPrice\s*\?\?\s*0\}/);
    expect(checkout).toMatch(/amountCurrency=\{paymentModal\.amountCurrency\}/);
  });

  it("never passes the raw MAD total as the online amount again", () => {
    expect(checkout).not.toMatch(/amountOnline=\{totalPrice\}/);
  });
});
