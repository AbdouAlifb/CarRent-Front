import { afterEach, describe, expect, it } from 'vitest';
import { setLocale } from '@/i18n';
import type { Experience, ExperiencePack, ExperienceSlot } from '@/services/domain';
import {
  boundsLabel,
  clampParty,
  daysFromSlots,
  defaultPack,
  eligibilityStorageKey,
  partyLabel,
  readSelection,
  resolveDate,
  resolveSelection,
  resolveTime,
  selectionParams,
  stepperLimits,
  switchPack,
} from './selection';
import { freeEntryState } from './useFreeEntry';

afterEach(() => setLocale('fr'));

const pack = (over: Partial<ExperiencePack> = {}): ExperiencePack => ({
  id: 'p1',
  label: 'Formule',
  price: 300,
  bounds: { min: 1, max: 8, fixed: false },
  infants: true,
  ...over,
});

const exp = (over: Partial<Experience> = {}): Experience =>
  ({
    id: 'e1',
    title: 'Médina',
    category: 'Culture',
    city: 'Essaouira',
    image: '',
    imageAlt: '',
    duration: '3 h',
    durationMinutes: 180,
    groupLabel: '',
    fromPrice: 300,
    priceUnit: 'person',
    gallery: [],
    cancellation: '',
    mode: '',
    place: '',
    description: '',
    included: '',
    excluded: '',
    bring: '',
    meetingPoint: '',
    pricing: 'per_person',
    maxGroup: 12,
    childPrice: 150,
    packs: [pack(), pack({ id: 'p2', bounds: { min: 2, max: 4, fixed: false }, infants: false, addonIds: ['a1'] })],
    addons: [
      { id: 'a0', label: 'Thé', price: 20 },
      { id: 'a1', label: 'Photo', price: 50 },
    ],
    languages: [],
    ...over,
  }) as Experience;

describe('URL selection and legacy aliases', () => {
  it('reads the new keys and writes them back', () => {
    const d = readSelection(
      new URLSearchParams('date=2026-12-01&time=15:00&pack=p2&adults=3&children=1&infants=1&options=a1'),
    );
    expect(d).toEqual({
      date: '2026-12-01',
      time: '15:00',
      packId: 'p2',
      adults: 3,
      children: 1,
      infants: 1,
      addonIds: ['a1'],
    });
    const p = selectionParams({ date: '2026-12-01', time: '15:00', packId: 'p2', adults: 3, children: 1, infants: 1, addonIds: ['a1'] });
    expect(p.toString()).toBe('date=2026-12-01&time=15%3A00&pack=p2&adults=3&children=1&infants=1&options=a1');
  });

  it('accepts the old checkout keys `date`, `time`, `pax`, `opt` (new keys win)', () => {
    expect(readSelection(new URLSearchParams('date=2026-12-01T00:00:00.000Z&time=09:00&pax=4&opt=p2'))).toMatchObject({
      date: '2026-12-01',
      time: '09:00',
      packId: 'p2',
      adults: 4,
      children: null,
    });
    expect(readSelection(new URLSearchParams('pax=4&adults=2&opt=p2&pack=p1'))).toMatchObject({ adults: 2, packId: 'p1' });
  });

  it('ignores malformed values', () => {
    expect(readSelection(new URLSearchParams('date=demain&time=25:00&adults=-1'))).toMatchObject({
      date: null,
      time: null,
      adults: null,
    });
  });

  it('starts on the server’s reference option (AC-06…AC-10), else the popular one, else the first', () => {
    const packs = [pack({ id: 'ground', popular: true }), pack({ id: 'flight' })];
    expect(defaultPack(exp({ packs, defaultPackId: 'flight' }))?.id).toBe('flight');
    expect(defaultPack(exp({ packs }))?.id).toBe('ground');
    expect(defaultPack(exp({ packs, defaultPackId: 'gone' }))?.id).toBe('ground');
    expect(defaultPack(exp({ packs: [pack({ id: 'a' }), pack({ id: 'b' })] }))?.id).toBe('a');
    // The URL without a pack resolves on it too.
    const sel = resolveSelection(exp({ packs, defaultPackId: 'flight' }), readSelection(new URLSearchParams('')), '2026-12-01');
    expect(sel.packId).toBe('flight');
  });
});

describe('participant bounds (AC-05)', () => {
  const e = exp();
  it('clamps adults + children to the option bounds, at least one adult', () => {
    expect(clampParty(e, e.packs[0], {})).toEqual({ adults: 2, children: 0, infants: 0 });
    expect(clampParty(e, e.packs[0], { adults: 0, children: 2 })).toEqual({ adults: 1, children: 2, infants: 0 });
    expect(clampParty(e, e.packs[0], { adults: 9 })).toEqual({ adults: 8, children: 0, infants: 0 });
    expect(clampParty(e, e.packs[0], { adults: 6, children: 5 })).toEqual({ adults: 6, children: 2, infants: 0 });
  });

  it('raises the party to the option minimum and drops infants the option does not take', () => {
    expect(clampParty(e, e.packs[1], { adults: 1, infants: 2 })).toEqual({ adults: 2, children: 0, infants: 0 });
    expect(clampParty(e, e.packs[1], { adults: 1, children: 1 })).toEqual({ adults: 1, children: 1, infants: 0 });
  });

  it('keeps infants (no seat) within the whole-party maximum', () => {
    expect(clampParty(e, e.packs[0], { adults: 6, children: 1, infants: 3 })).toEqual({ adults: 6, children: 1, infants: 1 });
  });

  it('a fixed option takes exactly its party; per group has no children', () => {
    const fixed = pack({ bounds: { min: 4, max: 4, fixed: true } });
    expect(clampParty(e, fixed, { adults: 1 })).toEqual({ adults: 4, children: 0, infants: 0 });
    const group = exp({ pricing: 'per_group', childPrice: null });
    expect(clampParty(group, pack({ bounds: { min: 1, max: 3, fixed: false } }), { adults: 2, children: 2 })).toEqual({
      adults: 2,
      children: 0,
      infants: 0,
    });
  });

  it('gives each stepper its limits for the current party', () => {
    expect(stepperLimits(e, e.packs[1], { adults: 2, children: 1, infants: 0 })).toEqual({
      adults: { min: 1, max: 3 },
      children: { min: 0, max: 2 },
      infants: { min: 0, max: 1 },
    });
  });

  it('labels the bounds only when they differ from the experience', () => {
    expect(boundsLabel(e, pack({ bounds: { min: 1, max: 12, fixed: false } }))).toBeNull();
    expect(boundsLabel(e, e.packs[1] as ExperiencePack)).toBe('De 2 à 4 personnes');
    expect(boundsLabel(e, pack({ bounds: { min: 1, max: 3, fixed: false } }))).toBe('Jusqu’à 3 personnes');
    expect(boundsLabel(e, pack({ bounds: { min: 2, max: 2, fixed: true } }))).toBe('2 personnes');
  });

  it('labels the party: French counts as before, English plurals (P12)', () => {
    const one = { adults: 1, children: 1, infants: 1 };
    expect(partyLabel(e, { adults: 2, children: 0, infants: 0 })).toBe('2 adultes');
    expect(partyLabel(e, one)).toBe('1 adulte · 1 enfant · 1 bébé');
    expect(partyLabel(exp({ pricing: 'per_group' }), { adults: 2, children: 1, infants: 2 })).toBe('3 passagers · 2 bébés');
    setLocale('en');
    expect(partyLabel(e, one)).toBe('1 adult · 1 child · 1 infant');
    expect(partyLabel(e, { adults: 2, children: 3, infants: 0 })).toBe('2 adults · 3 children');
    expect(partyLabel(exp({ pricing: 'per_group' }), { adults: 1, children: 0, infants: 0 })).toBe('1 passenger');
    expect(boundsLabel(e, e.packs[1] as ExperiencePack)).toBe('From 2 to 4 people');
    expect(boundsLabel(e, pack({ bounds: { min: 1, max: 3, fixed: false } }))).toBe('Up to 3 people');
    expect(boundsLabel(e, pack({ bounds: { min: 1, max: 1, fixed: true } }))).toBe('1 person');
  });
});

describe('departures from the server slots (AC-05)', () => {
  const slot = (date: string, time: string, packId: string | null, seatsLeft: number | null): ExperienceSlot => ({
    id: `${date}-${time}-${packId}`,
    date,
    time,
    packId,
    seatsLeft,
  });
  const slots = [
    slot('2026-12-01', '15:00', 'p1', 10),
    slot('2026-12-01', '10:00', 'p1', 10),
    slot('2026-12-01', '10:00', 'p1', 2), // duplicate row of the same departure
    slot('2026-12-02', '09:00', 'p2', 10),
    slot('2026-12-03', '10:00', null, 2),
    slot('2026-12-04', '10:00', 'p1', 0),
  ];

  it('builds the strip for the option and the party: open days, unique sorted times, few places', () => {
    const days = daysFromSlots(slots, '2026-12-01', 5, 'p1', 2);
    expect(days.map((d) => [d.date, d.available, d.low, d.times])).toEqual([
      ['2026-12-01', true, false, ['10:00', '15:00']],
      ['2026-12-02', false, false, []], // another option's departure
      ['2026-12-03', true, true, ['10:00']], // valid for any option, 2 seats left
      ['2026-12-04', false, false, []], // full
      ['2026-12-05', false, false, []],
    ]);
  });

  it('a larger party only keeps the departures with room for it', () => {
    const days = daysFromSlots(slots, '2026-12-01', 3, 'p1', 3);
    expect(days[0]?.times).toEqual(['10:00', '15:00']);
    expect(days[2]?.available).toBe(false);
  });

  it('keeps the chosen day and time when open, else the first ones', () => {
    const days = daysFromSlots(slots, '2026-12-01', 5, 'p1', 2);
    expect(resolveDate(days, '2026-12-03')).toBe('2026-12-03');
    expect(resolveDate(days, '2026-12-04')).toBe('2026-12-01');
    expect(resolveTime(days[0], '15:00')).toBe('15:00');
    expect(resolveTime(days[0], '18:00')).toBe('10:00');
    expect(resolveTime(undefined, '18:00')).toBeUndefined();
  });

  it('resolves a selection: known option, clamped party, add-ons of the option only', () => {
    const e = exp();
    const d = readSelection(new URLSearchParams('pack=p2&adults=1&options=a0,a1'));
    expect(resolveSelection(e, d, '2026-12-02', '09:00')).toEqual({
      experienceId: 'e1',
      date: '2026-12-02',
      time: '09:00',
      packId: 'p2',
      adults: 2,
      children: 0,
      infants: 0,
      addonIds: ['a1'],
    });
    expect(resolveSelection(e, readSelection(new URLSearchParams('pack=zz')), '2026-12-01').packId).toBe('p1');
  });

  it('switching option resets its add-ons, pickup and grant', () => {
    const sel = {
      ...resolveSelection(exp(), readSelection(new URLSearchParams('options=a0')), '2026-12-01'),
      pickup: { address: 'Riad' },
      grantId: 'g1',
    };
    expect(switchPack(sel, 'p2')).toMatchObject({ packId: 'p2', addonIds: [], pickup: undefined, grantId: undefined });
  });
});

describe('free-entry request gate (AC-04, L10)', () => {
  it('uses the legacy storage key, byte for byte', () => {
    expect(
      eligibilityStorageKey({ experienceId: 'act1', packId: 'opt1', date: '2026-11-02', adults: 2, children: 1, infants: 0 }),
    ).toBe('activity-eligibility:["act1","opt1",true,"2026-11-02",{"adults":2,"children":1,"infants":0}]');
  });

  it('blocks the payment while requested without a grant for this selection', () => {
    expect(freeEntryState(false, true, 'g1', undefined)).toEqual({ requested: false, grantId: null, blocked: false });
    expect(freeEntryState(true, false, null, undefined)).toEqual({ requested: false, grantId: null, blocked: false });
    expect(freeEntryState(true, true, null, undefined)).toMatchObject({ requested: true, blocked: true });
    const pending = { id: 'g1', status: 'pending' as const, used: false };
    expect(freeEntryState(true, false, 'g1', pending)).toMatchObject({ requested: true, grantId: null, blocked: true });
    const approved = { ...pending, status: 'approved' as const };
    expect(freeEntryState(true, false, 'g1', approved)).toEqual({ requested: true, grantId: 'g1', blocked: false });
    expect(freeEntryState(true, false, 'g1', { ...approved, used: true })).toMatchObject({ grantId: null, blocked: true });
    expect(freeEntryState(true, false, 'g1', { ...approved, status: 'rejected' })).toMatchObject({ blocked: true });
  });

  it('a changed selection has another key: the grant of the old one does not apply', () => {
    const approved = { id: 'g1', status: 'approved' as const, used: false };
    // The remembered id of the new key is absent (another selection), `wanted` carries over.
    expect(freeEntryState(true, true, null, approved)).toMatchObject({ grantId: null, blocked: true });
  });
});
