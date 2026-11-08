import { describe, expect, it } from 'vitest';
import {
  ActivitySchema,
  ActivityQuoteSchema,
  defaultOption,
  optionPrice,
  participantBounds,
  publicPath,
  toExperience,
  toExperienceQuote,
  toExperienceSlots,
  toExperienceSummary,
  type ActivityRecord,
} from './experiences';

const activity = (over: Record<string, unknown> = {}): ActivityRecord =>
  ActivitySchema.parse({ _id: 'a1', title: 'Quad à Agafay', city: 'Marrakech', groupSizeMin: 1, groupSizeMax: 30, ...over });
const option = (over: Record<string, unknown> = {}) =>
  ActivitySchema.parse({ _id: 'x', title: 'x', options: [{ _id: 'o1', ...over }] }).options?.[0];

describe('experience options (P6)', () => {
  it('ports the legacy participant bounds (per group, tiers, operational size)', () => {
    const a = activity();
    expect(participantBounds(a, option({ pricingMode: 'per_group', maxParticipants: 3 }))).toEqual({ min: 1, max: 3, fixed: false });
    expect(participantBounds(a, option({ pricingMode: 'per_group', maxParticipants: 1 }))).toEqual({ min: 1, max: 1, fixed: true });
    expect(participantBounds(a, option({ priceTiers: [{ minParticipants: 1, maxParticipants: null, pricePerPerson: 10 }] }))).toEqual({
      min: 1,
      max: 30,
      fixed: false,
    });
    expect(
      participantBounds(
        a,
        option({
          priceTiers: [
            { minParticipants: 2, maxParticipants: 3, pricePerPerson: 10 },
            { minParticipants: 4, maxParticipants: 6, pricePerPerson: 8 },
          ],
        }),
      ),
    ).toEqual({ min: 2, max: 6, fixed: false });
    expect(participantBounds(a, option({ operationalGroupSize: { min: 4, max: 4 } }))).toEqual({ min: 4, max: 4, fixed: true });
    expect(participantBounds(activity({ groupSizeMin: 6, groupSizeMax: 17 }), undefined)).toEqual({ min: 6, max: 17, fixed: false });
  });

  it('builds the canonical public path of the old site', () => {
    expect(publicPath({ publicId: 'eZ8dI_Gu1v8QZOqi', citySlug: 'marrakech', slug: 'quad', city: 'Marrakech', title: 't' })).toBe(
      '/activities/marrakech/quad/eZ8dI_Gu1v8QZOqi',
    );
    expect(publicPath({ publicId: 'eZ8dI_Gu1v8QZOqi', city: 'Fès', title: 'Médina de Fès' })).toBe(
      '/activities/fes/medina-de-fes/eZ8dI_Gu1v8QZOqi',
    );
    expect(publicPath({ title: 'x' })).toBeUndefined();
  });

  it('maps pickup, free entry, questions, requirements; children and infants from the price plan', () => {
    const plan = {
      model: 'participant_categories',
      categories: [
        { key: 'adult', ageMin: 12, ageMax: 99, priceMinor: 30000 },
        { key: 'child', ageMin: 2, ageMax: 11, priceMinor: 0 },
        { key: 'infant', ageMin: 0, ageMax: 1, priceMinor: 0 },
      ],
    };
    const e = toExperience(
      activity({
        waiverRequired: true,
        waiver: { documentUrl: 'http://not-https.example/x.pdf' },
        options: [
          {
            _id: 'o1',
            title: 'Visite',
            isDefault: true,
            eligibilityPolicy: { enabled: true, instructions: 'Résidents' },
            schedules: [{ pricePlan: plan }],
          },
          {
            _id: 'o2',
            title: 'Hôtel',
            pickup: { coverage: 'place_list', places: [{ _id: 'pl', name: 'Bab Sbaa', surchargeMinor: 5000 }] },
            bookingQuestions: [{ key: 'diet', label: 'Régime', type: 'select', required: true, choices: ['Aucun'] }],
            requirements: { minAge: 6 },
          },
        ],
      }),
      '',
    );
    expect(e.childPrice).toBe(0); // a free child band, not «no child rate»
    expect(e.waiver).toEqual({ required: true, text: undefined, documentUrl: undefined });
    expect(e.packs[0]).toMatchObject({ infants: true, eligibility: { instructions: 'Résidents' }, requirements: { adultCompanion: true } });
    expect(e.packs[1]).toMatchObject({
      pickup: { coverage: 'place_list', places: [{ id: 'pl', name: 'Bab Sbaa', surcharge: 50 }] },
      questions: [{ key: 'diet', type: 'select', required: true }],
      requirements: { minAge: 6, adultCompanion: false },
    });
  });
});

describe('slots and quote (P6)', () => {
  it('reads slot days in UTC, drops closed and cut-off departures, keeps seats left', () => {
    const now = Date.parse('2026-11-01T12:00:00Z');
    const slots = toExperienceSlots(
      [
        { _id: 's1', date: '2026-12-01T23:00:00.000Z', startTime: '14:00', capacity: 30, participantsBooked: 2 },
        { _id: 's2', date: '2026-12-02T00:00:00.000Z', startTime: '09:00', capacityMax: 40, scheduleId: 'k', optionId: 'o1' },
        { _id: 's3', date: '2026-12-02T00:00:00.000Z', startTime: '10:00', status: 'cancelled' },
        { _id: 's4', date: '2026-11-01T00:00:00.000Z', startTime: '10:00', cutoffAt: '2026-11-01T09:00:00Z' },
      ],
      now,
    );
    expect(slots).toEqual([
      { id: 's1', date: '2026-12-01', time: '14:00', endTime: undefined, packId: null, seatsLeft: 28 },
      { id: 's2', date: '2026-12-02', time: '09:00', endTime: undefined, packId: 'o1', seatsLeft: 40 },
    ]);
  });

  it('maps the quote: categories, verified free places, pickup verdict; experiences are paid in full', () => {
    const q = toExperienceQuote(
      ActivityQuoteSchema.parse({
        total: 650,
        seats: 3,
        bookable: false,
        blockedBy: 'pickup_required',
        pickupRequired: true,
        pickupSelection: { covered: false, requiresConfirmation: false, reason: 'outside_radius', surchargeMinor: 0 },
        breakdown: [
          { kind: 'participant', categoryKey: 'adult', quantity: 2, unitMinor: 30000, amountMinor: 60000 },
          { kind: 'participant', categoryKey: 'child', quantity: 1, unitMinor: 15000, amountMinor: 0, freeCount: 1 },
          { kind: 'participant', categoryKey: 'infant', quantity: 1, unitMinor: 0, amountMinor: 0 },
          { kind: 'pickup', amountMinor: 5000 },
        ],
      }),
      'full',
    );
    expect(q.lines.map((l) => [l.label, l.amount, l.quantityLabel])).toEqual([
      ['Adultes', 600, '2'],
      ['Enfants · 1 gratuit', 0, '0 enfant payant'],
      ['Bébés', 0, '1 bébé'],
      ['Prise en charge', 50, undefined],
    ]);
    expect(q).toMatchObject({
      bookable: false,
      blockedBy: 'pickup_required',
      pickupRequired: true,
      pickup: { covered: false, needsConfirmation: false, reason: 'outside_radius' },
    });
  });
});

describe('option prices from the server (AC-02)', () => {
  const plan = { model: 'participant_categories', categories: [{ key: 'adult', ageMin: 12, ageMax: 99, priceMinor: 30000 }] };
  const priced = (over: Record<string, unknown> = {}) =>
    activity({
      options: [
        { _id: 'o1', title: 'Visite', isDefault: true, pricingMode: 'per_person', schedules: [{ pricePlan: plan }] },
        { _id: 'o2', title: 'Journée privatisée', pricingMode: 'per_group', groupPrice: 1940, maxParticipants: 6 },
        { _id: 'o3', title: 'Sans tarif', pricingMode: 'per_person' },
      ],
      optionsSummary: [
        { _id: 'o1', fromPriceMinor: 30000, priceBasis: 'per_person', groupPriceMinor: null, groupSizeIncluded: null },
        { _id: 'o2', fromPriceMinor: 32333, priceBasis: 'per_group', groupPriceMinor: 194000, groupSizeIncluded: 6 },
        { _id: 'o3', fromPriceMinor: null, priceBasis: 'per_person', groupPriceMinor: null, groupSizeIncluded: null },
      ],
      fromPriceMinor: 30000,
      ...over,
    });

  it('reads each option row out of optionsSummary: per person, the flat group total, none (never 0)', () => {
    const e = toExperience(priced(), '');
    expect(e.packs.map((p) => [p.id, p.price, p.basis, p.groupSize])).toEqual([
      ['o1', 300, 'per_person', undefined], // a price-plan option: was 0 («0 MAD / pers.»)
      ['o2', 1940, 'per_group', 6], // the group total, not the 323 MAD divided figure
      ['o3', null, 'per_person', undefined],
    ]);
    // An older payload without the summary: unknown, not 0.
    expect(toExperience(priced({ optionsSummary: undefined }), '').packs.map((p) => p.price)).toEqual([null, null, null]);
  });

  it('ports the legacy optionPrice (activityQuote.test.ts)', () => {
    const a = ActivitySchema.parse({
      _id: 'x',
      title: 'x',
      optionsSummary: [
        { _id: 'grp', fromPriceMinor: 5333, priceBasis: 'per_group', groupPriceMinor: 16000, groupSizeIncluded: 3 },
        { _id: 'pp', fromPriceMinor: 60000, priceBasis: 'per_person' },
        { _id: 'o2', fromPriceMinor: null },
      ],
    });
    expect(optionPrice(a, 'grp')).toEqual({ amount: 160, basis: 'per_group', included: 3 });
    expect(optionPrice(a, 'pp')).toEqual({ amount: 600, basis: 'per_person', included: null });
    expect(optionPrice(a, 'o2').amount).toBeNull();
    expect(optionPrice(a, 'nope').amount).toBeNull();
  });
});

describe('default option and «dès» price (AC-06…AC-10, activityReferencePrice.test.tsx)', () => {
  const balloon = (over: Record<string, unknown> = {}) =>
    activity({
      _id: 'balloon',
      title: 'Vol',
      pricingModel: 'per_person',
      basePricePerPerson: 106,
      fromPriceMinor: 67600,
      fromPriceOptionId: 'flight',
      options: [
        { _id: 'ground', name: 'Observation', isDefault: true },
        { _id: 'flight', name: 'Vol Standard' },
      ],
      optionsSummary: [
        { _id: 'ground', fromPriceMinor: 10600, priceBasis: 'per_person' },
        { _id: 'flight', fromPriceMinor: 67600, priceBasis: 'per_person' },
      ],
      ...over,
    });

  it('starts on the reference option; the popular badge stays on the default one', () => {
    expect(defaultOption(balloon())?._id).toBe('flight');
    const e = toExperience(balloon(), '');
    expect(e.defaultPackId).toBe('flight');
    expect(e.packs.find((p) => p.popular)?.id).toBe('ground');
    expect(e.fromPrice).toBe(676); // the server's reference price, not the legacy 106 MAD
  });

  it('without a reference option (or an unknown one): the default flag, else the first', () => {
    expect(defaultOption(balloon({ fromPriceOptionId: '' }))?._id).toBe('ground');
    expect(defaultOption(balloon({ fromPriceOptionId: 'gone' }))?._id).toBe('ground');
    expect(defaultOption(balloon({ fromPriceOptionId: null, options: [{ _id: 'a' }, { _id: 'b' }] }))?._id).toBe('a');
  });
});

describe('list cards (API-ACT-1)', () => {
  it('an unpriced activity has no price (no local fallback to basePricePerPerson)', () => {
    const s = toExperienceSummary(activity({ basePricePerPerson: 106, fromPriceMinor: null, compareAtFromMinor: 12000 }), '');
    expect(s).toMatchObject({ fromPrice: null, compareAt: undefined, priceUnit: 'person' });
    expect(toExperienceSummary(activity({ fromPriceMinor: 45000, compareAtFromMinor: 50000 }), '')).toMatchObject({
      fromPrice: 450,
      compareAt: 500,
    });
  });

  it('a per-group activity shows its cheapest group total (the reference option when named)', () => {
    const transfer = (over: Record<string, unknown> = {}) =>
      activity({
        pricingModel: 'per_group',
        fromPriceMinor: 3143,
        options: [
          { _id: 'berline', pricingMode: 'per_group', groupPrice: 160, maxParticipants: 3 },
          { _id: 'van', pricingMode: 'per_group', groupPrice: 220, maxParticipants: 7 },
        ],
        optionsSummary: [
          { _id: 'berline', fromPriceMinor: 5333, priceBasis: 'per_group', groupPriceMinor: 16000, groupSizeIncluded: 3 },
          { _id: 'van', fromPriceMinor: 3143, priceBasis: 'per_group', groupPriceMinor: 22000, groupSizeIncluded: 7 },
        ],
        ...over,
      });
    expect(toExperienceSummary(transfer(), '')).toMatchObject({ fromPrice: 160, priceUnit: 'vehicle' });
    expect(toExperienceSummary(transfer({ fromPriceOptionId: 'van' }), '')).toMatchObject({ fromPrice: 220, priceUnit: 'vehicle' });
    expect(toExperienceSummary(activity({ pricingModel: 'per_group', basePricePerGroup: 500 }), '')).toMatchObject({
      fromPrice: 500,
      priceUnit: 'vehicle',
    });
  });

  it('an activity marked per person whose options are all per group shows the group total (live transfer, 2026-11-08)', () => {
    const transfer = activity({
      pricingModel: 'per_person',
      fromPriceMinor: 3286,
      options: [
        { _id: 'in', title: 'RAK → hôtel' },
        { _id: 'out', title: 'Hôtel → RAK' },
      ],
      optionsSummary: [
        { _id: 'in', fromPriceMinor: 3286, priceBasis: 'per_group', groupPriceMinor: 15800, groupSizeIncluded: null },
        { _id: 'out', fromPriceMinor: 4000, priceBasis: 'per_group', groupPriceMinor: 15800, groupSizeIncluded: null },
      ],
    });
    expect(toExperienceSummary(transfer, '')).toMatchObject({ fromPrice: 158, priceUnit: 'vehicle' });
    // Mixed options keep the per-person figure.
    const mixed = activity({
      fromPriceMinor: 9000,
      options: [{ _id: 'g', title: 'Privé' }, { _id: 'p', title: 'Partagé' }],
      optionsSummary: [
        { _id: 'g', fromPriceMinor: 15000, priceBasis: 'per_group', groupPriceMinor: 60000 },
        { _id: 'p', fromPriceMinor: 9000, priceBasis: 'per_person', groupPriceMinor: null },
      ],
    });
    expect(toExperienceSummary(mixed, '')).toMatchObject({ fromPrice: 90, priceUnit: 'person' });
  });

  it('shows the clients’ rating (ratingStats), never the seeded editorial reviews', () => {
    const rated = activity({
      ratingStats: { avg: 4.5, total: 2 },
      displayRating: { avg: 3.67, total: 3, realTotal: 2, seededTotal: 1 },
    });
    expect(toExperienceSummary(rated, '').rating).toEqual({ average: 4.5, count: 2 });
    expect(toExperience(rated, '').rating).toEqual({ average: 4.5, count: 2 });
    const seededOnly = activity({ ratingStats: { avg: 0, total: 0 }, displayRating: { avg: 5, total: 4 } });
    expect(toExperienceSummary(seededOnly, '').rating).toBeUndefined();
    expect(toExperienceSummary(activity(), '').rating).toBeUndefined();
  });
});
