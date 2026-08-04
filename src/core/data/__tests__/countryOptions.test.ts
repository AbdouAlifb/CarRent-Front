import {
  phoneCountries,
  countryOptions,
  foldForSearch,
  detectDialCode,
} from "../phoneCountries";

/**
 * `countryOptions` feeds the checkout's « Pays » picker. Two of its properties
 * are load-bearing rather than cosmetic:
 *   1. Morocco is index 0 — booking-detail.tsx defaults an empty
 *      `reservationData.country` to `country[0]`.
 *   2. `name` is what gets persisted (`fd.append("country", country.name)`),
 *      so every option must carry one.
 */
describe("countryOptions", () => {
  it("puts Morocco first — it is the default selection", () => {
    expect(countryOptions[0].code).toBe("MA");
    expect(countryOptions[0].name).toBe("Maroc");
  });

  it("lists every phone country exactly once", () => {
    expect(countryOptions).toHaveLength(phoneCountries.length);
    const codes = countryOptions.map((c) => c.code);
    expect(new Set(codes).size).toBe(codes.length);
  });

  it("gives every option a name, a code and a flag", () => {
    countryOptions.forEach((c) => {
      expect(typeof c.name).toBe("string");
      expect(c.name.trim().length).toBeGreaterThan(0);
      expect(c.code).toMatch(/^[A-Z]{2}$/);
      expect(c.flag.trim().length).toBeGreaterThan(0);
    });
  });

  it("sorts everything after Morocco alphabetically (French collation)", () => {
    const rest = countryOptions.slice(1).map((c) => c.name);
    const sorted = [...rest].sort((a, b) => a.localeCompare(b, "fr"));
    expect(rest).toEqual(sorted);
  });

  it("covers the markets the checkout must serve", () => {
    const codes = new Set(countryOptions.map((c) => c.code));
    // Western Europe + the Maghreb + the Gulf + North America — the origins the
    // storefront actually sells to.
    [
      "FR", "ES", "DE", "GB", "IT", "BE", "NL", "CH", "PT", "IE", "AT", "SE",
      "NO", "DK", "FI", "PL", "GR", "LU",
      "US", "CA",
      "AE", "SA", "QA", "KW",
      "DZ", "TN", "EG",
    ].forEach((c) => expect(codes.has(c)).toBe(true));
  });

  it("keeps one dial code per country entry", () => {
    phoneCountries.forEach((c) => expect(c.dialCode).toMatch(/^\d{1,4}$/));
  });
});

describe("foldForSearch", () => {
  it("strips accents so French names are typeable without them", () => {
    expect(foldForSearch("Émirats Arabes Unis")).toBe("emirats arabes unis");
    expect(foldForSearch("États-Unis")).toBe("etats-unis");
    expect(foldForSearch("Norvège")).toBe("norvege");
  });

  it("lower-cases, so the filter is case-insensitive", () => {
    expect(foldForSearch("CANADA")).toBe("canada");
  });

  it("finds the accented country from an unaccented query", () => {
    const hit = countryOptions.find((c) =>
      foldForSearch(c.name).includes(foldForSearch("emirats"))
    );
    expect(hit?.code).toBe("AE");
  });
});

describe("detectDialCode (unchanged by the expanded list)", () => {
  it("still defaults to Morocco on an empty or unknown number", () => {
    expect(detectDialCode("")).toBe("212");
    expect(detectDialCode("0000000")).toBe("212");
  });

  it("prefers the longest matching code", () => {
    // 212 (Morocco) must win over 21, and 971 (UAE) over 97.
    expect(detectDialCode("212612345678")).toBe("212");
    expect(detectDialCode("971501234567")).toBe("971");
  });

  it("resolves codes only reachable via the newly added countries", () => {
    expect(detectDialCode("353871234567")).toBe("353"); // Ireland
    expect(detectDialCode("972501234567")).toBe("972"); // Israel
  });
});
