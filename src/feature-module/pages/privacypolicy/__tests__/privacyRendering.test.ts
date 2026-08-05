import { splitTitle, tokenizeLinks } from "../privacypolicy";
import fr from "../../../../translations/fr.json";
import en from "../../../../translations/en.json";

describe("splitTitle", () => {
  it("peels the leading number off a section title", () => {
    expect(splitTitle("7) Paiement en ligne & Stripe")).toEqual({
      num: "7",
      label: "Paiement en ligne & Stripe",
    });
    expect(splitTitle("15) Contact & DPO")).toEqual({
      num: "15",
      label: "Contact & DPO",
    });
  });

  it("degrades to the whole title when there is no number", () => {
    expect(splitTitle("Sécurité")).toEqual({ num: "", label: "Sécurité" });
  });

  it("survives an empty or missing title", () => {
    expect(splitTitle("")).toEqual({ num: "", label: "" });
    expect(splitTitle(undefined as any)).toEqual({ num: "", label: "" });
  });
});

describe("tokenizeLinks", () => {
  it("keeps plain prose as a single text token", () => {
    expect(tokenizeLinks("Aucun lien ici.")).toEqual([
      { kind: "text", text: "Aucun lien ici." },
    ]);
  });

  it("leaves sentence punctuation outside a mailto address", () => {
    // The bug this guards: "mailto:support@cardnd.com." does not resolve.
    const tokens = tokenizeLinks("Signalez cela à support@cardnd.com.");
    expect(tokens).toEqual([
      { kind: "text", text: "Signalez cela à " },
      { kind: "email", value: "support@cardnd.com", trailing: "." },
    ]);
  });

  it("leaves sentence punctuation outside a URL", () => {
    const tokens = tokenizeLinks("Voir https://stripe.com/privacy.");
    expect(tokens).toEqual([
      { kind: "text", text: "Voir " },
      { kind: "url", value: "https://stripe.com/privacy", trailing: "." },
    ]);
  });

  it("handles an unpunctuated trailing link", () => {
    expect(tokenizeLinks("Politique : https://stripe.com/privacy")).toEqual([
      { kind: "text", text: "Politique : " },
      { kind: "url", value: "https://stripe.com/privacy", trailing: "" },
    ]);
  });

  it("picks up several links in one sentence", () => {
    const tokens = tokenizeLinks("a@b.com puis https://x.co/y et c@d.org.");
    expect(tokens.filter((t) => t.kind === "email")).toHaveLength(2);
    expect(tokens.filter((t) => t.kind === "url")).toHaveLength(1);
  });

  it("does not mangle an empty string", () => {
    expect(tokenizeLinks("")).toEqual([]);
  });
});

describe.each([
  ["fr", fr as any],
  ["en", en as any],
])("%s — every policy address stays clickable", (_locale, bundle) => {
  it("produces valid mailto and http targets for the whole payments block", () => {
    const strings: string[] = [
      bundle.privacy.payments.intro,
      bundle.privacy.payments.outro,
      ...bundle.privacy.payments.groups.flatMap((g: any) => g.bullets),
    ];

    const links = strings.flatMap(tokenizeLinks).filter((t) => t.kind !== "text");
    // The block advertises stripe.com/privacy plus the privacy/support inboxes.
    expect(links.length).toBeGreaterThanOrEqual(4);

    for (const link of links) {
      if (link.kind === "text") continue;
      expect(link.value).not.toMatch(/[.,;:]$/);
      if (link.kind === "email") {
        expect(link.value).toMatch(/^[^\s@]+@[^\s@]+\.[^\s@]+$/);
      } else {
        expect(() => new URL(link.value)).not.toThrow();
      }
    }
  });
});
