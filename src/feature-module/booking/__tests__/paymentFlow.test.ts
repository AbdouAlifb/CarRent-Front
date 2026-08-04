import {
  isPaymentComplete,
  computeOnlineSplit,
  normalizeOnlinePaymentMode,
  previewPlatformFee,
  onSiteRemainderMad,
  vehiclePickupDateTime,
  refundPolicyPreview,
  CASH_ON_DELIVERY_ENABLED,
  defaultPaymentType,
  resolvePaymentMethod,
  isOnlineCheckout,
} from "../paymentFlow";

describe("cash on delivery kill switch (web checkout)", () => {
  it("is off — the storefront checkout is online-only", () => {
    expect(CASH_ON_DELIVERY_ENABLED).toBe(false);
  });

  it("starts the checkout on the card option", () => {
    expect(defaultPaymentType()).toBe("card");
  });

  it("always POSTs online_payment, even from a stale 'cash' state", () => {
    expect(resolvePaymentMethod("card")).toBe("online_payment");
    expect(resolvePaymentMethod("cash")).toBe("online_payment");
    // Anything unexpected must still be treated as online, never as cash.
    expect(resolvePaymentMethod("")).toBe("online_payment");
  });

  it("routes every booking down the Stripe branch", () => {
    expect(isOnlineCheckout("card")).toBe(true);
    expect(isOnlineCheckout("cash")).toBe(true);
  });
});

describe("isPaymentComplete", () => {
  it("accepts succeeded (auto-capture: activities)", () => {
    expect(isPaymentComplete("succeeded")).toBe(true);
  });
  it("accepts requires_capture (manual-capture hold: vehicles)", () => {
    expect(isPaymentComplete("requires_capture")).toBe(true);
  });
  it("rejects everything else", () => {
    expect(isPaymentComplete("requires_payment_method")).toBe(false);
    expect(isPaymentComplete("processing")).toBe(false);
    expect(isPaymentComplete("canceled")).toBe(false);
    expect(isPaymentComplete(undefined)).toBe(false);
    expect(isPaymentComplete(null)).toBe(false);
  });
});

describe("normalizeOnlinePaymentMode", () => {
  it("only the explicit backend string means commission_only", () => {
    expect(normalizeOnlinePaymentMode("commission_only")).toBe("commission_only");
    expect(normalizeOnlinePaymentMode("full")).toBe("full");
  });
  it("defaults to full — mirrors the backend default and its own fallback", () => {
    // The old bug: reading a field the API never returns. Whatever comes back,
    // an unknown value must mean "full total", never a made-up partial split.
    expect(normalizeOnlinePaymentMode(undefined)).toBe("full");
    expect(normalizeOnlinePaymentMode(null)).toBe("full");
    expect(normalizeOnlinePaymentMode(100)).toBe("full");
    expect(normalizeOnlinePaymentMode("COMMISSION_ONLY")).toBe("full");
  });
});

describe("computeOnlineSplit", () => {
  it("charges the whole total in 'full' mode", () => {
    expect(computeOnlineSplit(3000, "full")).toEqual({
      onlineMad: 3000,
      onSiteMad: 0,
      mode: "full",
    });
  });

  it("charges the commission in 'commission_only', rest on site", () => {
    expect(computeOnlineSplit(3000, "commission_only", 391)).toEqual({
      onlineMad: 391,
      onSiteMad: 2609,
      mode: "commission_only",
    });
  });

  it("rounds the fee to whole dirhams like createIntentForReservation", () => {
    // Math.round(390.6) = 391 → 3333 − 391 = 2942 on site
    expect(computeOnlineSplit(3333, "commission_only", 390.6)).toEqual({
      onlineMad: 391,
      onSiteMad: 2942,
      mode: "commission_only",
    });
  });

  it("ignores the fee entirely in 'full' mode", () => {
    expect(computeOnlineSplit(3000, "full", 391).onlineMad).toBe(3000);
  });

  it("falls back to the full total when the fee is unknown", () => {
    // Safe direction: the backend then charges LESS than announced, never more.
    expect(computeOnlineSplit(3000, "commission_only", null)).toEqual({
      onlineMad: 3000,
      onSiteMad: 0,
      mode: "full",
    });
    expect(computeOnlineSplit(3000, "commission_only", NaN).onlineMad).toBe(3000);
    expect(computeOnlineSplit(3000, undefined).onlineMad).toBe(3000);
  });

  it("never charges more than the total, nor less than zero", () => {
    expect(computeOnlineSplit(300, "commission_only", 9999).onlineMad).toBe(300);
    expect(computeOnlineSplit(300, "commission_only", -50)).toEqual({
      onlineMad: 0,
      onSiteMad: 300,
      mode: "commission_only",
    });
  });
});

describe("previewPlatformFee (mirrors splitReservationCommission)", () => {
  // 3000 total = 2609 agency net (+ delivery) + 391 Cardnd commission
  const quote = { totalPrice: 3000, platformFee: 391, agencyRevenue: 2609 };

  it("returns the quoted fee unchanged when no coupon moved the total", () => {
    expect(previewPlatformFee(3000, quote)).toBe(391);
  });

  it("takes the coupon discount out of the commission, not the agency's cut", () => {
    // A 200 MAD discount leaves agencyRevenue at 2609 → fee 191.
    expect(previewPlatformFee(2800, quote)).toBe(191);
  });

  it("ceils the total like the backend before splitting", () => {
    expect(previewPlatformFee(2800.2, quote)).toBe(192);
  });

  it("floors at zero when a discount eats past the commission", () => {
    expect(previewPlatformFee(2000, quote)).toBe(0);
  });

  it("returns null on an unusable quote — caller must withhold the amount", () => {
    expect(previewPlatformFee(3000, null)).toBeNull();
    expect(previewPlatformFee(3000, undefined)).toBeNull();
    expect(previewPlatformFee(3000, {} as any)).toBeNull();
    // Number(null) is 0 — must NOT read as a valid agency cut of zero.
    expect(previewPlatformFee(3000, { agencyRevenue: null } as any)).toBeNull();
    expect(previewPlatformFee(NaN, quote)).toBeNull();
  });
});

describe("onSiteRemainderMad", () => {
  it("is the total minus the MAD-equivalent charged online", () => {
    expect(
      onSiteRemainderMad({ totalPrice: 3000, payment: { chargedPortionMad: 391 } })
    ).toBe(2609);
  });

  it("is 0 when the full total was charged", () => {
    expect(
      onSiteRemainderMad({ totalPrice: 3000, payment: { chargedPortionMad: 3000 } })
    ).toBe(0);
  });

  it("is 0 (fully online) when the field is missing — legacy shape", () => {
    expect(onSiteRemainderMad({ totalPrice: 3000 })).toBe(0);
    expect(onSiteRemainderMad({ totalPrice: 3000, payment: {} })).toBe(0);
    // Number(null) is 0 — must NOT report the whole total as owed in cash.
    expect(
      onSiteRemainderMad({ totalPrice: 3000, payment: { chargedPortionMad: null } })
    ).toBe(0);
    expect(onSiteRemainderMad(null)).toBe(0);
  });
});

describe("vehiclePickupDateTime", () => {
  it("combines the UTC date with the pickup time (backend parity)", () => {
    const d = vehiclePickupDateTime("2026-08-10", "09:30");
    expect(d.toISOString()).toBe("2026-08-10T09:30:00.000Z");
  });
  it("defaults to 12:00", () => {
    expect(vehiclePickupDateTime("2026-08-10").toISOString()).toBe(
      "2026-08-10T12:00:00.000Z"
    );
  });
});

describe("refundPolicyPreview (mirrors cancellationPolicyService.evaluateVehicle)", () => {
  const pickup = new Date("2026-08-10T10:00:00Z");
  const H = 3600 * 1000;

  it("lead ≤ 2 days → full refund until pickup", () => {
    const now = new Date(pickup.getTime() - 40 * H); // ~1.7 days
    expect(refundPolicyPreview(pickup, now)).toEqual([{ tier: "full" }]);
  });

  it("lead 3–4 days → full until −48h, then minus commission", () => {
    const now = new Date(pickup.getTime() - 3.5 * 24 * H);
    const lines = refundPolicyPreview(pickup, now);
    expect(lines).toHaveLength(2);
    expect(lines[0]).toEqual({
      tier: "full",
      until: new Date(pickup.getTime() - 48 * H),
    });
    expect(lines[1]).toEqual({ tier: "minus_commission" });
  });

  it("lead > 4 days → full / minus commission / half tiers", () => {
    const now = new Date(pickup.getTime() - 10 * 24 * H);
    const lines = refundPolicyPreview(pickup, now);
    expect(lines).toEqual([
      { tier: "full", until: new Date(pickup.getTime() - 48 * H) },
      { tier: "minus_commission", until: new Date(pickup.getTime() - 24 * H) },
      { tier: "half" },
    ]);
  });
});
