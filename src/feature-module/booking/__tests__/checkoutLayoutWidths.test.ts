import fs from "fs";
import path from "path";

/**
 * The checkout's column widths are hand-carved out of Bootstrap's `.container`,
 * so a breakpoint that does not line up with the container's own steps silently
 * starves a column. That is exactly what shipped: three columns switched on at
 * 1200px while `.container` was still 1140px wide, leaving the billing form
 * 406px — 177px per field once `.bkd-fields` went two-across, of which the
 * phone country selector took 112. A 65px number input on a 1280/1366 laptop.
 *
 * These tests pin the arithmetic rather than the rendering: jsdom has no layout
 * engine, so asserting on real widths is impossible, but the numbers that
 * *determine* the widths are checkable and are the thing that actually broke.
 */

const CSS = fs.readFileSync(
  path.join(__dirname, "..", "booking-detail.css"),
  "utf8"
);
const TSX = fs.readFileSync(
  path.join(__dirname, "..", "booking-detail.tsx"),
  "utf8"
);

/** Bootstrap 5 `.container` max-width per viewport. The page uses `.container`. */
function containerWidth(viewport: number): number {
  if (viewport >= 1400) return 1320;
  if (viewport >= 1200) return 1140;
  if (viewport >= 992) return 960;
  if (viewport >= 768) return 720;
  if (viewport >= 576) return 540;
  return viewport;
}

const CAR_COL = 310;
const PAY_COL = 384;
const GRID_GAP = 20;
const CARD_PADDING = 18 * 2;
const FIELDS_GAP = 16;
const PHONE_SELECT = 112;

/** Inner width of one field when the form column is two-across. */
function fieldWidth(formColumnOuter: number): number {
  return (formColumnOuter - CARD_PADDING - FIELDS_GAP) / 2;
}

describe("three-column breakpoint vs. the container it is carved from", () => {
  it("only engages at 1400px, where .container is finally 1320", () => {
    expect(CSS).toMatch(/@media \(min-width: 1400px\)[\s\S]*?\.bkd-grid \{ grid-template-columns: 310px minmax\(0, 1fr\) 384px/);
    expect(CSS).not.toMatch(/@media \(min-width: 1200px\)/);
  });

  it("at 1400 the form column leaves a usable phone number input", () => {
    const form = containerWidth(1400) - CAR_COL - PAY_COL - 2 * GRID_GAP;
    expect(form).toBe(586);
    expect(fieldWidth(form)).toBe(267);
    expect(fieldWidth(form) - PHONE_SELECT).toBeGreaterThanOrEqual(96);
  });

  it("REGRESSION: three columns at 1200 would starve the number input", () => {
    // The bug, kept as arithmetic so nobody reinstates 1200px thinking it fits.
    const form = containerWidth(1200) - CAR_COL - PAY_COL - 2 * GRID_GAP;
    expect(form).toBe(406);
    expect(fieldWidth(form)).toBe(177);
    expect(fieldWidth(form) - PHONE_SELECT).toBeLessThan(96); // 65px — clipped
  });

  it("1200-1399 falls back to two columns, which has ample room", () => {
    // Two-column layout: car sidebar + form, payment full width underneath.
    const form = containerWidth(1200) - 320 - 18;
    expect(form).toBe(802);
    expect(fieldWidth(form)).toBeGreaterThan(300);
  });

  it("sticky sides move with the three-column breakpoint", () => {
    expect(CSS).toMatch(/@media \(min-width: 1400px\) \{\s*\.bkd-col--side \{ position: sticky/);
  });

  it("the legs split only while their card is full-width (< 992)", () => {
    expect(CSS).toMatch(/@media \(min-width: 576px\) and \(max-width: 991\.98px\)/);
    expect(CSS).not.toMatch(/max-width: 1199px/);
  });
});

describe("the phone row can no longer crush its number input", () => {
  it("the country selector shrinks before the input does", () => {
    // Per Trap 1 in the redesign notes, react-select is styled in the TSX, not
    // the CSS — a CSS rule would out-specify it. Assert on the TSX.
    expect(TSX).toMatch(/container: \(base: any\) => \(\{ \.\.\.base, flex: "0 1 112px", minWidth: 84 \}\)/);
    expect(TSX).not.toMatch(/width: 112, flexShrink: 0/);
  });

  it("the number input keeps a readable floor", () => {
    expect(CSS).toMatch(/\.bkd-page \.bkd-phone \.form-control \{[\s\S]*?min-width: 96px;/);
  });
});
