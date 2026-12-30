/**
 * Client referral coupon (« 50 MAD offerts », 2026-12-30) over http against a scripted fetch: the check routes a
 * CDN- code to /api/client-coupons (signed in), « Mes coupons », the checkout offer, the quote's coupon block and
 * the refusals in our wording.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { setLocale } from '@/i18n';
import { createHttpApi } from './createHttpApi';
import { isReferralCode, referralMessage, toBestCoupon, toMyCoupons } from './mappers/payments';
import { toQuote, toQuoteCoupon } from './mappers/bookings';

const CAR = '64b000000000000000000001';
type Call = { method: string; path: string; query: URLSearchParams; json?: unknown };

function backend(over: Record<string, (c: Call) => [number, unknown]> = {}) {
  const calls: Call[] = [];
  const routes: Record<string, (c: Call) => [number, unknown]> = {
    [`GET /api/client/cars/${CAR}`]: () => [
      200,
      { _id: CAR, brand: 'Renault', subBrand: 'Clio', city: 'Marrakech', pricePerDay: 299, deposit: 5000, agencyId: 'a1' },
    ],
    'GET /api/categories': () => [200, []],
    'GET /api/client/agencies/a1': () => [404, { message: 'not found' }],
    'GET /api/config/platform': () => [
      200,
      {
        onlinePaymentMode: 'full',
        minRentalDays: 1,
        referralCoupon: { enabled: true, amountMad: 50, validityMonths: 6, minRentalSubtotalMad: 400 },
      },
    ],
    'GET /api/client-coupons/check': (c) =>
      c.query.get('code') === 'CDN-K7M4PQ'
        ? [200, { ok: true, code: 'CDN-K7M4PQ', role: 'friend', amountMad: 50 }]
        : [200, { ok: false, reason: 'not_new_client', message: 'Ce code est réservé aux nouveaux clients.' }],
    'GET /api/client-coupons/mine': () => [
      200,
      {
        enabled: true,
        amountMad: 50,
        minRentalSubtotalMad: 400,
        coupons: [
          {
            id: 'c1',
            code: 'CDN-K7M4PQ',
            amountMad: 50,
            expiresAt: '2027-06-30T10:00:00.000Z',
            issuedAt: '2026-12-30T10:00:00.000Z',
            state: 'available',
            ownerUsed: true,
            friendsCount: 2,
            shareable: true,
            shareUrl: 'https://cardnd.com/?coupon=CDN-K7M4PQ',
          },
        ],
      },
    ],
    'GET /api/client-coupons/best': () => [
      200,
      { coupon: { code: 'cdn-k7m4pq', amountMad: 50, role: 'owner', expiresAt: '2027-06-30T10:00:00.000Z' } },
    ],
    'POST /api/reservations/quote': (c) => {
      const code = (c.json as { couponCode?: string }).couponCode;
      return [
        200,
        code
          ? {
              totalPrice: 1146,
              platformFee: 106,
              agencyRevenue: 1040,
              deliveryFee: 0,
              nights: 4,
              coupon: { ok: true, code, role: 'owner', amountMad: 50 },
            }
          : { totalPrice: 1196, platformFee: 156, agencyRevenue: 1040, deliveryFee: 0, nights: 4, coupon: null },
      ];
    },
    ...over,
  };
  const fetchImpl = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input));
    const method = init?.method ?? 'GET';
    const call: Call = {
      method,
      path: url.pathname,
      query: url.searchParams,
      json: typeof init?.body === 'string' ? JSON.parse(init.body) : undefined,
    };
    calls.push(call);
    const route = routes[`${method} ${url.pathname}`];
    if (!route) return Response.json({ message: 'no route' }, { status: 404 });
    const [status, body] = route(call);
    return Response.json(body, { status });
  }) as typeof fetch;
  return { calls, api: createHttpApi({ baseUrl: 'http://127.0.0.1:5055', fetchImpl }) };
}

const search = {
  city: 'Marrakech',
  kind: 'car' as const,
  start: '2026-11-13',
  end: '2026-11-17',
  pickupTime: '10:00',
  returnTime: '10:00',
  delivery: false,
};

const signIn = () => {
  localStorage.setItem('jwt_token', 'x.e30.y');
  localStorage.setItem('auth_client', JSON.stringify({ clientId: 'c1', clientname: 'Ali Abdou', email: 'ali@example.com' }));
};

describe('referral coupon over http', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => setLocale('fr'));

  it('recognises the code shape only (partner codes keep their own endpoint)', () => {
    expect(isReferralCode(' cdn-k7m4pq ')).toBe(true);
    expect(isReferralCode('BIENVENUE10')).toBe(false);
    expect(isReferralCode('CDN-K7M4')).toBe(false);
  });

  it('a referral code needs a session, then is checked by /api/client-coupons', async () => {
    const guest = backend();
    await expect(guest.api.coupons.check('CDN-K7M4PQ')).rejects.toMatchObject({
      message: 'Connectez-vous pour utiliser ce coupon.',
    });
    expect(guest.calls.some((c) => c.path === '/api/client-coupons/check')).toBe(false);

    signIn();
    const b = backend();
    await expect(b.api.coupons.check(' cdn-k7m4pq', 'activity')).resolves.toEqual({
      code: 'CDN-K7M4PQ',
      label: 'Coupon Cardnd',
      pct: 0,
      kind: 'referral',
      amountMad: 50,
    });
    expect(b.calls.find((c) => c.path === '/api/client-coupons/check')?.query.get('kind')).toBe('activity');
    expect(b.calls.some((c) => c.path === '/api/coupons/check')).toBe(false);
    await expect(b.api.coupons.check('CDN-AAAAAA')).rejects.toMatchObject({
      message: 'Ce code est réservé aux nouveaux clients. Utilisez votre propre coupon.',
    });
  });

  it('« Mes coupons » and the checkout offer', async () => {
    signIn();
    const b = backend();
    const mine = await b.api.coupons.mine();
    expect(mine.coupons[0]).toMatchObject({ code: 'CDN-K7M4PQ', state: 'available', ownerUsed: true, friendsCount: 2 });
    await expect(b.api.coupons.best('vehicle', 'cdn-zzzzzz')).resolves.toEqual({
      code: 'CDN-K7M4PQ',
      amountMad: 50,
      role: 'owner',
      expiresAt: '2027-06-30T10:00:00.000Z',
    });
    expect(b.calls.find((c) => c.path === '/api/client-coupons/best')?.query.get('friendCode')).toBe('CDN-ZZZZZZ');
  });

  it('no offer for a guest (no call)', async () => {
    const b = backend();
    await expect(b.api.coupons.best('vehicle')).resolves.toBeNull();
    expect(b.calls.some((c) => c.path === '/api/client-coupons/best')).toBe(false);
  });

  it('the quote sends the referral code and shows it as a discount line', async () => {
    signIn();
    const b = backend();
    const q = await b.api.vehicles.quote(CAR, search, 'MAD', 'CDN-K7M4PQ');
    expect((b.calls.find((c) => c.path === '/api/reservations/quote')?.json as { couponCode?: string }).couponCode).toBe(
      'CDN-K7M4PQ',
    );
    expect(q.total).toBe(1146);
    expect(q.coupon).toEqual({ ok: true, code: 'CDN-K7M4PQ', amountMad: 50 });
    expect(q.lines.find((l) => l.label === 'Coupon Cardnd')).toMatchObject({ kind: 'discount', amount: 50 });
    // The rental line still shows the price before the coupon.
    expect(q.lines[0]?.amount).toBe(1196);

    const plain = await b.api.vehicles.quote(CAR, search, 'MAD', 'BIENVENUE10');
    expect((b.calls.filter((c) => c.path === '/api/reservations/quote').at(-1)?.json as object)).not.toHaveProperty(
      'couponCode',
    );
    expect(plain.coupon).toBeUndefined();
  });

  it('the platform config carries the referral switch', async () => {
    const b = backend();
    const cfg = await b.api.config.get();
    expect(cfg.referralCoupon).toEqual({ enabled: true, amountMad: 50, validityMonths: 6, minRentalSubtotalMad: 400 });
  });
});

describe('referral mappers', () => {
  afterEach(() => setLocale('fr'));

  it('refusal reasons in the current language, the server text as a fallback', () => {
    expect(referralMessage('below_min_subtotal', null, 400)).toBe('Ce coupon s’applique aux réservations de 400 MAD minimum.');
    expect(referralMessage('weird', 'Texte serveur')).toBe('Texte serveur');
    setLocale('en');
    expect(referralMessage('expired')).toBe('This coupon has expired.');
  });

  it('a refused quote coupon keeps the totals untouched', () => {
    const c = toQuoteCoupon({ ok: false, reason: 'commission_too_low', message: 'x' });
    expect(c).toEqual({ ok: false, reason: 'commission_too_low', message: 'Ce coupon ne s’applique pas à cette réservation.' });
    const q = toQuote(
      { days: 4, totalPrice: 1196, platformFee: 156, deliveryFee: 0, coupon: c },
      {
        pickupTime: '10:00',
        returnTime: '10:00',
        delivery: false,
        freeDelivery: false,
        deposit: 0,
        paymentMode: 'full',
        longStay: { enabled: false, weeklyPct: 0, monthlyPct: 0 },
        isEstimate: false,
      },
    );
    expect(q.total).toBe(1196);
    expect(q.lines.some((l) => l.kind === 'discount')).toBe(false);
  });

  it('unknown states read as void; an empty offer is null', () => {
    expect(toMyCoupons({ coupons: [{ id: 'x', code: 'CDN-AAAAAA', state: 'bogus' }] }).coupons[0]?.state).toBe('void');
    expect(toBestCoupon({ coupon: null })).toBeNull();
  });
});
