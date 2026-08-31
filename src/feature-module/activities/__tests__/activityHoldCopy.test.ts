import * as fs from "fs";
import * as path from "path";

/**
 * A held booking must never be announced as a confirmed one.
 *
 * Activities became hold-then-capture on 2026-08-30: paying only AUTHORISES the card,
 * the booking waits at `pending`, and the organiser's confirmation is what captures the
 * money and mints the voucher. The failure mode here is silent and expensive in support
 * time — the page keeps working, it just tells the client they are confirmed and paid
 * when they are neither, and promises a voucher that does not exist yet.
 *
 * Asserted at the source level, like the currency guard next door: nothing throws when
 * this regresses.
 */
const DIR = path.resolve(__dirname, "..");
const checkout = fs.readFileSync(path.join(DIR, "ActivityBookingCheckout.tsx"), "utf8");
const success  = fs.readFileSync(path.join(DIR, "ActivityBookingSuccess.tsx"), "utf8");

describe("checkout hands the success page an honest status", () => {
  it("navigates with `pending`, never a hardcoded `confirmed`", () => {
    expect(checkout).toMatch(/status:\s*['"]pending['"]/);
    expect(checkout).not.toMatch(/status:\s*['"]confirmed['"]/);
  });

  it("passes the authorisation state through so the page can branch on it", () => {
    expect(checkout).toMatch(/status:\s*['"]requires_capture['"]/);
  });
});

describe("the success page branches on whether the organiser has confirmed", () => {
  it("treats `pending` and a live hold as awaiting confirmation", () => {
    expect(success).toMatch(/isAwaitingConfirmation/);
    expect(success).toMatch(/reservation\?\.status === ['"]pending['"]/);
    expect(success).toMatch(/payment\?\.status === ['"]requires_capture['"]/);
  });

  it("says the money is held, not taken", () => {
    expect(success).toMatch(/Demande envoyée/);
    expect(success).toMatch(/Aucun montant.{0,40}prélevé/);
    expect(success).toMatch(/bloqué sur votre carte/);
  });

  it("promises the voucher on confirmation instead of showing one", () => {
    expect(success).toMatch(/vous sera envoyé.{0,80}confirmé/s);
    // The confirmed wording must survive for the other branch.
    expect(success).toMatch(/Réservation confirmée/);
  });
});
