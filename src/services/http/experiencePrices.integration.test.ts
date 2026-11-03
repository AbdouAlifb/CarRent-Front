/**
 * Experience prices, cards and the cross-sell rail against the LOCAL backend (gap fixes AC-02, AC-06…AC-10,
 * API-ACT-1, API-ACT-16): option prices from `optionsSummary`, the reference option (`fromPriceOptionId`), the
 * clients' rating on the cards, and `GET /api/client/cross-sell/activities`.
 * Test data: `e2e/experience-fixtures.cjs` (two test activities in Essaouira) and the seeded Marrakech catalogue.
 * Skipped unless LOCAL_API_URL is set (`LOCAL_API_URL=http://127.0.0.1:5055 npm run test:api`).
 */
import { execFileSync } from 'node:child_process';
import { beforeAll, describe, expect, it } from 'vitest';
import type { Api } from '../api';
import { LOCAL_API_URL, dayFromToday, makeApi, must } from './__integration__/setup';

interface Fixture {
  activityId: string;
  publicId: string;
  reference: { activityId: string; publicId: string; options: { short: string; sunset: string; private: string } };
}

const fixtures = () =>
  JSON.parse(
    execFileSync('node', ['e2e/experience-fixtures.cjs', 'p6.api@cardnd.test'], {
      env: { ...process.env, LOCAL_API_URL },
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    })
      .trim()
      .split('\n')
      .pop() ?? '{}',
  ) as Fixture;

const ALL = { date: null, category: 'Toutes', duration: '' } as const;

describe.skipIf(!LOCAL_API_URL)('experience prices, cards and cross-sell (local API)', () => {
  let api: Api;
  let fx: Fixture;

  beforeAll(() => {
    fx = fixtures();
    api = makeApi();
  });

  it('option prices come from the server: price-plan options are priced (never 0), group options show their total', async () => {
    // The P6 activity: three options on the new price plans (adult 300 MAD), formerly «0 MAD / pers.».
    const medina = await api.experiences.get(fx.publicId);
    expect(medina.packs.map((p) => [p.price, p.basis])).toEqual([
      [300, 'per_person'],
      [300, 'per_person'],
      [300, 'per_person'],
    ]);
    // Seeded Ourika: the privatised day is one flat price for up to 6 (not «1 940 MAD / pers.»).
    const list = await api.experiences.list({ city: 'Marrakech', ...ALL });
    const ourika = await api.experiences.get(must(list.find((e) => /Ourika/.test(e.title))).id);
    expect(ourika.packs.map((p) => [p.label, p.price, p.basis, p.groupSize ?? null])).toEqual([
      [expect.stringMatching(/découverte/), 140, 'per_person', null],
      [expect.stringMatching(/complète/), 280, 'per_person', null],
      [expect.stringMatching(/privatisée/), 1940, 'per_group', 6],
    ]);
    expect(list.every((e) => e.fromPrice !== null && e.fromPrice > 0)).toBe(true);
  });

  it('starts on the reference option; its «dès» price, the group total and the quote agree', async () => {
    const ref = fx.reference;
    const e = await api.experiences.get(ref.publicId);
    expect(e.defaultPackId).toBe(ref.options.sunset);
    expect(e.packs.find((p) => p.popular)?.id).toBe(ref.options.short);
    expect(e).toMatchObject({ fromPrice: 400, priceUnit: 'person', rating: { average: 4.5, count: 2 } });
    expect(e.packs.map((p) => [p.id, p.price, p.basis, p.groupSize ?? null])).toEqual([
      [ref.options.short, 150, 'per_person', null],
      [ref.options.sunset, 400, 'per_person', null],
      [ref.options.private, 1200, 'per_group', 4],
    ]);
    const date = dayFromToday(12);
    const sel = { experienceId: e.id, date, adults: 2, children: 0, infants: 0, addonIds: [] };
    expect((await api.experiences.quote({ ...sel, packId: ref.options.sunset })).total).toBe(800);
    expect((await api.experiences.quote({ ...sel, packId: ref.options.private })).total).toBe(1200);
  });

  it('list cards carry the clients’ rating only (the seeded editorial review is not counted)', async () => {
    const list = await api.experiences.list({ city: 'Essaouira', ...ALL });
    const ref = must(list.find((e) => e.id === fx.reference.activityId));
    const medina = must(list.find((e) => e.id === fx.activityId));
    expect(ref).toMatchObject({ fromPrice: 400, rating: { average: 4.5, count: 2 } }); // displayRating would say 3.67 (3)
    expect(medina.rating).toBeUndefined();
    expect(medina.fromPrice).toBe(300);
    // No seeded Marrakech experience is rated yet: no card invents a score.
    expect((await api.experiences.list({ city: 'Marrakech', ...ALL })).every((e) => !e.rating)).toBe(true);
  });

  it('cross-sell: the city’s experiences with a departure in the stay, best rated first', async () => {
    const essaouira = await api.crossSell.experiences({ city: 'Essaouira', limit: 5 });
    expect(essaouira.map((e) => e.id)).toEqual([fx.reference.activityId, fx.activityId]);
    expect(essaouira[0]).toMatchObject({ fromPrice: 400, rating: { average: 4.5, count: 2 }, path: expect.stringMatching(/^\/activities\/essaouira\//) });
    // The endpoint sends the category id only: the card still names it, as the list does.
    const listed = await api.experiences.list({ city: 'Essaouira', ...ALL });
    for (const e of essaouira) expect(e.category).toBe(must(listed.find((x) => x.id === e.id)).category);
    expect(essaouira[0]?.category).not.toBe('');

    const stay = await api.crossSell.experiences({ city: 'Marrakech', from: dayFromToday(60), to: dayFromToday(63), limit: 3 });
    expect(stay).toHaveLength(3);
    expect(stay.every((e) => e.city === 'Marrakech')).toBe(true);
    // Case-insensitive city, the server's cap of 12.
    expect((await api.crossSell.experiences({ city: 'marrakech', limit: 50 })).length).toBe(8);
  });

  it('cross-sell: nothing for a city without experiences, an empty city, or days without departures', async () => {
    expect(await api.crossSell.experiences({ city: 'Casablanca' })).toEqual([]);
    expect(await api.crossSell.experiences({ city: '  ' })).toEqual([]);
    expect(await api.crossSell.experiences({ city: 'Essaouira', from: dayFromToday(400), to: dayFromToday(401) })).toEqual([]);
  });
});
