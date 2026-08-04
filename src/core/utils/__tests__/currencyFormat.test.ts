import { convertMad, formatAmount, formatPrice } from "../currencyFormat";
import { resolveEffectiveCurrency, coerceCurrency } from "../../context/CurrencyContext";

describe("convertMad", () => {
  it("MAD returns the amount unchanged", () => {
    expect(convertMad(1234, "MAD", 1)).toBe(1234);
  });
  it("converts with round2 (backend parity)", () => {
    expect(convertMad(600, "EUR", 0.0918)).toBe(55.08);
  });
  it("invalid rate falls back to the MAD amount", () => {
    expect(convertMad(600, "EUR", null)).toBe(600);
    expect(convertMad(600, "EUR", 0)).toBe(600);
    expect(convertMad(600, "USD", NaN)).toBe(600);
  });
});

describe("formatAmount", () => {
  it("MAD shows whole dirhams", () => {
    expect(formatAmount(3000, "MAD")).toContain("3");
    expect(formatAmount(3000, "MAD")).toContain("MAD");
  });
  it("EUR/USD show 2 decimals and accept lowercase codes (Stripe)", () => {
    expect(formatAmount(55.1, "eur")).toContain("55,10");
    expect(formatAmount(61, "USD")).toContain("61.00");
  });
  it("unknown currency falls back to MAD formatting", () => {
    expect(formatAmount(100, "XXX")).toContain("MAD");
  });
});

describe("formatPrice", () => {
  it("shows MAD when the rate is unavailable (never a stale conversion)", () => {
    expect(formatPrice(600, "EUR", null)).toContain("MAD");
  });
  it("shows the converted amount when the rate is valid", () => {
    expect(formatPrice(600, "EUR", 0.0918)).toContain("55,08");
  });
});

describe("resolveEffectiveCurrency", () => {
  it("MAD is always MAD", () => {
    expect(resolveEffectiveCurrency("MAD", null, false)).toBe("MAD");
  });
  it("keeps the selection while rates load (no MAD flash)", () => {
    expect(resolveEffectiveCurrency("EUR", null, true)).toBe("EUR");
  });
  it("falls back to MAD when rates failed or are invalid", () => {
    expect(resolveEffectiveCurrency("EUR", null, false)).toBe("MAD");
    expect(resolveEffectiveCurrency("USD", { EUR: 0.09, USD: null }, false)).toBe("MAD");
    expect(resolveEffectiveCurrency("USD", { EUR: 0.09, USD: 0 }, false)).toBe("MAD");
  });
  it("uses the selection when its rate is valid", () => {
    expect(resolveEffectiveCurrency("USD", { EUR: 0.09, USD: 0.1 }, false)).toBe("USD");
  });
});

describe("coerceCurrency", () => {
  it("passes valid codes and defaults anything else to MAD", () => {
    expect(coerceCurrency("EUR")).toBe("EUR");
    expect(coerceCurrency("GBP")).toBe("MAD");
    expect(coerceCurrency(null)).toBe("MAD");
  });
});
