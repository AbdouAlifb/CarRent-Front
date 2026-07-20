import fr from "../../../translations/fr.json";
import en from "../../../translations/en.json";

/**
 * The secure-payment block reads every string from the translation files, so a
 * missing key renders as blank text in production rather than throwing here.
 * Both locales must carry the full set — French is the default locale.
 */
const SECURE_PAYMENT_KEYS = [
  "title",
  "amountLabel",
  "holdTitle",
  "holdText",
  "releaseTitle",
  "releaseText",
  "secureTitle",
  "secureText",
  "acceptedCards",
  "poweredByStripe",
];

describe.each([
  ["fr", fr as any],
  ["en", en as any],
])("%s — bookingDetails.securePayment", (_locale, bundle) => {
  const block = bundle.bookingDetails.securePayment;

  it.each(SECURE_PAYMENT_KEYS)("has a non-empty %s", (key) => {
    expect(typeof block[key]).toBe("string");
    expect(block[key].trim().length).toBeGreaterThan(0);
  });

  it("has the pay-amount CTA with its {amount} placeholder", () => {
    const cta = bundle.bookingDetails.navigation.payAmount;
    expect(typeof cta).toBe("string");
    expect(cta).toContain("{amount}");
  });
});
