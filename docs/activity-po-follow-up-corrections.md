# Activity PO follow-up corrections

**Verified:** 2026-10-17 · **Module:** activities

## Delivered
1. Publication readiness calls the authoritative read-only `POST /api/activities/validate-publication`. The editor waits for the current verdict, ignores stale replies, shows the returned blocking fields/steps, and displays save-response field errors. Existing active edits also validate the publication contract.
2. Product/option language lists allow up to 64 entries. An option without a linguistic service may leave languages blank; inheritance uses real product languages or guide languages, never fabricated defaults.
3. Dashboard starting prices honour `fromPriceOptionId`, including time-specific plans; the public projection continues using its reference-aware helper. Website filters, search-engine offer metadata and the initial selected formula also use the reference; users can still explicitly choose a different option. A missing/unavailable reference does not advertise a different option’s price.
4. Available options require an active future period. `isAvailable: false` explicitly suspends an option while preserving its data/history; it is excluded from public options, price summaries, selection, slot generation and booking. At least one available option is required to publish. Previously materialised slots for disabled options/inactive periods cannot create bookings.
5. Option `validity.mode` supports `window`, `ticket_datetime` and `unspecified`. Clearing numeric validity stores null rather than zero. Visit duration remains independent; legacy numeric windows keep their existing meaning without a database migration. Existing provisional supplier values are not silently converted or replaced.
6. A successful manual save clears old autosave errors. Cancellation of pending autosave before publication remains intact.
7. Direct-entry summaries and instructions identify entry to the site, not a guide meeting point.
8. Conditional free admission has an optional provider policy, a pre-payment client request and an agency-scoped staff review queue. Staff explicitly attest to checking the proof and record a review reference; medical documents are not uploaded or collected by this interface. An approval is bound to client, option, date and party size. The quote and booking revalidate it server-side; an atomic claim prevents reuse. Only approved participant admissions become free; capacity, paid companions and extras remain accounted for. Fully free bookings use the existing no-charge/pending-agency-confirmation path. No Stripe intent is created while verification is pending. Actual participant ages are required for these policies, with at least one person aged 18+, independently from a 10+ fare category. Supplier eligibility instructions must be configured and real proof must still be checked by authorised staff.
9. Category identifiers are assigned once, remain stable when labels change, and preserve tier-count/companion references. No existing category IDs or historical booking snapshots are rewritten.


Checkout remembers only the opaque verification request reference on the same browser. After reload/sign-in it rechecks the owner-protected API; a cached approval is never trusted. Rejected/consumed requests can start a new verification. Changing party/date invalidates the allowance while keeping the requested free-admission flow blocked pending new verification.

## Impact and compatibility
Changes affect activity authoring, public projections/quotes, availability selection, client checkout and staff entitlement review. Entitlement records use a new additive collection, and reservations snapshot the approval reference. No existing collection/index rebuild or production data migration is needed. No catalogue activity is automatically published, disabled, deleted or repriced. No supplier message is sent by this release. Legacy requests/pricing remain supported; older clients unable to supply newly configured requirements are refused before payment. A native mobile update is not included.

Missing supplier prices, capacities, operational ages, pickup boundaries and genuine tickets remain supplier facts. Operators can leave incomplete options explicitly unavailable; they should not invent facts to satisfy publication.

## Validation
Backend contract, pricing, schema, ownership, quote, hold/capture, cancellation, capacity and Cosmos regressions; ephemeral MongoDB entitlement tests for staff/client scope, proof review, party binding, atomic single use, actual booking snapshot and seat rollback on claim failure. Rendered dashboard/client regressions cover stable category IDs, validity modes, direct entry, stale preflight replies, stale errors, reference pricing and eligibility request/approval/reset. Dashboard and website production builds pass with existing warnings. Local desktop browser QA confirms 676 MAD reference pricing, separate 120-minute visit and dated validity, direct-entry labels and actionable publication errors; no browser runtime errors observed. Local test data and mocked payment/mail services are used.

## Change log
- 2026-10-17 — Implemented and tested the remaining defects in the PO’s 15 October review; deployment evidence is in the task’s final summary.
