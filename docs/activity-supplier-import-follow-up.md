# Activity supplier-import follow-up — 2026-10-14

This release responds to the transfer, Merzouga, Ourika, Agafay, balloon, Fès, Majorelle, Ouarzazate and Toubkal employee notes. It changes application capabilities; it does not publish, seed, rewrite or delete any production activity data.

## Delivered
- Confirmed super-admin soft deletion removes an activity from management and public listings while preserving reservation, slot and wallet references.
- Editor writes are serialized with server-returned versions. Atomic compare-and-swap updates return 409 for concurrent editor conflicts and perform no partial write. Errors remain visible in the editor.
- Management and preview summaries read formula/period prices, actual privacy and commissions. Adult reference prices avoid child/baby bait prices. A specific formula can be selected for the advertised starting price (e.g. flight versus observation).
- Original prices are configurable per participant category, group tier or exact composition. The quote computes the selected original total, never a universal adult/group original.
- Exact adult/child/infant composition totals and age-category × relevant-headcount tiers support Ourika and Fès without interpolating unconfirmed fares. Period × time-slot price plans preserve one formula with different departure prices.
- Pickup publication validation requires valid radius centres, polygon geometry or named/geolocated pickup points. Explicit provider-confirmation coverage supports addresses that have not been confirmed geometrically; these require staff approval before capture.
- Formula booking questions collect flight, hotel, dietary, activity-choice and destination information. Driver/passenger ages and vehicle allocation, operational age/height conditions and weight-triggered provider review are validated before booking.
- Formula inclusions/exclusions can complement or replace product services. Formula photos, guide roles/languages, dedicated guides, indicative timing and descriptive/unknown/multi-day durations are supported.
- Multi-day itineraries support nights, accommodation, meals and detailed optional/alternative stops with durations, elevations and on-site admission fees. Adventure categories expose itinerary authoring.
- On-site fees support MAD/EUR/USD, conditions, units, minimum participants and price-on-request display. Unknown amounts require an explicit price-on-request declaration before publication. No on-site amount is added to the online total automatically.
- Added Polish, Norwegian, Swedish, Danish, Urdu, Armenian, Turkish and Chinese. New wizard activities use a neutral unspecified pet policy; existing stored policy values are preserved.
- Custom full-refund cutoffs (e.g. 120 hours) are displayed and snapshotted on new reservations. Existing reservation policy snapshots and legacy policies remain usable. Provider closure disputes remain manual; no automatic no-refund rule was invented.
- Supplier entrance tickets have pending/issued status independent from reservation confirmation; scoped staff delivery stores the real document links and final entry time, emails them, and permits owner-only resend. Confirmed owners receive organiser contacts and post-booking instructions on the website, confirmation email and PDF. Cardnd confirmation email, voucher PDF and the success page explicitly say the Cardnd QR is not an entrance ticket when separate supplier tickets are required.
- Waiver document links and on-site signature instructions are presented before booking; online acknowledgement is stored separately from an actual on-site signature. No signature is fabricated.

## Compatibility and operational boundaries
All schema changes are additive and preserve existing option/schedule ids, booking states, legacy pricing and ledger splits. No index rebuild, production DB migration or catalogue publication is part of this release. Imported drafts still need provider-confirmed prices, geometry or confirmation logistics, physical eligibility, maximum capacity, ticket delivery arrangements and real emergency contacts. There is no GetYourGuide inventory synchronization. Price-on-request fees are declarations/manual provider-review flows, not invented automatic weight-based prices. Disability-specific eligibility and actual on-site signature/document verification remain human checks; the form can capture the requested information and require review.

Existing mobile callers retain the adult/child request contract; infant support is additive. Website checkout supports the new questions and operational conditions; older clients attempting a configuration they cannot answer receive a validation refusal before a payment intent is created. A native mobile update is not shipped by these web deployments.

The existing ActivitySlot unique-index migration is outside this release: do not rebuild production inventory/indexes without a controlled migration. Booking checks refuse a mismatch between selected option and inventory slot.

## Verification
Backend integration tests use ephemeral MongoDB. Tests cover stale concurrent saves, deletion/history, pricing matrices, original totals, pickup geometry, questions, vehicle/physical requirements, cancellation boundaries, private ticket delivery and legacy regressions. Dashboard and storefront tests cover real helpers/rendered fields; browser QA uses mocked local data and cannot write production data. Production release evidence is recorded in the final user-facing report.
