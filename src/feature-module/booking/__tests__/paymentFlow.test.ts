import {
  isPaymentComplete,
  computeOnlineSplit,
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

describe("computeOnlineSplit", () => {
  it("charges the full total at 100%", () => {
    expect(computeOnlineSplit(3000, 100)).toEqual({
      onlineMad: 3000,
      onSiteMad: 0,
      percent: 100,
    });
  });
  it("rounds like the backend (Math.round of total × pct / 100)", () => {
    // 30% of 3333 = 999.9 → 1000 online, 2333 on site
    expect(computeOnlineSplit(3333, 30)).toEqual({
      onlineMad: 1000,
      onSiteMad: 2333,
      percent: 30,
    });
  });
  it("falls back to 100% on invalid percent", () => {
    expect(computeOnlineSplit(500, 0).percent).toBe(100);
    expect(computeOnlineSplit(500, 101).percent).toBe(100);
    expect(computeOnlineSplit(500, NaN).percent).toBe(100);
    expect(computeOnlineSplit(500, undefined).onlineMad).toBe(500);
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
