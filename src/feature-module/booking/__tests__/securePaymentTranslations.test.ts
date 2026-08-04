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

/**
 * The 'commission_only' disclosure. `description` carries the online/on-site
 * split; `loading` and `amountPending` cover the states where the commission
 * isn't known yet — the checkout shows one of those INSTEAD of an amount, so a
 * missing key would leave the client staring at a blank figure.
 */
describe.each([
  ["fr", fr as any],
  ["en", en as any],
])("%s — bookingDetails.partialNotice", (_locale, bundle) => {
  const block = bundle.bookingDetails.partialNotice;

  it.each(["title", "description", "loading", "amountPending"])(
    "has a non-empty %s",
    (key) => {
      expect(typeof block[key]).toBe("string");
      expect(block[key].trim().length).toBeGreaterThan(0);
    }
  );

  it("describes the split with both amount placeholders", () => {
    expect(block.description).toContain("{amount}");
    expect(block.description).toContain("{remaining}");
  });

  it("carries no {pct} placeholder — the percent model is dead", () => {
    // The backend has one dial, onlinePaymentConfig.mode; there is no percent to
    // interpolate, and the old string left a literal "{pct}%" on screen.
    expect(block.description).not.toContain("{pct}");
  });
});

/**
 * Strings introduced by the checkout redesign. The page renders these straight
 * into the payment panel, the sticky CTA and the car sheet, so a key missing
 * from either locale shows up as blank text (or a literal "undefined") exactly
 * where the client reads what they are about to be charged.
 */
describe.each([
  ["fr", fr as any],
  ["en", en as any],
])("%s — checkout redesign strings", (_locale, bundle) => {
  const bd = bundle.bookingDetails;

  it.each([
    "title",
    "totalLabel",
    "payNowTitle",
    "reserveNowTitle",
    "todayAmount",
    "calculating",
  ])("paymentPanel.%s is a non-empty string", (key) => {
    expect(typeof bd.paymentPanel[key]).toBe("string");
    expect(bd.paymentPanel[key].trim().length).toBeGreaterThan(0);
  });

  it("paymentPanel.todayAmount interpolates the amount", () => {
    expect(bd.paymentPanel.todayAmount).toContain("{amount}");
  });

  it.each([
    "dateAtTime",
    "untilDate",
    "untilPickup",
    "full",
    "minusCommission",
    "half",
    "freeCancelNote",
  ])("refundPolicy.%s is a non-empty string", (key) => {
    expect(typeof bd.refundPolicy[key]).toBe("string");
    expect(bd.refundPolicy[key].trim().length).toBeGreaterThan(0);
  });

  it("refundPolicy tiers all interpolate {until}", () => {
    // policyLineText builds every bullet by replacing {until} — a tier string
    // without it silently drops the deadline the refund actually depends on.
    expect(bd.refundPolicy.full).toContain("{until}");
    expect(bd.refundPolicy.minusCommission).toContain("{until}");
    expect(bd.refundPolicy.half).toContain("{until}");
  });

  it("refundPolicy date strings interpolate their parts", () => {
    expect(bd.refundPolicy.dateAtTime).toContain("{date}");
    expect(bd.refundPolicy.dateAtTime).toContain("{time}");
    expect(bd.refundPolicy.untilDate).toContain("{date}");
    expect(bd.refundPolicy.freeCancelNote).toContain("{date}");
  });

  it.each(["carDetails", "details"])("actions.%s is a non-empty string", (key) => {
    expect(typeof bd.actions[key]).toBe("string");
    expect(bd.actions[key].trim().length).toBeGreaterThan(0);
  });

  it.each(["viewFullPage", "fuel", "transmission", "seats", "pricePerDay"])(
    "carSheet.%s is a non-empty string",
    (key) => {
      expect(typeof bd.carSheet[key]).toBe("string");
      expect(bd.carSheet[key].trim().length).toBeGreaterThan(0);
    }
  );

  it("carSheet maps every backend enum value it may receive", () => {
    // Car.fuelType / Car.transmission enums (CarRent-back/models/car.js). An
    // unmapped value falls back to the raw string, so this is about locale
    // quality rather than a crash — but the fallback is English-looking.
    ["Diesel", "Essence", "Hybrid", "Electric"].forEach((v) =>
      expect(typeof bd.carSheet.fuelValues[v]).toBe("string")
    );
    ["Manual", "Automatic"].forEach((v) =>
      expect(typeof bd.carSheet.transmissionValues[v]).toBe("string")
    );
  });

  it("has the short return label for the two-column when/where card", () => {
    expect(typeof bd.locationTimeCard.returnShort).toBe("string");
    expect(bd.locationTimeCard.returnShort.trim().length).toBeGreaterThan(0);
  });
});

/**
 * Post-booking page strings. This page tells the client what they were charged
 * and that the voucher is still coming — a key missing from either locale would
 * blank out exactly the reassurance the page exists to give.
 */
describe.each([
  ["fr", fr as any],
  ["en", en as any],
])("%s — bookingSuccess", (_locale, bundle) => {
  const bs = bundle.bookingSuccess;

  const nonEmpty = (block: any, key: string) => {
    expect(typeof block[key]).toBe("string");
    expect(block[key].trim().length).toBeGreaterThan(0);
  };

  it.each(["rental", "payment"])("sections.%s", (k) => nonEmpty(bs.sections, k));

  it.each([
    "pickupDate", "returnDate", "duration", "days", "pickupPoint",
    "deliveryPoint", "pickupTime", "returnTime", "mainDriver", "timeNotSet",
  ])("facts.%s", (k) => nonEmpty(bs.facts, k));

  it.each(["viewBooking", "addToCalendar"])("actions.%s", (k) => nonEmpty(bs.actions, k));

  it.each([
    "rentalTotal", "authorised", "balanceOnPickup", "deposit",
    "documentsNote", "depositNote",
  ])("pay.%s", (k) => nonEmpty(bs.pay, k));

  it.each([
    "title", "subtitle", "badge", "explain", "validFor",
    "step1", "step2", "step3", "cancellation",
  ])("voucherPending.%s", (k) => nonEmpty(bs.voucherPending, k));

  it.each(["title", "body", "whatsapp", "whatsappMessage"])(
    "help.%s", (k) => nonEmpty(bs.help, k)
  );

  it.each([
    "title", "close", "vehicle", "model", "city", "rentalType", "selfPickup",
    "delivery", "when", "returnPlace", "driver", "email", "phone", "allBookings",
  ])("sheet.%s", (k) => nonEmpty(bs.sheet, k));

  it.each(["title", "body", "goHome", "stay"])("exit.%s", (k) => nonEmpty(bs.exit, k));

  it.each(["eventTitle", "eventDescription"])("calendar.%s", (k) => nonEmpty(bs.calendar, k));

  it("keeps every placeholder the page interpolates", () => {
    expect(bs.facts.days).toContain("{count}");
    expect(bs.calendar.eventTitle).toContain("{car}");
    expect(bs.calendar.eventDescription).toContain("{reference}");
    expect(bs.calendar.eventDescription).toContain("{support}");
    expect(bs.voucherPending.validFor).toContain("{date}");
    expect(bs.voucherPending.validFor).toContain("{time}");
    expect(bs.help.whatsappMessage).toContain("{reference}");
  });

  it("never claims the booking is confirmed — no agency has accepted yet", () => {
    // The card is only PRE-AUTHORISED at this point and the voucher does not
    // exist; promising a confirmation here is the copy bug this page was
    // rewritten to remove.
    const banned = /\bconfirm(ée|ed)\b/i;
    expect(banned.test(bs.confirmation)).toBe(false);
    expect(banned.test(bs.voucherPending.badge)).toBe(false);
  });
});
