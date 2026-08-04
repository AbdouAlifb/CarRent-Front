import { buildRentalIcs, icsEscape } from "../booking-success";

/**
 * The "Ajouter au calendrier" button hands the browser a .ics file. A malformed
 * one fails SILENTLY — the calendar app just refuses the import with no error
 * the client can act on — so the shape is pinned here.
 */

const parse = (ics: string) => {
  const lines = ics.split("\r\n");
  const get = (key: string) => lines.find((l) => l.startsWith(`${key}:`))?.slice(key.length + 1);
  return { lines, get };
};

const baseOpts = {
  uid: "65f1c2d3e4b5a6f708091a2b",
  title: "Location CARDND — Dacia Logan 2025",
  start: new Date(2026, 9, 26), // 26 Oct 2026, local
  startTime: "03:00",
  end: new Date(2026, 9, 30), // 30 Oct 2026, local
  endTime: "03:00",
};

describe("buildRentalIcs", () => {
  it("uses CRLF line endings, as the RFC requires", () => {
    const ics = buildRentalIcs(baseOpts);
    expect(ics).toContain("\r\n");
    expect(ics.split("\r\n").length).toBeGreaterThan(8);
  });

  it("opens and closes the calendar and the event", () => {
    const { lines } = parse(buildRentalIcs(baseOpts));
    expect(lines[0]).toBe("BEGIN:VCALENDAR");
    expect(lines[lines.length - 1]).toBe("END:VCALENDAR");
    expect(lines).toContain("BEGIN:VEVENT");
    expect(lines).toContain("END:VEVENT");
    expect(lines).toContain("VERSION:2.0");
  });

  it("spans the whole rental — pickup day/time to return day/time", () => {
    const { get } = parse(buildRentalIcs(baseOpts));
    expect(get("DTSTART")).toBe("20261026T030000");
    expect(get("DTEND")).toBe("20261030T030000");
  });

  it("writes floating local times — no Z suffix, no TZID", () => {
    // A Z would re-interpret 03:00 as UTC and shift the pickup for the client.
    const { get } = parse(buildRentalIcs(baseOpts));
    expect(get("DTSTART")).not.toMatch(/Z$/);
    expect(buildRentalIcs(baseOpts)).not.toContain("TZID");
  });

  it("defaults a missing time to midday rather than emitting a broken value", () => {
    const { get } = parse(
      buildRentalIcs({ ...baseOpts, startTime: undefined, endTime: undefined })
    );
    expect(get("DTSTART")).toBe("20261026T120000");
    expect(get("DTEND")).toBe("20261030T120000");
  });

  it("carries a UID and a DTSTAMP — some clients reject events without them", () => {
    const { get } = parse(buildRentalIcs(baseOpts));
    expect(get("UID")).toBe("65f1c2d3e4b5a6f708091a2b@cardnd.com");
    expect(get("DTSTAMP")).toMatch(/^\d{8}T\d{6}Z$/);
  });

  it("omits optional lines instead of emitting empty ones", () => {
    const ics = buildRentalIcs(baseOpts); // no description, no location
    expect(ics).not.toContain("DESCRIPTION:");
    expect(ics).not.toContain("LOCATION:");
    expect(ics.split("\r\n").every((l) => l.trim().length > 0)).toBe(true);
  });

  it("includes description and location when given", () => {
    const { get } = parse(
      buildRentalIcs({
        ...baseOpts,
        description: "Référence : CD-091A2B",
        location: "Marrakech",
      })
    );
    expect(get("DESCRIPTION")).toBe("Référence : CD-091A2B");
    expect(get("LOCATION")).toBe("Marrakech");
  });

  it("escapes a comma in the car name instead of splitting the property", () => {
    // The real bug this guards: "Dacia Logan, 2025" would otherwise be read as
    // two values and the SUMMARY would be truncated.
    const { get } = parse(
      buildRentalIcs({ ...baseOpts, title: "Location, CARDND; Dacia" })
    );
    expect(get("SUMMARY")).toBe("Location\\, CARDND\\; Dacia");
  });
});

describe("icsEscape", () => {
  it("escapes backslash, semicolon, comma and newlines", () => {
    expect(icsEscape("a,b")).toBe("a\\,b");
    expect(icsEscape("a;b")).toBe("a\\;b");
    expect(icsEscape("a\\b")).toBe("a\\\\b");
    expect(icsEscape("a\nb")).toBe("a\\nb");
    expect(icsEscape("a\r\nb")).toBe("a\\nb");
  });

  it("escapes the backslash first, so an escape is never double-escaped", () => {
    // Order matters: escaping the comma before the backslash would turn "a\,b"
    // into "a\\\,b" on the second pass.
    expect(icsEscape("a\\,b")).toBe("a\\\\\\,b");
  });

  it("leaves ordinary text untouched", () => {
    expect(icsEscape("Marrakech")).toBe("Marrakech");
  });
});
