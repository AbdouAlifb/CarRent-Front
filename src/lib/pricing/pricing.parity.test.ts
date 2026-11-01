// @vitest-environment node
/**
 * Parity: the front-end estimate (lib/pricing) against the BACKEND's own pricing code, on the same
 * inputs. The backend's `getReservationQuote` controller is loaded from CarRent-back with its real
 * pricing chain (resolveReservationPricing, resolveCarStayPricing, resolveBikeStayPricing,
 * resolveDeliveryFee, pickLongStayDiscount, computeStayPrice, buildCampaignIntervals,
 * splitReservationCommission, rentalDaysForPricing, configService, resolveEntryForYear); only the
 * database reads (models) and unrelated services are replaced by in-memory fakes.
 *
 * Skipped when no backend folder is found (CI without CarRent-back): BACKEND_DIR, else ../CarRent-back
 * or ../backend next to CarRent-Web.
 */
import fs from 'node:fs';
import Module, { createRequire } from 'node:module';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  PricingError,
  quoteReservation,
  type PricingCampaign,
  type PricingMatrixEntry,
  type PricingRequest,
  type PricingVehicle,
} from './reservationPricing';

const CONTROLLER = path.join('controllers', 'reservationController.js');
// BACKEND_DIR, else a CarRent-back checkout next to CarRent-Web (or the cloud workspace's copy).
const BACKEND_DIR =
  [
    process.env.BACKEND_DIR,
    path.resolve(process.cwd(), '../CarRent-back'),
    path.resolve(process.cwd(), '../backend'),
  ].find((d): d is string => !!d && fs.existsSync(path.join(d, CONTROLLER))) ?? '';
const HAS_BACKEND = BACKEND_DIR !== '';

/* ── Case table ─────────────────────────────────────────────────────────── */

interface Case {
  name: string;
  vehicle: PricingVehicle;
  req: PricingRequest;
  longStay?: { enabled: boolean; weeklyPct: number; monthlyPct: number };
  minRentalDays?: number;
  freeCityDelivery?: boolean;
  matrix?: PricingMatrixEntry & { yearOverrides?: { year: number; pricePerDay: number; basePricePerDay: number }[] };
  campaign?: PricingCampaign;
  agencyDelivery?: { enabled: boolean; price: number };
  registrationYear?: number;
}

const CAR: PricingVehicle = { type: 'car', pricePerDay: 299, basePricePerDay: 260, minRentalDays: 1 };
const CAR_ODD: PricingVehicle = { type: 'car', pricePerDay: 299.5, basePricePerDay: 260.43, minRentalDays: 1 };
const BIKE: PricingVehicle = {
  type: 'bike',
  pricePerDay: 920,
  basePricePerDay: 800,
  minRentalDays: 1,
  pricingTiers: [
    { days: 1, pricePerDay: 920, basePricePerDay: 800 },
    { days: 3, pricePerDay: 805, basePricePerDay: 700 },
    { days: 7, pricePerDay: 690, basePricePerDay: 600 },
  ],
};
const LS_ON = { enabled: true, weeklyPct: 10, monthlyPct: 20 };
const LS_OFF = { enabled: false, weeklyPct: 10, monthlyPct: 20 };
const r = (
  startDate: string,
  returnDate: string,
  pickupTime = '10:00',
  returnTime = '10:00',
  rentalType: PricingRequest['rentalType'] = 'pickup',
): PricingRequest => ({
  startDate,
  returnDate,
  pickupTime,
  returnTime,
  rentalType,
});

const CASES: Case[] = [
  { name: 'short: 3 days', vehicle: CAR, req: r('2027-03-01', '2027-03-04'), longStay: LS_ON },
  { name: 'short: 1 day', vehicle: CAR, req: r('2027-03-01', '2027-03-02'), longStay: LS_ON },
  { name: '6 days (no discount)', vehicle: CAR, req: r('2027-03-01', '2027-03-07'), longStay: LS_ON },
  { name: '7 days (weekly)', vehicle: CAR, req: r('2027-03-01', '2027-03-08'), longStay: LS_ON },
  {
    name: '6 days + late return = 7 billable (weekly)',
    vehicle: CAR,
    req: r('2027-03-01', '2027-03-07', '10:00', '13:00'),
    longStay: LS_ON,
  },
  { name: '27 days (weekly)', vehicle: CAR, req: r('2027-03-01', '2027-03-28'), longStay: LS_ON },
  { name: '28 days (monthly)', vehicle: CAR, req: r('2027-03-01', '2027-03-29'), longStay: LS_ON },
  { name: '28 days, long stay off', vehicle: CAR, req: r('2027-03-01', '2027-03-29'), longStay: LS_OFF },
  {
    name: 'late return 1 h 59 (no extra day)',
    vehicle: CAR,
    req: r('2027-03-01', '2027-03-04', '10:00', '11:59'),
    longStay: LS_ON,
  },
  {
    name: 'late return 2 h (extra day)',
    vehicle: CAR,
    req: r('2027-03-01', '2027-03-04', '10:00', '12:00'),
    longStay: LS_ON,
  },
  {
    name: 'odd price 299.5 × 3 (ceil on the total)',
    vehicle: CAR_ODD,
    req: r('2027-03-01', '2027-03-04'),
    longStay: LS_ON,
  },
  { name: 'odd price, 7 days weekly', vehicle: CAR_ODD, req: r('2027-03-01', '2027-03-08'), longStay: LS_ON },
  {
    name: 'delivery, agency fee 150',
    vehicle: CAR,
    req: r('2027-03-01', '2027-03-04', '10:00', '10:00', 'delivery'),
    longStay: LS_ON,
    agencyDelivery: { enabled: true, price: 150 },
  },
  {
    name: 'delivery, agency delivery off',
    vehicle: CAR,
    req: r('2027-03-01', '2027-03-04', '10:00', '10:00', 'delivery'),
    longStay: LS_ON,
    agencyDelivery: { enabled: false, price: 150 },
  },
  {
    name: 'delivery, free city delivery',
    vehicle: CAR,
    req: r('2027-03-01', '2027-03-04', '10:00', '10:00', 'delivery'),
    longStay: LS_ON,
    freeCityDelivery: true,
    agencyDelivery: { enabled: true, price: 150 },
  },
  {
    name: 'delivery + 28 days monthly',
    vehicle: CAR,
    req: r('2027-03-01', '2027-03-29', '09:00', '09:00', 'delivery'),
    longStay: LS_ON,
    agencyDelivery: { enabled: true, price: 150 },
  },
  { name: 'bike 1 day (base tier)', vehicle: BIKE, req: r('2027-03-01', '2027-03-02'), longStay: LS_ON },
  { name: 'bike 2 days (no tier ≤ 2 beyond 1)', vehicle: BIKE, req: r('2027-03-01', '2027-03-03'), longStay: LS_ON },
  { name: 'bike 5 days (3-day tier)', vehicle: BIKE, req: r('2027-03-01', '2027-03-06'), longStay: LS_ON },
  {
    name: 'bike 6 days + late return = 7 (7-day tier + weekly)',
    vehicle: BIKE,
    req: r('2027-03-01', '2027-03-07', '10:00', '12:30'),
    longStay: LS_ON,
  },
  { name: 'bike 28 days, long stay off', vehicle: BIKE, req: r('2027-03-01', '2027-03-29'), longStay: LS_OFF },
  {
    name: 'matrix price (car), year override',
    vehicle: CAR,
    req: r('2027-03-01', '2027-03-05'),
    longStay: LS_ON,
    registrationYear: 2025,
    matrix: {
      pricePerDay: 320,
      basePricePerDay: 278,
      minRentalDays: 1,
      deliveryFee: 0,
      yearOverrides: [{ year: 2025, pricePerDay: 340, basePricePerDay: 296 }],
    },
  },
  {
    name: 'matrix delivery fee wins over the agency',
    vehicle: CAR,
    req: r('2027-03-01', '2027-03-05', '10:00', '10:00', 'delivery'),
    longStay: LS_ON,
    matrix: { pricePerDay: 320, basePricePerDay: 278, minRentalDays: 1, deliveryFee: 90 },
    agencyDelivery: { enabled: true, price: 150 },
  },
  {
    name: 'seasonal: campaign over the stay (car)',
    vehicle: CAR,
    req: r('2027-07-01', '2027-07-05'),
    longStay: LS_ON,
    campaign: { pricePerDay: 399 },
  },
  {
    name: 'seasonal: campaign + extra day at the base price (car)',
    vehicle: CAR,
    req: r('2027-07-01', '2027-07-05', '10:00', '13:00'),
    longStay: LS_ON,
    campaign: { pricePerDay: 399 },
  },
  {
    name: 'seasonal: campaign 8 days weekly (car)',
    vehicle: CAR,
    req: r('2027-07-01', '2027-07-09'),
    longStay: LS_ON,
    campaign: { pricePerDay: 399 },
  },
  {
    name: 'seasonal: bike campaign tiers',
    vehicle: BIKE,
    req: r('2027-07-01', '2027-07-05'),
    longStay: LS_ON,
    campaign: { pricePerDay: 990, pricingTiers: [{ days: 3, pricePerDay: 870 }] },
  },
  {
    name: 'min days: platform floor 3, 2 days asked',
    vehicle: CAR,
    req: r('2027-03-01', '2027-03-03'),
    longStay: LS_ON,
    minRentalDays: 3,
  },
  {
    name: 'min days: 2 days + late return = 3 billable passes',
    vehicle: CAR,
    req: r('2027-03-01', '2027-03-03', '10:00', '14:00'),
    longStay: LS_ON,
    minRentalDays: 3,
  },
  {
    name: 'min days: vehicle 5 over platform 1',
    vehicle: { ...CAR, minRentalDays: 5 },
    req: r('2027-03-01', '2027-03-04'),
    longStay: LS_ON,
  },
];

/* ── Backend harness ────────────────────────────────────────────────────── */

type Quote = { status: number; body: Record<string, unknown> };
type BackendQuote = (c: Case) => Promise<Quote>;

/** A mongoose-like query: awaitable, with `.lean()`, `.select()`, `.populate()`. */
function query<T>(value: T) {
  const p = Promise.resolve(value) as Promise<T> & Record<string, unknown>;
  p.lean = () => query(value);
  p.select = () => query(value);
  p.populate = () => query(value);
  p.sort = () => query(value);
  return p;
}

/** Anything else the controller imports: inert. */
function inert(): unknown {
  const fn = () => Promise.resolve(undefined);
  return new Proxy(fn, {
    get: (_t, key) => (key === '__esModule' ? false : key === 'then' ? undefined : inert()),
    apply: () => Promise.resolve(undefined),
    construct: () => ({}),
  });
}

function loadBackend(): BackendQuote {
  const breq = createRequire(path.join(BACKEND_DIR, 'package.json'));
  const REAL = new Set(
    [
      'controllers/reservationController.js',
      'services/pricingService.js',
      'services/timeUtils.js',
      'services/configService.js',
      'services/pricingMatrixService.js',
      'utiles/rentalDays.js',
    ].map((f) => path.join(BACKEND_DIR, f)),
  );

  let current = CASES[0] as Case;
  // Bikes reference their brand by ObjectId (cars by name): resolveBrandSlugs reads the Brand doc.
  const { Types } = breq('mongoose') as { Types: { ObjectId: new (id: string) => unknown } };
  const BIKE_BRAND = new Types.ObjectId('64b000000000000000000b01');
  const BIKE_SUB = new Types.ObjectId('64b000000000000000000b02');
  const vehicleDoc = () => ({
    _id: current.vehicle.type === 'bike' ? 'bike1' : 'car1',
    agencyId: 'agency1',
    city: 'Marrakech',
    brand: current.vehicle.type === 'bike' ? BIKE_BRAND : 'Renault',
    subBrand: current.vehicle.type === 'bike' ? BIKE_SUB : 'Clio',
    pricePerDay: current.vehicle.pricePerDay,
    basePricePerDay: current.vehicle.basePricePerDay,
    pricingTiers: current.vehicle.pricingTiers,
    minRentalDays: current.vehicle.minRentalDays ?? undefined,
    registrationYear: current.registrationYear ?? 2024,
  });
  const fakes: Record<string, unknown> = {
    'models/car.js': { findById: () => query(current.vehicle.type === 'car' ? vehicleDoc() : null) },
    'models/bike.js': { findById: () => query(current.vehicle.type === 'bike' ? vehicleDoc() : null) },
    'models/agency.js': {
      findById: () =>
        query(
          current.agencyDelivery
            ? { deliveryEnabled: current.agencyDelivery.enabled, deliveryPrice: current.agencyDelivery.price }
            : { deliveryEnabled: false, deliveryPrice: 0 },
        ),
    },
    'models/AppParam.js': {
      findOne: ({ key }: { key: string }) =>
        query(
          key === 'longStayDiscounts'
            ? { value: current.longStay ?? LS_OFF }
            : key === 'commissionRate'
              ? { value: 0.15 }
              : null,
        ),
    },
    'models/PlatformConfig.js': {
      findOne: () =>
        query({
          key: 'global',
          minRentalDays: current.minRentalDays ?? 1,
          freeCityDelivery: !!current.freeCityDelivery,
        }),
    },
    'models/PlatformCampaign.js': {
      findOne: () =>
        query(
          current.campaign
            ? {
                name: 'Été',
                startDate: new Date('2027-01-01'),
                endDate: new Date('2028-01-01'),
                entries: [
                  {
                    vehicleType: current.vehicle.type,
                    brandSlug: current.vehicle.type === 'bike' ? 'honda' : 'renault',
                    subBrandSlug: current.vehicle.type === 'bike' ? 'x-adv-750' : 'clio',
                    allCities: true,
                    pricePerDay: current.campaign.pricePerDay,
                    pricingTiers: current.campaign.pricingTiers ?? [],
                  },
                ],
              }
            : null,
        ),
    },
    'models/PricingMatrix.js': { findOne: () => query(current.matrix ?? null) },
    'models/Brand.js': {
      findById: () => query({ _id: BIKE_BRAND, slug: 'honda', subBrands: [{ _id: BIKE_SUB, slug: 'x-adv-750' }] }),
    },
  };

  const M = Module as unknown as {
    _load: (request: string, parent: { filename?: string } | null, isMain: boolean) => unknown;
    _resolveFilename: (request: string, parent: unknown) => string;
  };
  const original = M._load;
  M._load = function (request, parent) {
    const from = parent?.filename ?? '';
    if (from.startsWith(BACKEND_DIR) && !from.includes(`${path.sep}node_modules${path.sep}`)) {
      let resolved = '';
      try {
        resolved = M._resolveFilename(request, parent);
      } catch {
        return inert();
      }
      if (resolved.startsWith(BACKEND_DIR) && !resolved.includes(`${path.sep}node_modules${path.sep}`)) {
        const rel = path.relative(BACKEND_DIR, resolved);
        if (rel in fakes) return fakes[rel];
        if (!REAL.has(resolved)) return inert();
      }
    }
    // eslint-disable-next-line prefer-rest-params
    return original.apply(this, arguments as unknown as [string, never, boolean]);
  };
  let controller: { getReservationQuote: (req: unknown, res: unknown) => Promise<unknown> };
  let pricingService: { invalidatePlatformConfigCache: () => void };
  try {
    controller = breq('./controllers/reservationController');
    pricingService = breq('./services/pricingService');
  } finally {
    M._load = original;
  }

  return async (c) => {
    current = c;
    pricingService.invalidatePlatformConfigCache();
    let out: Quote = { status: 0, body: {} };
    const res = {
      status(code: number) {
        out.status = code;
        return res;
      },
      json(body: Record<string, unknown>) {
        out = { status: out.status || 200, body };
        return res;
      },
    };
    const body = {
      ...(c.vehicle.type === 'bike' ? { bike: 'bike1', vehicleType: 'bike' } : { car: 'car1', vehicleType: 'car' }),
      startDate: c.req.startDate,
      returnDate: c.req.returnDate,
      pickupTime: c.req.pickupTime,
      returnTime: c.req.returnTime,
      rentalType: c.req.rentalType,
    };
    // The controller logs every step: keep the test output readable.
    // eslint-disable-next-line no-console
    const log = console.log;
    // eslint-disable-next-line no-console
    console.log = () => {};
    try {
      await controller.getReservationQuote({ body }, res);
    } finally {
      // eslint-disable-next-line no-console
      console.log = log;
    }
    return out;
  };
}

/** The front-end port, with the same database reads resolved as the backend does. */
function frontQuote(c: Case) {
  const year = c.registrationYear ?? 2024;
  const override = c.matrix?.yearOverrides?.find((o) => o.year === year);
  const matrix = c.matrix
    ? {
        ...c.matrix,
        pricePerDay: c.vehicle.type === 'car' && override ? override.pricePerDay : c.matrix.pricePerDay,
        basePricePerDay: c.vehicle.type === 'car' && override ? override.basePricePerDay : c.matrix.basePricePerDay,
      }
    : null;
  return quoteReservation(
    c.vehicle,
    {
      commissionRate: 0.15,
      longStay: c.longStay ?? LS_OFF,
      platformMinRentalDays: c.minRentalDays ?? 1,
      freeCityDelivery: !!c.freeCityDelivery,
      matrix,
      campaign: c.campaign ?? null,
      agencyDelivery: c.agencyDelivery ?? { enabled: false, price: 0 },
    },
    c.req,
  );
}

/* ── Tests ──────────────────────────────────────────────────────────────── */

describe.skipIf(!HAS_BACKEND)('pricing parity with CarRent-back (resolveReservationPricing)', () => {
  const backendQuote = HAS_BACKEND ? loadBackend() : null;
  const table: string[] = [];

  it.each(CASES.map((c) => [c.name, c] as const))('%s', async (_name, c) => {
    if (!backendQuote) throw new Error('backend not loaded');
    const server = await backendQuote(c);
    let front: ReturnType<typeof frontQuote> | PricingError;
    try {
      front = frontQuote(c);
    } catch (e) {
      front = e as PricingError;
    }
    if (front instanceof PricingError) {
      expect(server.status).toBe(400);
      expect(front.minRentalDays).toBe(server.body.minRentalDays);
      table.push(`${c.name.padEnd(58)} refused (min ${front.minRentalDays}) = server 400`);
      return;
    }
    expect(server.status).toBe(200);
    expect({
      nights: front.nights,
      totalPrice: front.totalPrice,
      platformFee: front.platformFee,
      agencyRevenue: front.agencyRevenue,
      deliveryFee: front.deliveryFee,
    }).toEqual({
      nights: server.body.nights,
      totalPrice: server.body.totalPrice,
      platformFee: server.body.platformFee,
      agencyRevenue: server.body.agencyRevenue,
      deliveryFee: server.body.deliveryFee,
    });
    table.push(
      `${c.name.padEnd(58)} ${String(front.nights).padStart(2)} d  total ${String(front.totalPrice).padStart(6)}  fee ${String(front.platformFee).padStart(5)}  = server`,
    );
  });

  it('prints the parity table', () => {
    if (process.env.PRICING_PARITY_TABLE) console.warn(`\n${table.join('\n')}\n`);
    expect(table.length).toBe(CASES.length);
  });
});
