/**
 * B12.4 — the storefront stops computing an activity price and asks the server.
 *
 * The seam under test is `fetchActivityQuote`: what it sends (choices only, never an
 * amount) and what it hands the checkout back. The arithmetic itself is the backend's
 * and is covered by `activityQuoteAndPublicView.test.js`; the point of these tests is
 * that the client can no longer disagree with it.
 */
import axios from 'axios';
import { fetchActivityQuote, quoteTotal } from '../activityQuote';

jest.mock('axios');
const mockedPost = axios.post as jest.Mock;

const serverQuote = {
  activityId: 'a1',
  optionId: 'o1',
  scheduleId: null,
  slotId: null,
  currency: 'MAD',
  totalMinor: 158000,
  total: 1580,
  platformFeeMinor: 22500,
  agencyRevenueMinor: 135500,
  seats: 3,
  breakdown: [
    { kind: 'participant', label: 'Adulte', quantity: 2, unitMinor: 60000, amountMinor: 120000 },
    { kind: 'participant', label: 'Enfant', quantity: 1, unitMinor: 30000, amountMinor: 30000 },
    { kind: 'addon', label: 'Déjeuner', quantity: 1, unitMinor: 8000, amountMinor: 8000 },
  ],
  compareAtMinor: 180000,
  pickupSelection: null,
  bookable: true,
  cutoffAt: null,
  snapshot: {},
};

beforeEach(() => mockedPost.mockReset());

test('it sends only the client\'s CHOICES — never a price', async () => {
  mockedPost.mockResolvedValue({ data: serverQuote });

  await fetchActivityQuote('a1', {
    optionId: 'o1',
    slotId: 'sl1',
    date: '2026-09-08',
    participants: 2,
    children: 1,
    selectedAddonNames: ['Déjeuner'],
  });

  const [url, body] = mockedPost.mock.calls[0];
  expect(url).toContain('/api/client/activities/a1/quote');
  expect(body).toEqual({
    optionId: 'o1',
    slotId: 'sl1',
    date: '2026-09-08',
    participantCount: { adults: 2, children: 1, infants: 0 },
    selectedAddons: [{ name: 'Déjeuner' }],
  });
  // Nothing resembling an amount may leave the browser.
  expect(JSON.stringify(body)).not.toMatch(/price|total|amount|Minor/i);
});

test('it returns the server figures untouched, in major units for display', async () => {
  mockedPost.mockResolvedValue({ data: serverQuote });
  const quote = await fetchActivityQuote('a1', { date: '2026-09-08', participants: 2, children: 1 });

  expect(quoteTotal(quote)).toBe(1580);
  expect(quote!.compareAt).toBe(1800);
  expect(quote!.seats).toBe(3);
  expect(quote!.bookable).toBe(true);
  expect(quote!.lines).toHaveLength(3);
  expect(quote!.lines[0]).toMatchObject({ label: 'Adulte', quantity: 2, unit: 600, amount: 1200 });
});

test('an unpriceable selection surfaces the server\'s French reason, not a silent 0', async () => {
  mockedPost.mockRejectedValue({
    response: { status: 409, data: { message: 'Aucun tarif n\'est disponible pour cette date' } },
  });
  await expect(fetchActivityQuote('a1', { date: '2027-01-01', participants: 2 }))
    .rejects.toMatchObject({ message: 'Aucun tarif n\'est disponible pour cette date', status: 409 });
});

test('a quote with no total is not a free booking', () => {
  expect(quoteTotal(null)).toBeNull();
});

/**
 * The card and the option list cannot each fire a quote — they show many prices at
 * once. They read the "from" figures the server already put in the public payload,
 * which are computed by the same domain code the quote uses.
 */
describe('server-computed display prices', () => {
  const { activityFromPrice, optionFromPrice } = require('../activityQuote');

  test('the card price comes from the payload, not from a local scan of the tiers', () => {
    expect(activityFromPrice({ fromPriceMinor: 45000 })).toBe(450);
    // Nothing priced ⇒ null, so the card renders "—" rather than a confident 0.
    expect(activityFromPrice({ fromPriceMinor: null })).toBeNull();
    expect(activityFromPrice(null)).toBeNull();
  });

  test('a flat pack row prints its real group total, not the divided figure', () => {
    // `fromPriceMinor` divides a 160 MAD private transfer for 3 down to 53 MAD so a CARD
    // can compare it with the per-person options beside it. The row where the client
    // chooses must show the 160.
    const { optionPrice } = require('../activityQuote');
    const activity = {
      optionsSummary: [
        { _id: 'grp', fromPriceMinor: 5333, priceBasis: 'per_group', groupPriceMinor: 16000, groupSizeIncluded: 3 },
        { _id: 'pp', fromPriceMinor: 60000, priceBasis: 'per_person' },
      ],
    };
    expect(optionPrice(activity, 'grp')).toEqual({ amount: 160, basis: 'per_group', included: 3 });
    expect(optionPrice(activity, 'pp')).toEqual({ amount: 600, basis: 'per_person', included: null });
    expect(optionPrice(activity, 'nope').amount).toBeNull();
  });

  test('an option row reads its own from-price out of optionsSummary', () => {
    const activity = {
      optionsSummary: [
        { _id: 'o1', fromPriceMinor: 60000 },
        { _id: 'o2', fromPriceMinor: null },
      ],
    };
    expect(optionFromPrice(activity, 'o1')).toBe(600);
    expect(optionFromPrice(activity, 'o2')).toBeNull();
    expect(optionFromPrice(activity, 'missing')).toBeNull();
  });
});

test('verified free admissions retain their count for an honest checkout breakdown',async()=>{
 mockedPost.mockResolvedValueOnce({data:{...serverQuote,breakdown:[{kind:'participant',label:'10+ (1 gratuité vérifiée)',quantity:2,freeCount:1,unitMinor:56200,amountMinor:56200}]}});
 const quote=await fetchActivityQuote('a1',{participants:2,date:'2099-01-01'});
 expect(quote?.lines[0]).toMatchObject({quantity:2,freeCount:1,unit:562,amount:562});
});
