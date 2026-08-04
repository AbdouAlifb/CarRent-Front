import * as fs from "fs";
import * as path from "path";

/**
 * Regression guard for the "600,00 € MAD" bug.
 *
 * fmtPrice()/formatPrice() already emit the currency symbol via
 * Intl.NumberFormat({ style: 'currency' }) — "600 MAD", "600,00 €", "$60.00".
 * Appending a literal "MAD" next to a call therefore renders a double label as
 * soon as the user switches to EUR/USD, and silently mislabels a converted
 * amount as dirhams.
 *
 * This scans the storefront source for that shape so the pattern can't creep
 * back in through a new price surface.
 */

const SRC = path.resolve(__dirname, "../../..");

/** Recursively collect .tsx/.ts sources, skipping tests and node_modules. */
function collectSources(dir: string, out: string[] = []): string[] {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === "node_modules" || entry.name === "__tests__") continue;
      collectSources(full, out);
    } else if (/\.tsx?$/.test(entry.name)) {
      out.push(full);
    }
  }
  return out;
}

/**
 * Matches a fmtPrice/formatPrice call immediately followed by a hardcoded
 * currency word — optionally through a closing tag or an opening <span>, which
 * is how the card layouts expressed it (`</span><span class="price-currency">MAD`).
 */
const OFFENDING = /\b(?:fmtPrice|formatPrice)\s*\([^;]*?\)\}(?:\s*<\/?[^>]*>)*\s*(?:MAD|DH|Dhs?)\b/;

describe("no hardcoded currency label after a formatted price", () => {
  it("storefront sources never append MAD/DH to a fmtPrice call", () => {
    const offenders = collectSources(SRC)
      .filter((file) => OFFENDING.test(fs.readFileSync(file, "utf8")))
      .map((file) => path.relative(SRC, file));

    expect(offenders).toEqual([]);
  });
});
