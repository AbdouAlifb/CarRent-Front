/**
 * Structured data built from the data a page shows (the landing pages' ItemList of the cars shown, Decisions 114, 115):
 * rendered in place, in the page itself, both at build time from the build-time data (Decision 115) and in the
 * browser, so the prerendered HTML carries the same values as its visible cars and prices and the browser keeps it
 * up to date when the live data arrives. `<Seo>`'s JSON-LD only exists once the page runs (Decision 113), so it holds
 * the static part (breadcrumbs, FAQ) and this the live one. Nothing when there is nothing to say.
 */
export function JsonLd({ data }: { data: readonly object[] }) {
  if (!data.length) return null;
  // `<` escaped: no `</script>` inside the data can end the element.
  const json = JSON.stringify(data.length === 1 ? data[0] : data).replace(/</g, '\\u003c');
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json }} />;
}
