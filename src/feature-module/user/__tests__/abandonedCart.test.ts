import { isCartReservation, canResumeCart, resumeErrorKey, CART_STATUSES } from "../abandonedCart";
import fr from "../../../translations/fr.json";
import en from "../../../translations/en.json";

const DAY = 24 * 3600 * 1000;
const inDays = (n: number) => new Date(Date.now() + n * DAY).toISOString();

describe("isCartReservation", () => {
  it("recognises the two unfinished-checkout statuses", () => {
    expect(isCartReservation({ status: "abandoned" })).toBe(true);
    expect(isCartReservation({ status: "awaiting_payment" })).toBe(true);
  });

  it("never treats a real booking as a cart", () => {
    ["confirmed", "completed", "cancelled", "declined", "failed", "broadcast", "pending_validation"].forEach(
      (status) => expect(isCartReservation({ status })).toBe(false)
    );
  });

  it("leaves activities out — they have their own payment lifecycle and cancel endpoint", () => {
    expect(isCartReservation({ status: "awaiting_payment", supplyType: "activity" })).toBe(false);
  });

  it("is null-safe", () => {
    expect(isCartReservation(null)).toBe(false);
    expect(isCartReservation(undefined)).toBe(false);
    expect(isCartReservation({})).toBe(false);
  });
});

describe("canResumeCart", () => {
  it("allows a future pickup", () => {
    expect(canResumeCart(inDays(5))).toBe(true);
  });

  it("refuses a pickup day that has passed", () => {
    expect(canResumeCart(inDays(-1))).toBe(false);
    expect(canResumeCart(inDays(-30))).toBe(false);
  });

  it("still allows today — day granularity, matching the backend", () => {
    // A pickup stored at midnight UTC today must not read as "passed" at 14:00.
    const todayMidnight = new Date();
    todayMidnight.setUTCHours(0, 0, 0, 0);
    expect(canResumeCart(todayMidnight.toISOString())).toBe(true);
  });

  it("refuses a missing or unparseable date rather than offering a dead button", () => {
    expect(canResumeCart(null)).toBe(false);
    expect(canResumeCart(undefined)).toBe(false);
    expect(canResumeCart("not-a-date")).toBe(false);
  });

  it("compares against the supplied clock, not only the real one", () => {
    const start = "2026-09-10T00:00:00.000Z";
    expect(canResumeCart(start, new Date("2026-09-09T23:00:00.000Z"))).toBe(true);
    expect(canResumeCart(start, new Date("2026-09-10T23:00:00.000Z"))).toBe(true);
    expect(canResumeCart(start, new Date("2026-09-11T00:00:00.000Z"))).toBe(false);
  });
});

describe("resumeErrorKey", () => {
  it("maps every backend refusal code to its own message", () => {
    expect(resumeErrorKey("EXPIRED_DATES")).toBe("expired");
    expect(resumeErrorKey("ALREADY_PAID")).toBe("alreadyPaid");
    expect(resumeErrorKey("NOT_RESUMABLE")).toBe("notResumable");
    expect(resumeErrorKey("RATE_UNAVAILABLE")).toBe("rateUnavailable");
  });

  it("falls back to the generic message for an unknown or absent code", () => {
    // A new backend code must never render "undefined" at the client.
    expect(resumeErrorKey("SOMETHING_NEW")).toBe("generic");
    expect(resumeErrorKey(undefined)).toBe("generic");
    expect(resumeErrorKey(null)).toBe("generic");
  });
});

/**
 * The defect that started this: `abandoned`, `awaiting_payment` and `no_show`
 * reached the history page with NO translation key, so `getStatusLabel`
 * returned undefined and the card drew an empty status pill. Both locales are
 * asserted — an FR-only fix would just move the blank badge to English.
 */
describe("translation coverage", () => {
  const locales: [string, any][] = [
    ["fr", fr],
    ["en", en],
  ];

  const ALL_STATUSES = [
    "pending", "pending_validation", "awaiting_response", "wait_requested", "broadcast",
    "confirmed", "completed", "cancelled", "cancelled_agency", "failed", "declined",
    "abandoned", "awaiting_payment", "no_show",
  ];

  it.each(locales)("%s has a label for every status the page can render", (_name, bundle) => {
    ALL_STATUSES.forEach((status) => {
      expect(typeof bundle.reservationsHistory.status[status]).toBe("string");
      expect(bundle.reservationsHistory.status[status].length).toBeGreaterThan(0);
    });
  });

  it.each(locales)("%s has every cart string the card reads", (_name, bundle) => {
    const cart = bundle.reservationsHistory.cart;
    [
      "notice", "expiredNotice", "resume", "resuming", "delete", "deleting",
      "confirmTitle", "confirmText", "confirmCancel", "confirmDelete",
    ].forEach((key) => {
      expect(typeof cart[key]).toBe("string");
      expect(cart[key].length).toBeGreaterThan(0);
    });
  });

  it.each(locales)("%s has a message for every error key resumeErrorKey can return", (_name, bundle) => {
    const errors = bundle.reservationsHistory.cart.errors;
    ["generic", "expired", "alreadyPaid", "notResumable", "rateUnavailable", "delete"].forEach((key) => {
      expect(typeof errors[key]).toBe("string");
      expect(errors[key].length).toBeGreaterThan(0);
    });
  });

  it("keeps the cart statuses and their labels in step", () => {
    CART_STATUSES.forEach((status) => {
      expect(typeof (fr as any).reservationsHistory.status[status]).toBe("string");
      expect(typeof (en as any).reservationsHistory.status[status]).toBe("string");
    });
  });
});
