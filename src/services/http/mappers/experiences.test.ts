import { describe, expect, it } from 'vitest';
import {
  ActivitySchema,
  ActivityQuoteSchema,
  participantBounds,
  publicPath,
  toExperience,
  toExperienceQuote,
  toExperienceSlots,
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
