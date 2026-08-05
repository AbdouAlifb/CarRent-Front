import fr from "../../../../translations/fr.json";
import en from "../../../../translations/en.json";

/**
 * The privacy policy is the URL submitted to the App Store and Play Store, so
 * the online-payment disclosure is a compliance artefact, not decoration. A
 * missing key renders as blank text in production rather than throwing, and a
 * reviewer reading a half-empty payment section is a rejection. Both locales
 * must carry the full block.
 */
const LOCALES: [string, any][] = [
  ["fr", fr as any],
  ["en", en as any],
];

describe.each(LOCALES)("%s — privacy.payments", (_locale, bundle) => {
  const block = bundle.privacy.payments;

  it("exists with a title, intro and closing warning", () => {
    expect(block).toBeDefined();
    for (const key of ["title", "intro", "outro"]) {
      expect(typeof block[key]).toBe("string");
      expect(block[key].trim().length).toBeGreaterThan(0);
    }
  });

  it("links out to Stripe's own privacy policy", () => {
    expect(block.stripeLinkUrl).toBe("https://stripe.com/privacy");
    expect(typeof block.stripeLinkLabel).toBe("string");
    expect(block.stripeLinkLabel.trim().length).toBeGreaterThan(0);
  });

  it("has the nine sub-blocks, each with a title and non-empty bullets", () => {
    expect(Array.isArray(block.groups)).toBe(true);
    expect(block.groups).toHaveLength(9);

    block.groups.forEach((group: any, i: number) => {
      expect(typeof group.title).toBe("string");
      expect(group.title.trim().length).toBeGreaterThan(0);
      expect(Array.isArray(group.bullets)).toBe(true);
      expect(group.bullets.length).toBeGreaterThan(0);
      group.bullets.forEach((bullet: string) => {
        expect(typeof bullet).toBe("string");
        expect(bullet.trim().length).toBeGreaterThan(0);
      });
      // Sub-blocks are numbered 7.1 … 7.9 and must stay in order.
      expect(group.title.startsWith(`7.${i + 1}`)).toBe(true);
    });
  });

  it("names Stripe and its PCI-DSS Level 1 certification", () => {
    const text = JSON.stringify(block);
    expect(text).toContain("Stripe");
    expect(text).toContain("PCI-DSS");
    expect(text).toMatch(/Level 1|Niveau 1/);
  });

  it("states the hold-then-capture flow the app stores need documented", () => {
    const text = JSON.stringify(block).toLowerCase();
    // pre-authorisation placed at booking
    expect(text).toMatch(/pre-authoris|pré-autoris/);
    // money only moves once an agency confirms
    expect(text).toMatch(/confirm/);
    // the hold is released when nobody confirms
    expect(text).toMatch(/released|libérée/);
  });

  it("states that full card numbers are never stored by Cardnd", () => {
    const text = JSON.stringify(block).toLowerCase();
    expect(text).toMatch(/never stores|ne stocke jamais/);
    expect(text).toMatch(/cvc/);
  });
});

describe.each(LOCALES)("%s — privacy sections stay coherent", (_locale, bundle) => {
  const privacy = bundle.privacy;

  it("renumbers the tail sections so payments can be 7", () => {
    // s7..s14 shifted to 8..15 when the payments block was inserted at 7.
    const expected: [string, number][] = [
      ["s7", 8],
      ["s8", 9],
      ["s9", 10],
      ["s10", 11],
      ["s11", 12],
      ["s12", 13],
      ["s13", 14],
      ["s14", 15],
    ];
    for (const [key, num] of expected) {
      expect(privacy[key].title.startsWith(`${num})`)).toBe(true);
    }
    expect(privacy.payments.title.startsWith("7)")).toBe(true);
  });

  it("no longer advertises a payment processor we do not use", () => {
    expect(JSON.stringify(privacy)).not.toMatch(/NAPS/i);
  });

  it("carries a last-updated date", () => {
    expect(typeof privacy.lastUpdatedDate).toBe("string");
    expect(privacy.lastUpdatedDate).toContain("2026");
  });

  it("has the page chrome the redesign renders (hero + contents label)", () => {
    for (const key of ["badge", "subtitle", "audience", "paymentChip"]) {
      expect(typeof privacy.hero[key]).toBe("string");
      expect(privacy.hero[key].trim().length).toBeGreaterThan(0);
    }
    expect(typeof privacy.tocTitle).toBe("string");
    expect(privacy.tocTitle.trim().length).toBeGreaterThan(0);
  });

  it("every rendered section title parses into a number the TOC can show", () => {
    // The redesign derives the anchor id and sidebar number by splitting the
    // leading "N)" off each title — an unnumbered title would render a blank
    // badge and collide on `section-undefined`.
    const keys = [
      "s1", "s2", "s3", "s4", "s5", "s6", "payments",
      "s7", "s8", "s9", "s10", "s11", "s12", "s13", "s14",
    ];
    const numbers = keys.map((k) => {
      const match = /^\s*(\d+)\)\s*(.+)$/.exec(privacy[k].title);
      expect(match).not.toBeNull();
      expect((match as RegExpExecArray)[2].trim().length).toBeGreaterThan(0);
      return Number((match as RegExpExecArray)[1]);
    });
    // Reading order must be 1..15 with no gap or repeat.
    expect(numbers).toEqual(Array.from({ length: 15 }, (_, i) => i + 1));
  });
});
