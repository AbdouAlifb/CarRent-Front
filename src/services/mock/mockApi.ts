/*
 * In-memory implementation of the Api for phase 1. It behaves like a small backend:
 * latency, sessions, favourites, bookings and messages change as the user acts.
 * Its numbers are illustrative; the http implementation (phase 4) returns the server's.
 */
import { addDays, addMonths, differenceInHours, format, parseISO, startOfMonth } from 'date-fns';
import { fr } from 'date-fns/locale';
import { today, toISODate } from '@/lib/clock';
import { formatDays } from '@/lib/format';
import { billableDays, isLateReturn } from '@/lib/rental';
import { ApiError, type Api } from '../api';
import type {
  Booking,
  Cart,
  Review,
  TripExtension,
  ExperienceQuote,
  ExperienceSelection,
  ExperienceSlot,
  Message,
  PriceLine,
  Quote,
  RefundTier,
  Thread,
  Trip,
  User,
  Vehicle,
  VehicleFilters,
  VehicleSearch,
  VehicleSummary,
} from '../domain';
import {
  AGENCY,
  BLOG_POSTS,
  CATEGORY_IMAGE,
  DEMO_USER,
  DESTINATIONS,
  EXPERIENCE_CATEGORIES,
  EXPERIENCE_CITIES,
  EXPERIENCE_TIMES,
  EXPERIENCES,
  OFF_DAYS,
  SUPPORT_THREAD,
  VEHICLE_CITIES,
  VEHICLES,
} from './fixtures';

const LATENCY = Number(import.meta.env.VITE_MOCK_LATENCY ?? 180);
const wait = <T>(value: T): Promise<T> =>
  new Promise((resolve) => setTimeout(() => resolve(structuredClone(value)), LATENCY));
const fail = (error: ApiError): Promise<never> => new Promise((_, reject) => setTimeout(() => reject(error), LATENCY));

/** Demo switches of the page URL (`?mode=`, `?as=`, `?partner=`); none at build time (`src/entry-server.tsx`). */
const DEMO_QUERY = new URLSearchParams(typeof window === 'undefined' ? '' : window.location.search);
const PAYMENT_MODE = DEMO_QUERY.get('mode') === 'commission_only' ? 'commission_only' : 'full';
const LONG_STAY = { weeklyPct: 10, monthlyPct: 20 };

const summary = (v: Vehicle): VehicleSummary => {
  const {
    gallery: _g,
    agency: _a,
    mileage: _m,
    minDays: _d,
    rating: _r,
    included: _i,
    rules: _ru,
    unavailable: _u,
    ...rest
  } = v;
  return rest;
};

/** Booked days of a vehicle as ISO dates (in the month after today, like the mockup). */
const offDates = (id: string): string[] => {
  const base = addMonths(startOfMonth(today()), 1);
  return (OFF_DAYS[id] ?? []).map((d) => toISODate(addDays(base, d - 1)));
};

const rel = (days: number) => toISODate(addDays(today(), days));

/* ── Mutable demo state ── */
const startsSignedOut = DEMO_QUERY.get('as') === 'guest';
let user: User | null = startsSignedOut ? null : DEMO_USER;
const favourites = new Set<string>(['stepway', 'troc']);
const bookings: Booking[] = [];
const sent: Record<string, Message[]> = {};
const read = new Set<string>();
let cartRemoved = false;
/** The unpaid demo booking of the last «Pré-autoriser» (same inputs → the same reservation, F7/F8). */
let unpaid: { key: string; booking: Booking } | null = null;
const paidIntents = new Set<string>();
/** P6 demo free-entry requests (approved by «the provider» after ELIGIBILITY_ANSWER_MS). */
const eligibility = new Map<string, { status: 'pending' | 'approved' | 'rejected'; at: number }>();
const ELIGIBILITY_ANSWER_MS = 3000;
const EXP_CONFIRM_MS = 1500;
const cancelled = new Set<string>();
const ratings: Record<string, number> = {};
/* P5 / P13 demo state: extension requests, the client's reviews, partner status (`?partner=approved`). */
const extensions: Record<string, TripExtension> = {};
const reviews: Review[] = [
  {
    id: 'r-clio',
    vehicleId: 'clio',
    title: 'Renault Clio',
    image: VEHICLES.find((v) => v.id === 'clio')?.image ?? '',
    agencyLine: 'Agence partenaire vérifiée · Marrakech',
    createdAt: `${rel(-60)}T18:20:00.000Z`,
    average: 5,
    scores: { service: 5, carCondition: 5, valueForMoney: 5, carPerformance: 5, cleanliness: 5 },
    comment: 'Véhicule impeccable, remis à l’heure à l’aéroport. Je recommande.',
  },
];
const PARTNER = DEMO_QUERY.get('partner') === 'approved' ? 'approved' : 'none';

/*
 * Client coupons (demo, v1.1): the demo client has booked, so the welcome offer is closed; they hold a share code
 * (to send) and a reward code (pre-applied at checkout). `?welcome=1` plays a new client: the welcome offer is
 * open and pre-applied instead.
 */
const DEMO_SHARE = 'CDN-K7M4PQ';
const DEMO_REWARD = 'CDN-R8W2ZX';
const DEMO_WELCOME_CODE = 'CDN-BIENVENUE';
const DEMO_WELCOME = DEMO_QUERY.get('welcome') === '1';
const DEMO_REFERRAL_MIN = 400;
const DEMO_REFERRAL_AMOUNT = 50;
type DemoRefusal = { reason: string; message: string };
/** The demo server's answer for a Cardnd code: its role, or the refusal. */
function demoReferral(code: string): { role: 'welcome' | 'reward' } | DemoRefusal {
  const c = code.trim().toUpperCase();
  if (c === DEMO_WELCOME_CODE)
    return DEMO_WELCOME
      ? { role: 'welcome' }
      : { reason: 'not_new_client', message: 'L’offre de bienvenue est réservée à votre première réservation.' };
  if (c === DEMO_REWARD) return { role: 'reward' };
  if (c === DEMO_SHARE)
    return {
      reason: 'own_code',
      message:
        'Ce code est à partager : vos amis ont 50 MAD sur leur première réservation, et vous recevez 50 MAD quand ils réservent.',
    };
  return { reason: 'not_found', message: 'Ce code coupon est introuvable.' };
}
function withDemoCoupon(q: Quote, code: string): Quote {
  const r = demoReferral(code);
  if ('reason' in r) return { ...q, coupon: { ok: false, ...r } };
  if (q.total < DEMO_REFERRAL_MIN)
    return {
      ...q,
      coupon: { ok: false, reason: 'below_min_subtotal', message: 'Ce coupon s’applique aux réservations de 400 MAD minimum.' },
    };
  const amount = DEMO_REFERRAL_AMOUNT;
  const total = q.total - amount;
  const payOnline = Math.max(0, q.payOnline - amount);
  return {
    ...q,
    total,
    payOnline,
    payAtPickup: Math.max(0, total - payOnline),
    lines: [...q.lines, { kind: 'discount', label: r.role === 'welcome' ? 'Offre de bienvenue' : 'Coupon parrainage', amount }],
    coupon: { ok: true, code: code.trim().toUpperCase(), amountMad: amount, role: r.role },
  };
}

const requireUser = (): User => {
  if (!user) throw new ApiError('Connectez-vous pour continuer.', 'unauthorized');
  return user;
};

function vehicleQuote(
  v: Vehicle,
  start: string,
  end: string,
  pickupTime: string,
  returnTime: string,
  delivery: boolean,
): Quote {
  const days = billableDays(start, end, pickupTime, returnTime);
  const ppd = v.tierPricePerDay && days >= 2 ? v.tierPricePerDay : v.pricePerDay;
  const base = ppd * days;
  const pct = days >= 28 ? LONG_STAY.monthlyPct : days >= 7 ? LONG_STAY.weeklyPct : 0;
  const discount = Math.round((base * pct) / 100);
  const total = base - discount;
  const agencyShare = Math.round(Math.round(ppd / 1.15) * days * (1 - pct / 100));
  const payOnline = PAYMENT_MODE === 'full' ? total : Math.max(0, total - agencyShare);
  const lines: PriceLine[] = [
    { kind: 'base', label: 'Location', amount: base, unitPrice: ppd, quantityLabel: formatDays(days) },
  ];
  if (discount > 0) lines.push({ kind: 'discount', label: `Remise longue durée (${pct} %)`, amount: discount });
  lines.push(
    delivery
      ? {
          kind: 'info',
          label: 'Livraison à l’adresse',
          amount: 0,
          valueText: v.freeDelivery ? 'Gratuite' : 'Selon l’adresse',
        }
      : { kind: 'info', label: 'Récupération en agence', amount: 0, valueText: 'Incluse' },
  );
  return {
    days,
    extraDay: isLateReturn(pickupTime, returnTime),
    pricePerDay: ppd,
    lines,
    total,
    paymentMode: PAYMENT_MODE,
    payOnline,
    payAtPickup: total - payOnline,
    deposit: v.deposit,
    longStay: pct ? { pct, amount: discount } : undefined,
    isEstimate: false,
  };
}

function experienceQuote(sel: ExperienceSelection): ExperienceQuote {
  const e = EXPERIENCES.find((x) => x.id === sel.experienceId);
  if (!e) throw new ApiError('Expérience introuvable.', 'not_found');
  const pack = e.packs.find((p) => p.id === sel.packId) ?? e.packs[0];
  const people = sel.adults + sel.children;
  const bounds = pack?.bounds;
  if (bounds && (people < bounds.min || people > bounds.max))
    throw new ApiError(`Cette formule accepte de ${bounds.min} à ${bounds.max} participants.`, 'invalid');
  const unit =
    e.pricing === 'tiered' && e.tiers
      ? (e.tiers[Math.min(sel.adults, 4) - 1] ?? 0)
      : pack?.groupPrice && people >= 3
        ? pack.groupPrice
        : (pack?.price ?? 0);
  const kidsOn = e.childPrice !== null && e.pricing !== 'per_group';
  const childUnit = kidsOn ? (e.pricing === 'per_person' ? Math.min(e.childPrice ?? 0, unit) : (e.childPrice ?? 0)) : 0;
  // P6 demo free entry: an approved request makes its children free.
  const freeKids = sel.grantId && eligibility.get(sel.grantId)?.status === 'approved' ? sel.children : 0;
  const base = e.pricing === 'per_group' ? unit : sel.adults * unit;
  const kids = kidsOn ? (sel.children - freeKids) * childUnit : 0;
  const addons = sel.addonIds.reduce((sum, id) => sum + (e.addons.find((a) => a.id === id)?.price ?? 0), 0);
  const place = pack?.pickup?.places.find((p) => p.id === sel.pickup?.placeId);
  const lines: PriceLine[] = [
    e.pricing === 'per_group'
      ? { kind: 'base', label: `Transfert · ${people} ${people > 1 ? 'passagers' : 'passager'}`, amount: base }
      : { kind: 'base', label: 'Adultes', amount: base, unitPrice: unit, quantityLabel: String(sel.adults) },
  ];
  if (kidsOn && sel.children > 0)
    lines.push({
      kind: 'base',
      label: freeKids ? `Enfants · ${freeKids} gratuit${freeKids > 1 ? 's' : ''}` : `${sel.children} ${sel.children > 1 ? 'enfants' : 'enfant'}`,
      amount: kids,
      unitPrice: childUnit,
      quantityLabel: `${sel.children} ${sel.children > 1 ? 'enfants' : 'enfant'}`,
    });
  if (addons > 0) lines.push({ kind: 'fee', label: 'Options', amount: addons });
  if (place?.surcharge) lines.push({ kind: 'fee', label: 'Prise en charge', amount: place.surcharge });
  const pickupRequired = !!pack?.pickup;
  const covered = !!place || (pack?.pickup?.coverage === 'on_confirmation' && !!sel.pickup?.address.trim());
  return {
    lines,
    total: base + kids + addons + (place?.surcharge ?? 0),
    participants: people,
    // Experiences are paid in full online, whatever the platform mode.
    paymentMode: 'full',
    bookable: !pickupRequired || covered,
    blockedBy: pickupRequired && !covered ? 'pickup_required' : null,
    pickupRequired,
    pickup: sel.pickup
      ? { covered: !!place, needsConfirmation: !place && covered, placeName: place?.name, surcharge: place?.surcharge ?? 0 }
      : undefined,
    time: sel.time || experienceTimes(e.id, e.startTime)[0],
  };
}

/** Departure times of a demo experience. */
const experienceTimes = (id: string, start?: string) => EXPERIENCE_TIMES[id] ?? [start ?? '09:00'];

/** Demo departures: shared tours are closed on Sundays and nearly full on Saturdays. */
function experienceSlots(id: string, from: string, to: string): ExperienceSlot[] {
  const e = EXPERIENCES.find((x) => x.id === id);
  if (!e) return [];
  const shared = e.pricing === 'per_person';
  const out: ExperienceSlot[] = [];
  for (let d = parseISO(from); toISODate(d) <= to; d = addDays(d, 1)) {
    const dow = d.getDay();
    if (shared && dow === 0) continue;
    for (const time of experienceTimes(e.id, e.startTime))
      out.push({
        id: `${id}-${toISODate(d)}-${time}`,
        date: toISODate(d),
        time,
        packId: null,
        seatsLeft: shared && dow === 6 ? 3 : e.maxGroup,
      });
  }
  return out;
}

function refundTiers(start: string, pickupTime: string): RefundTier[] {
  const startAt = parseISO(`${start}T${pickupTime}`);
  const leadDays = differenceInHours(startAt, today()) / 24;
  const at = (d: Date) => `${format(d, 'EEE d MMM', { locale: fr })} à ${pickupTime}`;
  const fullUntil = `Jusqu’au ${at(addDays(startAt, -2))}`;
  if (leadDays <= 2) return [{ when: 'Jusqu’au départ', outcome: 'Remboursement intégral', tone: 'lime' }];
  if (leadDays <= 4)
    return [
      { when: fullUntil, outcome: 'Remboursement intégral', tone: 'lime' },
      { when: 'Ensuite', outcome: 'Remboursé hors frais de service', tone: 'warn' },
    ];
  return [
    { when: fullUntil, outcome: 'Remboursement intégral', tone: 'lime' },
    { when: `Jusqu’au ${at(addDays(startAt, -1))}`, outcome: 'Remboursé hors frais de service', tone: 'mint' },
    { when: 'Moins de 24 h avant', outcome: '50 % remboursé', tone: 'warn' },
  ];
}

const baseTrips = (): Trip[] => [
  {
    id: 't-tucson',
    ref: 'CDN-47391',
    kind: 'vehicle',
    status: 'confirmed',
    title: 'Hyundai Tucson',
    image: VEHICLES.find((v) => v.id === 'tucson')?.image ?? '',
    imageLook: 'cutout',
    city: 'Casablanca',
    start: rel(40),
    end: rel(44),
    pickupTime: '09:00',
    returnTime: '09:00',
    place: 'Casablanca – Aéroport Mohammed V',
    total: 2300,
    payOnline: 2300,
    agency: 'Agence partenaire vérifiée · Casablanca',
    pin: '4817',
    canRate: false,
    vehicleId: 'tucson',
    canCancel: true,
    canExtend: true,
    voucherPdf: true,
  },
  {
    id: 't-duster',
    ref: 'CDN-45120',
    kind: 'vehicle',
    status: 'completed',
    title: 'Dacia Duster',
    image: VEHICLES.find((v) => v.id === 'duster')?.image ?? '',
    imageLook: 'cutout',
    city: 'Dakhla',
    start: rel(-19),
    end: rel(-14),
    pickupTime: '10:00',
    returnTime: '10:00',
    place: 'Dakhla',
    total: 2590,
    payOnline: 2590,
    agency: 'Agence partenaire vérifiée · Dakhla',
    canRate: true,
    vehicleId: 'duster',
    voucherPdf: true,
  },
];

const bookingToTrip = (b: Booking): Trip => ({
  id: b.id,
  ref: b.ref,
  kind: b.kind,
  status: b.status,
  title: b.title,
  image: b.image,
  imageLook: b.kind === 'vehicle' ? 'cutout' : 'photo',
  city: b.city,
  start: b.start,
  end: b.end,
  pickupTime: b.pickupTime,
  returnTime: b.returnTime,
  place: b.place,
  total: b.total,
  payOnline: b.payOnline,
  agency: b.agency,
  pin: b.pin,
  canRate: false,
  vehicleId: b.vehicleId,
  canCancel: b.start > toISODate(today()),
  canExtend: b.kind === 'vehicle' && b.start > toISODate(today()),
  voucherPdf: b.status === 'confirmed',
  cancellationText:
    b.kind === 'experience' ? 'Annulation gratuite jusqu’à 24 h avant le départ, puis non remboursable.' : undefined,
  // TR-09: an experience's card is held once authorised, charged when the provider confirms (demo: in MAD).
  ...(b.kind === 'experience' && !!b.payment?.paymentIntentId && paidIntents.has(b.payment.paymentIntentId)
    ? {
        paymentStatus: b.status === 'confirmed' ? ('paid' as const) : ('preauthorised' as const),
        charged: { amount: b.payment?.amount ?? b.total, currency: b.payment?.currency ?? 'MAD' },
      }
    : {}),
});

/** The demo search (also paged by `results.page`, P15). */
function mockSearch(search: VehicleSearch, filters: VehicleFilters): Promise<VehicleSummary[]> {
  let list = VEHICLES.filter((v) => v.kind === search.kind)
    .filter((v) => filters.category === 'Toutes' || v.category === filters.category)
    .filter((v) => filters.transmission === 'all' || v.transmission.startsWith(filters.transmission))
    .filter((v) => !filters.freeDelivery || v.freeDelivery);
  const days = billableDays(search.start, search.end, search.pickupTime, search.returnTime);
  const ppd = (v: Vehicle) => (v.tierPricePerDay && days >= 2 ? v.tierPricePerDay : v.pricePerDay);
  if (filters.sort === 'price-asc') list = [...list].sort((a, b) => ppd(a) - ppd(b));
  if (filters.sort === 'price-desc') list = [...list].sort((a, b) => ppd(b) - ppd(a));
  if (filters.sort === 'deposit-asc') list = [...list].sort((a, b) => a.deposit - b.deposit);
  return wait(list.map((v) => ({ ...summary(v), city: search.city })));
}
/** Results page size (P15); `VITE_RESULTS_PAGE_SIZE` lets a test page the small demo fleet. */
const RESULTS_PAGE_SIZE = Number(import.meta.env.VITE_RESULTS_PAGE_SIZE) || 20;

/** A confirmation arrives a few seconds after a vehicle request, like a real agency accepting it. */
const AUTO_CONFIRM_MS = 6500;

export function createMockApi(): Api {
  return {
    config: {
      get: () =>
        wait({
          paymentMode: PAYMENT_MODE,
          activitiesEnabled: import.meta.env.REACT_APP_ACTIVITIES_ENABLED !== 'false',
          longStay: LONG_STAY,
          rates: { MAD: 1, EUR: 0.092, USD: 0.1 },
          referralCoupon: {
            enabled: true,
            welcomeEnabled: true,
            amountMad: DEMO_REFERRAL_AMOUNT,
            validityMonths: 6,
            minRentalSubtotalMad: DEMO_REFERRAL_MIN,
            minOnlineChargeMad: 20,
          },
        }),
    },
    cities: {
      vehicles: () => wait(VEHICLE_CITIES),
      experiences: () => wait(EXPERIENCE_CITIES),
      destinations: () => wait(DESTINATIONS),
    },
    vehicles: {
      search: (search, filters) => mockSearch(search, filters),
      categories: (kind) => {
        const cats =
          kind === 'car' ? ['Économique', 'SUV / 4×4', 'Van / MPV', 'Sport', 'Luxe', 'SUV Luxe'] : ['Scooter', 'Trail'];
        return wait(
          cats.map((category) => {
            const inCat = VEHICLES.filter((v) => v.kind === kind && v.category === category);
            const img = VEHICLES.find((v) => v.id === CATEGORY_IMAGE[category]);
            return {
              category,
              count: inCat.length,
              fromPrice: Math.min(...inCat.map((v) => v.pricePerDay)),
              image: img?.image ?? '',
            };
          }),
        );
      },
      featured: () =>
        wait(
          VEHICLES.filter((v) => v.kind === 'car')
            .slice(0, 8)
            .map(summary),
        ),
      /* Landing pages (Decision 114): every demo car, cheapest first (demo data is one city). */
      online: (city) => {
        const cars = VEHICLES.filter((v) => v.kind === 'car').sort((a, b) => a.pricePerDay - b.pricePerDay);
        return wait({
          vehicles: cars.map((v) => ({ ...summary(v), city: city ?? v.city })),
          agencies: new Set(cars.map((v) => v.agency.id)).size,
        });
      },
      get: (id) => {
        const v = VEHICLES.find((x) => x.id === id);
        return v
          ? wait({ ...v, unavailable: offDates(v.id) })
          : fail(new ApiError('Ce véhicule n’est plus disponible.', 'not_found'));
      },
      similar: (id) => {
        const v = VEHICLES.find((x) => x.id === id);
        if (!v) return wait([]);
        const list = VEHICLES.filter((x) => x.kind === v.kind && x.id !== v.id)
          .sort((a, b) => Math.abs(a.pricePerDay - v.pricePerDay) - Math.abs(b.pricePerDay - v.pricePerDay))
          .slice(0, 4)
          .map(summary);
        return wait(list);
      },
      quote: (vehicleId, s, _currency, couponCode) => {
        const v = VEHICLES.find((x) => x.id === vehicleId);
        if (!v) return fail(new ApiError('Ce véhicule n’est plus disponible.', 'not_found'));
        const q = vehicleQuote(v, s.start, s.end, s.pickupTime, s.returnTime, s.delivery);
        return wait(couponCode ? withDemoCoupon(q, couponCode) : q);
      },
      availability: (vehicleId, start, end) => {
        const conflict = offDates(vehicleId).find((d) => d >= start && d <= end);
        return wait(conflict ? { available: false, conflict } : { available: true });
      },
      refundPolicy: (start, pickupTime) => wait(refundTiers(start, pickupTime)),
    },
    agencies: {
      get: (slug) =>
        slug === AGENCY.slug
          ? wait({
              ...AGENCY,
              vehicles: VEHICLES.filter((v) => v.kind === 'car')
                .slice(0, 6)
                .map(summary),
            })
          : fail(new ApiError('Cette agence est introuvable.', 'not_found')),
    },
    blog: {
      list: () => wait(BLOG_POSTS.map(({ paragraphs: _p, ...p }) => p)),
      get: (id) => {
        const post = BLOG_POSTS.find((p) => p.id === id);
        return post ? wait(post) : fail(new ApiError('Cet article est introuvable.', 'not_found'));
      },
    },
    experiences: {
      list: (f) => {
        const mins = (m: number) =>
          !f.duration
            ? true
            : f.duration === 'court'
              ? m <= 60
              : f.duration === 'moyen'
                ? m > 60 && m <= 180
                : f.duration === 'long'
                  ? m > 180 && m <= 360
                  : m > 360;
        const list = EXPERIENCES.filter(
          (e) => (f.category === 'Toutes' || e.category === f.category) && mins(e.durationMinutes),
        );
        return wait(list.map(({ gallery: _g, ...e }) => e));
      },
      categories: () =>
        wait(
          EXPERIENCE_CATEGORIES.map((label) => ({
            label,
            count: EXPERIENCES.filter((e) => e.category === label).length,
          })),
        ),
      get: (id) => {
        const e = EXPERIENCES.find((x) => x.id === id);
        return e ? wait(e) : fail(new ApiError('Cette expérience n’est plus disponible.', 'not_found'));
      },
      days: (id, from) => {
        const e = EXPERIENCES.find((x) => x.id === id);
        const shared = e?.pricing === 'per_person';
        return wait(
          Array.from({ length: 5 }, (_, i) => {
            const d = addDays(parseISO(from), i);
            const dow = d.getDay();
            return { date: toISODate(d), available: !(shared && dow === 0), low: shared && dow === 6 };
          }),
        );
      },
      quote: (sel) => {
        try {
          return wait(experienceQuote(sel));
        } catch (e) {
          return fail(e as ApiError);
        }
      },
      slots: (id, from, to) => wait(experienceSlots(id, from, to)),
    },
    bookings: {
      createVehicle: (input) => {
        requireUser();
        const v = VEHICLES.find((x) => x.id === input.vehicleId);
        if (!v) return fail(new ApiError('Ce véhicule n’est plus disponible.', 'not_found'));
        const key = JSON.stringify([input.vehicleId, input.search, input.delivery, input.coupon ?? '', input.currency]);
        if (unpaid?.key === key) return wait(unpaid.booking);
        const q = vehicleQuote(
          v,
          input.search.start,
          input.search.end,
          input.search.pickupTime,
          input.search.returnTime,
          input.delivery.enabled,
        );
        const n = bookings.length + 1;
        const booking: Booking = {
          id: `b-${Date.now()}`,
          ref: `CDN-${48210 + n * 37}`,
          kind: 'vehicle',
          status: 'pending',
          title: v.name + (v.year ? ` ${v.year}` : ''),
          image: v.image,
          city: input.search.city,
          start: input.search.start,
          end: input.search.end,
          pickupTime: input.search.pickupTime,
          returnTime: input.search.returnTime,
          place: `${input.delivery.enabled ? 'Livraison' : 'Récupération en agence'} · ${input.search.city}`,
          days: q.days,
          total: q.total,
          payOnline: q.payOnline,
          deposit: v.deposit,
          pin: String(1000 + ((n * 389 + q.days * 71) % 8999)),
          agency: `Agence partenaire vérifiée · ${input.search.city.split(' – ')[0]}`,
          vehicleId: v.id,
          metaEventId: `ev_demo_${n}`,
        };
        // The demo card step (payments.config → provider «demo»): pre-authorised, then confirmed by «an agency».
        const id = booking.id;
        booking.payment = {
          clientSecret: `demo_secret_${id}`,
          paymentIntentId: `pi_demo_${id}`,
          zeroFee: false,
          amount: q.payOnline,
          currency: 'MAD',
        };
        bookings.unshift(booking);
        unpaid = { key, booking };
        return wait(booking);
      },
      createExperience: (input) => {
        requireUser();
        const sel = input.selection;
        const e = EXPERIENCES.find((x) => x.id === sel.experienceId);
        if (!e) return fail(new ApiError('Cette expérience n’est plus disponible.', 'not_found'));
        // F8: the same checkout again → the same unpaid demo reservation.
        const key = JSON.stringify(['exp', input]);
        if (unpaid?.key === key) return wait(unpaid.booking);
        let q: ExperienceQuote;
        try {
          q = experienceQuote(sel);
        } catch (err) {
          return fail(err as ApiError);
        }
        if (q.bookable === false)
          return fail(new ApiError('Cette expérience inclut la prise en charge : choisissez un point de ramassage.', 'invalid'));
        const pack = e.packs.find((p) => p.id === sel.packId);
        const time = q.time ?? e.startTime ?? '09:00';
        const n = bookings.length + 1;
        const booking: Booking = {
          id: `e-${Date.now()}`,
          ref: `CDX-${30410 + n * 41}`,
          kind: 'experience',
          status: 'pending',
          title: e.title,
          image: e.image,
          city: e.city,
          start: sel.date,
          end: sel.date,
          pickupTime: time,
          returnTime: time,
          place: e.place,
          days: 1,
          total: q.total,
          payOnline: q.total,
          deposit: 0,
          pin: String(200000 + ((n * 26387) % 799999)),
          agency: 'Prestataire vérifié',
          driverName: `${input.contact.firstName} ${input.contact.lastName}`.trim(),
          packLabel: pack?.label,
          participants: { adults: sel.adults, children: sel.children, infants: sel.infants ?? 0 },
          experienceId: e.id,
          metaEventId: `ev_demo_${n}`,
        };
        if (q.total > 0) {
          booking.payment = {
            clientSecret: `demo_secret_${booking.id}`,
            paymentIntentId: `pi_demo_${booking.id}`,
            zeroFee: false,
            amount: q.total,
            currency: 'MAD',
          };
          unpaid = { key, booking };
        } else {
          booking.payment = { zeroFee: true };
        }
        bookings.unshift(booking);
        return wait(booking);
      },
      get: (id) => {
        const b = bookings.find((x) => x.id === id);
        if (!b && id === DEMO_CART_ID && !cartRemoved) return wait(demoCartBooking());
        return b ? wait(b) : fail(new ApiError('Réservation introuvable.', 'not_found'));
      },
      trips: () => {
        if (!user) return fail(new ApiError('Connectez-vous pour voir vos voyages.', 'unauthorized'));
        const list = [...bookings.map(bookingToTrip), ...baseTrips()]
          .filter((t) => !cancelled.has(t.id))
          .map((t) => (ratings[t.id] ? { ...t, canRate: false } : t))
          .map((t) => (extensions[t.id] ? { ...t, extension: extensions[t.id], canExtend: false } : t));
        return wait(list);
      },
      carts: () => {
        if (!user) return fail(new ApiError('Connectez-vous pour voir vos voyages.', 'unauthorized'));
        const c: Cart[] = cartRemoved
          ? []
          : [
              {
                id: 'c-208',
                title: 'Peugeot 208',
                image: VEHICLES.find((v) => v.id === '208')?.image ?? '',
                start: rel(58),
                end: rel(60),
                total: 690,
                vehicleId: '208',
              },
            ];
        return wait(c);
      },
      cancel: (id) => {
        cancelled.add(id);
        return wait(undefined);
      },
      removeCart: () => {
        cartRemoved = true;
        return wait(undefined);
      },
      rate: (id, stars) => {
        ratings[id] = stars;
        return wait(undefined);
      },
    },
    favourites: {
      list: () => {
        requireUser();
        return wait({
          vehicles: VEHICLES.filter((v) => favourites.has(v.id)).map(summary),
          experiences: EXPERIENCES.filter((e) => favourites.has(e.id)).map(({ gallery: _g, ...e }) => e),
        });
      },
      ids: () => wait(user ? [...favourites] : []),
      toggle: (id) => {
        if (!user) return fail(new ApiError('Connectez-vous pour enregistrer vos favoris.', 'unauthorized'));
        const on = !favourites.has(id);
        if (on) favourites.add(id);
        else favourites.delete(id);
        return wait(on);
      },
    },
    auth: {
      session: () => wait(user),
      login: (email, password) => {
        if (!email.includes('@') || password.length < 8)
          return fail(new ApiError('E-mail ou mot de passe incorrect.', 'unauthorized'));
        user = DEMO_USER;
        return wait(user);
      },
      register: (input) => {
        if (input.email.toLowerCase() === 'exists@cardnd.test')
          return fail(new ApiError('Un compte existe déjà avec cet e-mail.', 'invalid'));
        user = { ...DEMO_USER, name: input.name, email: input.email, memberSince: toISODate(today()) };
        return wait(user);
      },
      // No Google in the demo: any credential (or none, without a client id) signs in the demo user.
      google: (_credential) => {
        user = DEMO_USER;
        return wait(user);
      },
      logout: () => {
        user = null;
        return wait(undefined);
      },
      forgotPassword: () => wait(undefined),
      resetPassword: (code) =>
        code.trim().length < 4 ? fail(new ApiError('Code invalide ou expiré.', 'invalid')) : wait(undefined),
    },
    profile: {
      stats: () => wait({ trips: baseTrips().length + bookings.length, favourites: favourites.size }),
      update: (input) => {
        const u = requireUser();
        user = { ...u, name: input.name?.trim() || u.name, phone: input.phone?.trim() || u.phone };
        if (input.dateOfBirth !== undefined) user.dateOfBirth = input.dateOfBirth || undefined;
        if (input.bio !== undefined) user.bio = input.bio.trim() || undefined;
        if (input.removePicture) user.avatar = undefined;
        else if (input.picture) user.avatar = URL.createObjectURL(input.picture);
        return wait(user);
      },
    },
    messages: {
      threads: () => {
        const u = requireUser();
        const list: Thread[] = [];
        const confirmed = bookings.find((b) => b.kind === 'vehicle' && b.status === 'confirmed');
        if (confirmed) {
          list.push({
            id: 'agency',
            kind: 'agency',
            name: `Agence partenaire · ${confirmed.city.split(' – ')[0]}`,
            subtitle: `${confirmed.title} · ${confirmed.start} → ${confirmed.end}`,
            initials: 'AP',
            unread: !read.has('agency'),
            time: 'À l’instant',
            messages: [
              {
                id: 'a1',
                from: 'them',
                text: `Bonjour ${u.name.split(' ')[0]}, nous avons confirmé votre réservation : ${confirmed.title}.`,
                time: 'À l’instant',
              },
              {
                id: 'a2',
                from: 'them',
                text: 'Présentez votre bon QR et le code PIN au comptoir, avec votre permis et la carte utilisée pour le paiement.',
                time: 'À l’instant',
              },
            ],
          });
        }
        list.push({ ...SUPPORT_THREAD, unread: !read.has('support') });
        return wait(list.map((t) => ({ ...t, messages: [...t.messages, ...(sent[t.id] ?? [])] })));
      },
      send: (threadId, text) => {
        const now = format(new Date(), 'HH:mm');
        const msg: Message = { id: `m-${Date.now()}`, from: 'me', text, time: now };
        (sent[threadId] ??= []).push(msg);
        setTimeout(() => {
          (sent[threadId] ??= []).push({
            id: `r-${Date.now()}`,
            from: 'them',
            text: 'Merci, un conseiller vous répond dans quelques minutes.',
            time: format(new Date(), 'HH:mm'),
          });
        }, 1600);
        return wait(msg);
      },
      markRead: (id) => {
        read.add(id);
        return wait(undefined);
      },
    },
    partner: {
      submit: () => wait(undefined),
    },
    newsletter: {
      subscribe: () => wait(undefined),
    },

    /* ── Contact form (P14): the server's only check (every field present), then «received» ── */
    contact: {
      send: (m) =>
        [m.name, m.email, m.subject, m.message].every((v) => v.trim())
          ? wait(undefined)
          : fail(new ApiError('Remplissez le nom, l’e-mail, le sujet et le message, puis réessayez.', 'invalid')),
    },

    /* ── Chat (P8): the demo threads are short, nothing older; no live connection in the demo ── */
    chat: {
      older: () => wait({ messages: [], hasMore: false }),
      rate: () => wait(undefined),
    },

    /* ── Marketing consent (P11) ── */
    marketing: {
      accept: () => {
        const u = requireUser();
        user = { ...u, marketingConsent: true };
        return wait(undefined);
      },
    },

    /* ── Experience booking (P6): the demo provider answers a free-entry request after a few seconds ── */
    experienceBooking: {
      requestEligibility: (input) => {
        requireUser();
        if (!input.proof.trim())
          return fail(new ApiError('Indiquez la référence du justificatif transmis au prestataire.', 'invalid'));
        const id = `elig-${Date.now()}`;
        eligibility.set(id, { status: 'pending', at: Date.now() });
        return wait({ id, status: 'pending' as const, used: false });
      },
      eligibility: (id) => {
        const r = eligibility.get(id);
        if (!r) return fail(new ApiError('Demande de gratuité introuvable.', 'not_found'));
        if (r.status === 'pending' && Date.now() - r.at > ELIGIBILITY_ANSWER_MS) r.status = 'approved';
        return wait({ id, status: r.status, used: false });
      },
      resendTickets: () => fail(new ApiError('Les billets du prestataire ne sont pas encore émis.', 'invalid')),
    },

    /* ── Cross-sell (API-ACT-16): the demo experiences of the city, in catalogue order (no ratings) ── */
    crossSell: {
      experiences: ({ city, limit = 6 }) =>
        wait(
          EXPERIENCES.filter((e) => !!city.trim() && e.city.toLowerCase() === city.trim().toLowerCase())
            .slice(0, Math.min(12, Math.max(1, limit)))
            .map(({ gallery: _g, ...e }) => e),
        ),
    },

    /*
     * ── Agency subscription pay page (agency pack 9.2): demo link states by token — `expired`, `invalid`,
     * `paid`, `card`, anything else = a trial with 12 days left. Nothing is charged: checkout opens the thanks page. ──
     */
    agencyPay: {
      // Agency pack 10.2: the demo link « demand » shows the figure; every other demo link has it hidden.
      demand: (token) => wait(token === 'demand' ? { show: true, bucket: 40, city: 'Marrakech', month: '2026-11' } : { show: false, city: null, month: '2026-11' }),
      view: (token) => {
        if (token === 'invalid') return Promise.reject(new ApiError('Lien invalide.', 'not_found', { status: 404, serverCode: 'INVALID_LINK' }));
        if (token === 'expired') return Promise.reject(new ApiError('Lien expiré.', 'invalid', { status: 410, serverCode: 'LINK_EXPIRED' }));
        const plan = (key: string, name: string, marketplace: boolean, month: number, year: number) => ({
          key, name, description: '', features: [], marketplace, family: key.replace(/_resa$/, ''), prices: { month, year }, intervals: ['month', 'year'] as const,
        });
        const plans = [
          plan('essentiel', 'Gestion Essentiel', false, 149, 1490),
          plan('essentiel_resa', 'Gestion Essentiel + Réservations Cardnd', true, 199, 1990),
          plan('complete', 'Gestion Complète', false, 249, 2490),
          plan('complete_resa', 'Gestion Complète + Réservations Cardnd', true, 299, 2990),
        ].map((p) => ({ ...p, intervals: [...p.intervals] }));
        const trial = token !== 'paid' && token !== 'card';
        return wait({
          agencyName: 'Atlas Cars', agencyCity: 'Marrakech',
          status: trial ? 'trialing' : token === 'card' ? 'past_due' : 'active', access: 'full',
          trialEndsAt: trial ? new Date(Date.now() + 12 * 86400000).toISOString() : null,
          readOnlyEndsAt: null, currentPeriodEnd: trial ? null : new Date(Date.now() + 20 * 86400000).toISOString(),
          selectedPlan: 'essentiel', selectedInterval: 'month' as const, plans,
          subscribed: !trial, canUpdateCard: token === 'card', trialDaysLeft: trial ? 12 : 0,
          endsTrialNow: Object.fromEntries(plans.map((p) => [p.key, false])), renewableFrom: null, serverTime: new Date().toISOString(),
        });
      },
      checkout: () => wait(`${window.location.origin}/agence/abonnement/merci?session_id=demo`),
      portal: () => wait(`${window.location.origin}/agence/abonnement/merci`),
      resend: () => wait('at***@atlas.ma'),
    },

    /*
     * ── Remote contract signing (agency pack Phase 5): demo link states by token — `expired`, `invalid`, `locked`,
     * `signed` (receipt), `changed`, `departure`; anything else = a terms contract to sign. The code is « 4567 ». ──
     */
    contractSign: (() => {
      const refuse = (message: string, code: 'not_found' | 'invalid' | 'unauthorized', status: number, serverCode: string) =>
        Promise.reject(new ApiError(message, code, { status, serverCode }));
      const snapshot = (kind: 'terms' | 'departure') => ({
        kind,
        contractNumber: '2026-0042',
        issuedOn: '2026-12-02',
        agency: { name: 'Atlas Cars', address: '12 av. Hassan II, Agadir', phone: '0528 00 00 00', ice: '001234567000089', rc: '4521' },
        driver: { firstName: 'Nadia', lastName: 'Bennani', idType: 'cin', idNumber: '••••4567', licenceNumber: '••••8812', birthDate: '1991-04-12' },
        secondDriver: null,
        vehicle: { type: 'car' as const, label: 'Dacia Logan', plate: '24680-ب-1' },
        rental: { start: '2026-12-05', end: '2026-12-08', pickupTime: '10:00', returnTime: '10:00', days: 3 },
        price: { perDay: 300, rental: 900, extras: [{ label: 'Siège bébé', amount: 60 }], total: 960 },
        caution: { type: 'cheque', label: 'Chèque', amount: 5000 },
        terms: "J'ai lu et j'accepte les conditions générales de location.",
        departure: kind === 'departure' ? { kilometers: 40250, fuel: '3/4', comments: 'Rayure aile arrière gauche', diagram: '' } : null,
      });
      const kindOf = (token: string) => (token === 'departure' ? 'departure' : 'terms') as 'terms' | 'departure';
      return {
        view: (token: string) => {
          if (token === 'invalid') return refuse('Lien invalide', 'not_found', 404, 'INVALID_LINK');
          const state = (['expired', 'locked', 'signed'] as const).find((x) => x === token) ?? 'pending';
          return wait({
            state, kind: kindOf(token), expiresAt: new Date(Date.now() + 2 * 86400000).toISOString(), agencyName: 'Atlas Cars',
            agencyCity: 'Agadir', vehicleType: 'car' as const, vehicleLabel: 'Dacia Logan', plate: '24680-ب-1', start: '2026-12-05',
            end: '2026-12-08', contractNumber: '2026-0042', attemptsLeft: 5,
          });
        },
        open: (token: string, code: string) => {
          if (code.replace(/\s/g, '') !== '4567') return Promise.reject(new ApiError('Code incorrect', 'unauthorized', { status: 401, serverCode: 'WRONG_CODE', attemptsLeft: 4 }));
          const signed = token === 'signed';
          return wait({
            state: signed ? ('signed' as const) : ('pending' as const), kind: kindOf(token), snapshot: snapshot(kindOf(token)),
            changed: token === 'changed', expiresAt: new Date(Date.now() + 2 * 86400000).toISOString(),
            signedAt: signed ? new Date().toISOString() : null, evidenceHash: signed ? 'a3f1c09e'.repeat(8) : '', signatureImage: '',
          });
        },
        sign: (token: string) =>
          token === 'changed'
            ? refuse("L'agence a modifié le contrat : elle doit vous renvoyer un lien.", 'invalid', 409, 'CONTRACT_CHANGED')
            : wait({ kind: kindOf(token), signedAt: new Date().toISOString(), evidenceHash: 'a3f1c09e'.repeat(8) }),
      };
    })(),

    /* ── Payments (P4): a demo card step, nothing is charged ── */
    payments: {
      config: () => wait({ provider: 'demo' as const, publishableKey: null, configured: true }),
      finalize: (paymentIntentId) => {
        const b = bookings.find((x) => x.payment?.paymentIntentId === paymentIntentId);
        if (b && !paidIntents.has(paymentIntentId)) {
          paidIntents.add(paymentIntentId);
          if (unpaid?.booking.id === b.id) unpaid = null;
          // An agency (or the experience's provider, sooner) confirms a few seconds after the card is authorised.
          setTimeout(
            () => {
              b.status = 'confirmed';
              if (b.kind === 'experience') b.voucherPdf = true;
            },
            b.kind === 'experience' ? EXP_CONFIRM_MS : AUTO_CONFIRM_MS,
          );
        }
        if (paymentIntentId === `pi_demo_${DEMO_CART_ID}` && !cartRemoved) {
          // The resumed demo cart becomes a request, then «an agency» confirms it.
          const paid = demoCartBooking();
          bookings.unshift(paid);
          cartRemoved = true;
          setTimeout(() => {
            paid.status = 'confirmed';
          }, AUTO_CONFIRM_MS);
        }
        return wait({ status: 'requires_capture', paid: true, reservationId: b?.id ?? DEMO_CART_ID });
      },
      resume: (reservationId, currency) => {
        if (reservationId !== DEMO_CART_ID || cartRemoved)
          return fail(new ApiError('Cette réservation ne peut plus être payée.', 'invalid'));
        const c = demoCartBooking();
        return wait({
          clientSecret: `demo_secret_${c.id}`,
          paymentIntentId: `pi_demo_${c.id}`,
          zeroFee: false,
          amount: c.payOnline,
          currency,
        });
      },
    },

    /* ── Coupons (P3): BIENVENUE10 is the demo code ── */
    coupons: {
      check: (code) => {
        const c = code.trim().toUpperCase();
        if (!c) return fail(new ApiError('Saisissez un code promo.', 'invalid'));
        if (c === DEMO_WELCOME_CODE || /^CDN-[A-Z0-9]{6}$/.test(c)) {
          requireUser();
          const r = demoReferral(c);
          if ('reason' in r) return fail(new ApiError(r.message, 'invalid'));
          return wait({
            code: c,
            label: r.role === 'welcome' ? 'Offre de bienvenue' : 'Coupon parrainage',
            pct: 0,
            kind: 'referral' as const,
            amountMad: DEMO_REFERRAL_AMOUNT,
            role: r.role,
          });
        }
        return c === 'BIENVENUE10'
          ? wait({ code: c, label: 'Bienvenue', pct: 10 })
          : fail(new ApiError('Code promo invalide ou expiré.', 'invalid'));
      },
      mine: () => {
        requireUser();
        return wait({
          enabled: true,
          amountMad: DEMO_REFERRAL_AMOUNT,
          minRentalSubtotalMad: DEMO_REFERRAL_MIN,
          minOnlineChargeMad: 20,
          welcome: { eligible: DEMO_WELCOME, amountMad: DEMO_REFERRAL_AMOUNT, code: DEMO_WELCOME_CODE },
          coupons: DEMO_WELCOME
            ? []
            : [
                {
                  id: 'demo-reward',
                  kind: 'reward' as const,
                  code: DEMO_REWARD,
                  amountMad: DEMO_REFERRAL_AMOUNT,
                  issuedAt: `${rel(-3)}T10:00:00.000Z`,
                  expiresAt: `${rel(177)}T10:00:00.000Z`,
                  state: 'available' as const,
                  friendsCount: 0,
                  shareable: false,
                  shareUrl: null,
                },
                {
                  id: 'demo-share',
                  kind: 'share' as const,
                  code: DEMO_SHARE,
                  amountMad: DEMO_REFERRAL_AMOUNT,
                  issuedAt: `${rel(-10)}T10:00:00.000Z`,
                  expiresAt: `${rel(170)}T10:00:00.000Z`,
                  state: 'active' as const,
                  friendsCount: 1,
                  shareable: true,
                  shareUrl: `https://cardnd.com/?coupon=${DEMO_SHARE}`,
                },
              ],
        });
      },
      best: () =>
        user
          ? wait(
              DEMO_WELCOME
                ? { code: DEMO_WELCOME_CODE, amountMad: DEMO_REFERRAL_AMOUNT, role: 'welcome' as const, expiresAt: '' }
                : {
                    code: DEMO_REWARD,
                    amountMad: DEMO_REFERRAL_AMOUNT,
                    role: 'reward' as const,
                    expiresAt: `${rel(177)}T10:00:00.000Z`,
                  },
            )
          : wait(null),
    },

    /* ── Trip actions (P5): the demo refunds by the vehicle policy tiers, extensions stay «pending» ── */
    trips: {
      cancelPreview: (id) => {
        requireUser();
        const t = [...bookings.map(bookingToTrip), ...baseTrips()].find((x) => x.id === id);
        if (!t) return fail(new ApiError('Réservation introuvable.', 'not_found'));
        if (!t.canCancel || cancelled.has(id))
          return wait({
            cancellable: false,
            blocked: 'start_date_reached' as const,
            refundAmount: 0,
            currency: 'MAD',
            pct: 0,
            paidOnline: t.payOnline,
            released: false,
            noOnlinePayment: false,
          });
        // The demo policy: full refund more than 4 days ahead, the agency share within 4 days.
        const hours = differenceInHours(parseISO(`${t.start}T${t.pickupTime || '10:00'}`), new Date());
        const amount = hours > 96 ? t.payOnline : Math.round(t.payOnline * 0.87);
        return wait({
          cancellable: true,
          refundAmount: amount,
          currency: 'MAD',
          pct: t.payOnline ? Math.round((amount / t.payOnline) * 100) : 0,
          paidOnline: t.payOnline,
          released: t.status === 'pending',
          noOnlinePayment: false,
        });
      },
      cancel: (id, request) => {
        requireUser();
        const t = [...bookings.map(bookingToTrip), ...baseTrips()].find((x) => x.id === id);
        if (!t) return fail(new ApiError('Réservation introuvable.', 'not_found'));
        if (!request.reason) return fail(new ApiError('Raison de l’annulation requise', 'invalid'));
        cancelled.add(id);
        const released = t.status === 'pending';
        return wait({
          released,
          refunded: false,
          pending: !released,
          amount: released ? 0 : t.payOnline,
          pct: released ? 0 : 100,
          currency: 'MAD',
          noOnlinePayment: false,
        });
      },
      requestExtension: (id, request) => {
        requireUser();
        const t = [...bookings.map(bookingToTrip), ...baseTrips()].find((x) => x.id === id);
        if (!t) return fail(new ApiError('Réservation introuvable.', 'not_found'));
        if (extensions[id])
          return fail(
            new ApiError(
              'Vous avez déjà demandé une extension pour cette réservation. Une seule extension est autorisée par réservation.',
              'invalid',
            ),
          );
        if (request.returnDate <= t.end)
          return fail(new ApiError('La nouvelle date doit être après la date de retour actuelle', 'invalid'));
        const extra = billableDays(t.end, request.returnDate, t.returnTime, request.returnTime);
        const perDay = Math.round(t.total / Math.max(1, billableDays(t.start, t.end, t.pickupTime, t.returnTime)));
        const ext: TripExtension = {
          status: 'pending',
          returnDate: request.returnDate,
          returnTime: request.returnTime,
          newTotal: t.total + perDay * extra,
          difference: perDay * extra,
        };
        extensions[id] = ext;
        return wait(ext);
      },
      rate: (id, rating) => {
        requireUser();
        if (!rating.comment.trim()) return fail(new ApiError('Un commentaire est requis.', 'invalid'));
        const values = Object.values(rating.scores).filter((n): n is number => typeof n === 'number');
        const average = values.reduce((s, n) => s + n, 0) / Math.max(1, values.length);
        ratings[id] = Math.round(average);
        const t = baseTrips().find((x) => x.id === id) ?? bookings.map(bookingToTrip).find((x) => x.id === id);
        if (t?.kind === 'vehicle') {
          reviews.unshift({
            id: `r-${id}`,
            vehicleId: t.vehicleId,
            title: t.title,
            image: t.image,
            agencyLine: t.agency,
            createdAt: new Date().toISOString(),
            average,
            scores: rating.scores,
            comment: rating.comment.trim(),
          });
        }
        return wait(undefined);
      },
      voucherPdf: (id) => {
        requireUser();
        const t = [...bookings.map(bookingToTrip), ...baseTrips()].find((x) => x.id === id);
        if (!t?.voucherPdf) return fail(new ApiError('Le bon de réservation n’est pas encore disponible.', 'invalid'));
        const blob = new Blob([`%PDF-1.4\n% Cardnd demo voucher ${t.ref}\n%%EOF\n`], { type: 'application/pdf' });
        const fileName = t.kind === 'vehicle' ? `bon-reservation-${t.ref}.pdf` : `cardnd-voucher-${t.ref}.pdf`;
        return wait({ blob, fileName });
      },
      toRate: () => {
        if (!user) return wait(null);
        const t = baseTrips().find((x) => x.status === 'completed' && x.kind === 'vehicle' && !ratings[x.id]);
        return wait(t ?? null);
      },
    },

    /* ── Account (P13): the client's reviews and partner status ── */
    reviews: {
      list: () => {
        requireUser();
        return wait([...reviews]);
      },
      remove: (id) => {
        requireUser();
        const i = reviews.findIndex((r) => r.id === id);
        if (i < 0) return fail(new ApiError('Avis introuvable.', 'not_found'));
        reviews.splice(i, 1);
        return wait(undefined);
      },
    },
    account: {
      partnerStatus: () => {
        requireUser();
        return wait({
          status: PARTNER,
          dashboardUrl: PARTNER === 'approved' ? 'https://dashboard.cardnd.com/sessions/signin' : null,
        });
      },
    },

    /* ── Results (P15): pages over the demo fleet ── */
    results: {
      page: async (search, filters, page) => {
        const all = await mockSearch(search, filters);
        const size = RESULTS_PAGE_SIZE;
        const totalPages = Math.max(1, Math.ceil(all.length / size));
        return { items: all.slice((page - 1) * size, page * size), page, totalPages };
      },
      activityCategory: (id) => wait(EXPERIENCE_CATEGORIES.find((c) => c === id) ?? null),
    },
  };
}

/** The demo cart of «Mes voyages › À payer» (resumable from `/pages/booking-detail/208?resume=c-208`). */
const DEMO_CART_ID = 'c-208';
function demoCartBooking(): Booking {
  return {
    id: DEMO_CART_ID,
    ref: 'CD-C208',
    kind: 'vehicle',
    status: 'pending',
    title: 'Peugeot 208',
    image: VEHICLES.find((v) => v.id === '208')?.image ?? '',
    city: 'Marrakech',
    start: rel(58),
    end: rel(60),
    pickupTime: '10:00',
    returnTime: '10:00',
    place: 'Récupération en agence · Marrakech',
    days: 2,
    total: 690,
    payOnline: 690,
    deposit: VEHICLES.find((v) => v.id === '208')?.deposit ?? 0,
    pin: '',
    agency: 'Agence partenaire vérifiée · Marrakech',
    vehicleId: '208',
  };
}
