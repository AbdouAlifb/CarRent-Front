import { afterEach, describe, expect, it } from 'vitest';
import { getT, setLocale } from '@/i18n';
import type { Experience, ExperiencePack, ExperienceSelection } from '@/services/domain';
import {
  checkoutDefaults,
  checkoutSchema,
  coordsFromMapsLink,
  detailNeeds,
  driverRange,
  participantLabel,
  payBlockers,
  pickupChosen,
  toBookingInput,
  type CheckoutValues,
} from './checkout';
import { messages } from './i18n';

afterEach(() => setLocale('fr'));

const e = { id: 'e1', waiver: { required: true }, packs: [] } as unknown as Experience;
const party = { adults: 2, children: 1, infants: 0 };
const values = (over: Partial<CheckoutValues> = {}): CheckoutValues => ({
  ...checkoutDefaults(
    { id: 'u', name: 'Ali Abdou', email: 'ali@example.com', phone: '+212612345678', memberSince: '' },
    { ages: true, heights: false, weights: false, allocation: false, headcount: 3 },
    0,
  ),
  terms: true,
  waiver: true,
  ...over,
});
const issues = (pack: ExperiencePack | undefined, v: CheckoutValues, p = party) => {
  const r = checkoutSchema(e, pack, p).safeParse(v);
  return r.success ? [] : r.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`);
};

describe('checkout form (AC-01b)', () => {
  it('fills the contact from the account and needs the terms and the waiver', () => {
    const v = values({ ages: ['', '', ''] });
    expect(v).toMatchObject({ firstName: 'Ali', lastName: 'Abdou', email: 'ali@example.com' });
    expect(issues(undefined, { ...v, terms: false, waiver: false })).toEqual([
      'terms: Acceptez les conditions générales pour continuer.',
      'waiver: Acceptez la décharge du prestataire.',
    ]);
  });

  it('checks the provider questions', () => {
    const p = {
      id: 'p',
      label: '',
      price: 0,
      questions: [
        { key: 'diet', label: 'Régime', type: 'select', required: true, choices: ['Aucun'] },
        { key: 'at', label: 'Heure', type: 'time', required: false, choices: [] },
      ],
    } as ExperiencePack;
    expect(issues(p, values({ answers: {} }))).toEqual(['answers.diet: Réponse obligatoire.']);
    expect(issues(p, values({ answers: { diet: 'Viande', at: '9h' } }))).toEqual([
      'answers.diet: Choisissez une des réponses proposées.',
      'answers.at: Indiquez une heure au format HH:MM.',
    ]);
    expect(issues(p, values({ answers: { diet: 'Aucun', at: '09:30' } }))).toEqual([]);
  });

  it('asks ages where the option requires them: minimum age, adult companion', () => {
    const p = { id: 'p', label: '', price: 0, requirements: { minAge: 6, adultCompanion: true } } as ExperiencePack;
    expect(detailNeeds(p, party)).toMatchObject({ ages: true, heights: false, headcount: 3 });
    expect(issues(p, values({ ages: ['40', '', '5'] }))).toEqual([
      'ages.1: Âge en années (0 à 120).',
      'ages.2: Âge minimum : 6 ans.',
    ]);
    expect(issues(p, values({ ages: ['16', '15', '8'] }))).toEqual([
      'ages.0: Un accompagnateur adulte (18 ans ou plus) est obligatoire.',
    ]);
    expect(issues(p, values({ ages: ['40', '38', '8'] }))).toEqual([]);
  });

  it('self-drive: drivers first with their minimum age; driver count from the vehicles', () => {
    const p = {
      id: 'p',
      label: '',
      price: 0,
      vehicleAllocation: { peoplePerVehicle: 2, maxVehicles: 4, driverMinAge: 16, passengerMinAge: 6 },
    } as ExperiencePack;
    expect(driverRange(p, 3)).toEqual({ min: 2, max: 3 });
    expect(issues(p, values({ drivers: 2, ages: ['40', '15', '5'] }))).toEqual([
      'ages.1: Conducteur : 16 ans minimum.',
      'ages.2: Passager : 6 ans minimum.',
    ]);
    const sel = { experienceId: 'e1', date: '2026-12-01', packId: 'p', adults: 3, children: 0, addonIds: [] } as ExperienceSelection;
    const input = toBookingInput(sel, p, values({ drivers: 2, ages: ['40', '35', '30'] }), 'EUR');
    expect(input).toMatchObject({
      ages: [40, 35, 30],
      vehicleAllocation: { driverAges: [40, 35], passengerAges: [30] },
      currency: 'EUR',
      waiverAccepted: true,
    });
  });

  it('sends only the answered questions and no ages when none are asked', () => {
    const p = {
      id: 'p',
      label: '',
      price: 0,
      questions: [{ key: 'room', label: 'Chambre', type: 'text', required: false, choices: [] }],
    } as ExperiencePack;
    const sel = { experienceId: 'e1', date: '2026-12-01', packId: 'p', adults: 2, children: 0, addonIds: [] } as ExperienceSelection;
    const input = toBookingInput(sel, p, values({ answers: { room: '  ' } }), 'MAD');
    expect(input.answers).toEqual({});
    expect(input.ages).toBeUndefined();
    expect(input.vehicleAllocation).toBeUndefined();
  });
});

describe('checkout form in English (P12)', () => {
  it('reads the errors in the language of the validation', () => {
    setLocale('en');
    const p = { id: 'p', label: '', price: 0, requirements: { minAge: 6, adultCompanion: true } } as ExperiencePack;
    expect(issues(undefined, { ...values(), terms: false, waiver: false, firstName: ' ' })).toEqual([
      'firstName: Enter your first name.',
      'terms: Accept the terms and conditions to continue.',
      'waiver: Accept the provider’s waiver.',
    ]);
    expect(issues(p, values({ ages: ['40', '', '5'] }))).toEqual(['ages.1: Age in years (0 to 120).', 'ages.2: Minimum age: 6.']);
    expect(issues(p, values({ ages: ['16', '15', '8'] }))).toEqual(['ages.0: An adult companion (18 or over) is required.']);
  });

  it('French ages: 1 is now singular, 0 keeps the former «0 ans»', () => {
    expect(issues({ id: 'p', label: '', price: 0, requirements: { minAge: 1 } } as ExperiencePack, values({ ages: ['40', '0', '9'] }))).toEqual([
      'ages.1: Âge minimum : 1 an.',
    ]);
    const fr = getT(messages, 'fr');
    expect([0, 1, 6].map((count) => fr('details.minAge', { count }))).toEqual([
      'Âge minimum 0 ans.',
      'Âge minimum 1 an.',
      'Âge minimum 6 ans.',
    ]);
  });

  it('labels each participant (adults, then children, then infants)', () => {
    const p = { adults: 1, children: 1, infants: 1 };
    expect([0, 1, 2].map((i) => participantLabel(i, p))).toEqual([
      'Participant 1 · adulte',
      'Participant 2 · enfant',
      'Participant 3 · bébé',
    ]);
    setLocale('en');
    expect(participantLabel(2, p)).toBe('Participant 3 · infant');
  });
});

describe('payment gate', () => {
  const quote = { lines: [], total: 600, participants: 3, paymentMode: 'full' as const, bookable: true, blockedBy: null };
  it('blocks on a closed day, a pending free entry, a missing pickup, a closed departure, no quote', () => {
    const base = { quote, quoteLoading: false, dayOpen: true, pickupNeeded: false, pickupChosen: false, eligibilityBlocked: false };
    expect(payBlockers(base)).toEqual([]);
    expect(payBlockers({ ...base, dayOpen: false, eligibilityBlocked: true })).toEqual(['day', 'eligibility']);
    expect(payBlockers({ ...base, pickupNeeded: true })).toEqual(['pickup']);
    expect(payBlockers({ ...base, quote: { ...quote, blockedBy: 'cutoff' } })).toEqual(['cutoff']);
    expect(payBlockers({ ...base, quote: undefined })).toEqual(['quote']);
  });

  it('knows when a pickup is chosen for each coverage', () => {
    const list = { coverage: 'place_list' as const, places: [] };
    expect(pickupChosen(undefined, undefined)).toBe(true);
    expect(pickupChosen(list, { address: 'x' })).toBe(false);
    expect(pickupChosen(list, { placeId: 'p', address: 'x' })).toBe(true);
    expect(pickupChosen({ coverage: 'on_confirmation', places: [] }, { address: ' Riad ' })).toBe(true);
    expect(pickupChosen({ coverage: 'radius', places: [] }, { address: 'Riad' })).toBe(false);
    expect(pickupChosen({ coverage: 'radius', places: [] }, { address: 'Riad', lat: 31.5, lng: -9.7 })).toBe(true);
  });
});

describe('hotel location from a Google Maps link', () => {
  it('reads the usual link forms', () => {
    expect(coordsFromMapsLink('https://www.google.com/maps/place/Riad/@31.5125,-9.77,17z/data=!3d31.5126!4d-9.7701')).toEqual({
      lat: 31.5126,
      lng: -9.7701,
    });
    expect(coordsFromMapsLink('https://maps.google.com/?q=31.63,-7.99')).toEqual({ lat: 31.63, lng: -7.99 });
    expect(coordsFromMapsLink('https://www.google.com/maps/@31.6,-8.0,15z')).toEqual({ lat: 31.6, lng: -8 });
    expect(coordsFromMapsLink('31.51, -9.76')).toEqual({ lat: 31.51, lng: -9.76 });
  });
  it('refuses links without a position', () => {
    expect(coordsFromMapsLink('https://maps.app.goo.gl/AbCdEf')).toBeNull();
    expect(coordsFromMapsLink('https://maps.google.com/?q=0,0')).toBeNull();
    expect(coordsFromMapsLink('https://maps.google.com/?q=120,10')).toBeNull();
  });
});
