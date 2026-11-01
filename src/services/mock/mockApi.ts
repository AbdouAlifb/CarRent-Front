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
  ExperienceQuote,
  ExperienceSelection,
  Message,
  PriceLine,
  Quote,
  RefundTier,
  Thread,
  Trip,
  User,
  Vehicle,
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

const PAYMENT_MODE =
  new URLSearchParams(window.location.search).get('mode') === 'commission_only' ? 'commission_only' : 'full';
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
const startsSignedOut = new URLSearchParams(window.location.search).get('as') === 'guest';
let user: User | null = startsSignedOut ? null : DEMO_USER;
const favourites = new Set<string>(['stepway', 'troc']);
const bookings: Booking[] = [];
const sent: Record<string, Message[]> = {};
const read = new Set<string>();
let cartRemoved = false;
const cancelled = new Set<string>();
const ratings: Record<string, number> = {};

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
  const unit =
    e.pricing === 'tiered' && e.tiers
      ? (e.tiers[Math.min(sel.adults, 4) - 1] ?? 0)
      : pack?.groupPrice && people >= 3
        ? pack.groupPrice
        : (pack?.price ?? 0);
  const kidsOn = e.childPrice !== null && e.pricing !== 'per_group';
  const childUnit = kidsOn ? (e.pricing === 'per_person' ? Math.min(e.childPrice ?? 0, unit) : (e.childPrice ?? 0)) : 0;
  const base = e.pricing === 'per_group' ? unit : sel.adults * unit;
  const kids = kidsOn ? sel.children * childUnit : 0;
  const addons = sel.addonIds.reduce((sum, id) => sum + (e.addons.find((a) => a.id === id)?.price ?? 0), 0);
  const lines: PriceLine[] = [
    e.pricing === 'per_group'
      ? { kind: 'base', label: `Transfert · ${people} ${people > 1 ? 'passagers' : 'passager'}`, amount: base }
      : { kind: 'base', label: 'Adultes', amount: base, unitPrice: unit, quantityLabel: String(sel.adults) },
  ];
  if (kidsOn && sel.children > 0)
    lines.push({
      kind: 'base',
      label: `${sel.children} ${sel.children > 1 ? 'enfants' : 'enfant'}`,
      amount: kids,
      unitPrice: childUnit,
      quantityLabel: `${sel.children} ${sel.children > 1 ? 'enfants' : 'enfant'}`,
    });
  if (addons > 0) lines.push({ kind: 'fee', label: 'Options', amount: addons });
  return { lines, total: base + kids + addons, participants: people, paymentMode: PAYMENT_MODE };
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
});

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
        }),
    },
    cities: {
      vehicles: () => wait(VEHICLE_CITIES),
      experiences: () => wait(EXPERIENCE_CITIES),
      destinations: () => wait(DESTINATIONS),
    },
    vehicles: {
      search: (search, filters) => {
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
      },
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
      quote: (vehicleId, s) => {
        const v = VEHICLES.find((x) => x.id === vehicleId);
        return v
          ? wait(vehicleQuote(v, s.start, s.end, s.pickupTime, s.returnTime, s.delivery))
          : fail(new ApiError('Ce véhicule n’est plus disponible.', 'not_found'));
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
    },
    bookings: {
      createVehicle: (input) => {
        requireUser();
        const v = VEHICLES.find((x) => x.id === input.vehicleId);
        if (!v) return fail(new ApiError('Ce véhicule n’est plus disponible.', 'not_found'));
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
        };
        bookings.unshift(booking);
        setTimeout(() => {
          booking.status = 'confirmed';
        }, AUTO_CONFIRM_MS);
        return wait(booking);
      },
      createExperience: (sel) => {
        requireUser();
        const e = EXPERIENCES.find((x) => x.id === sel.experienceId);
        if (!e) return fail(new ApiError('Cette expérience n’est plus disponible.', 'not_found'));
        const q = experienceQuote(sel);
        const booking: Booking = {
          id: `e-${Date.now()}`,
          ref: `CDX-${30410 + bookings.length * 41}`,
          kind: 'experience',
          status: 'confirmed',
          title: e.title,
          image: e.image,
          city: e.city,
          start: sel.date,
          end: sel.date,
          pickupTime: e.startTime ?? '09:00',
          returnTime: e.startTime ?? '09:00',
          place: e.place,
          days: 1,
          total: q.total,
          payOnline: q.total,
          deposit: 0,
          pin: String(2000 + ((bookings.length * 263) % 7999)),
          agency: 'Prestataire vérifié',
        };
        bookings.unshift(booking);
        return wait(booking);
      },
      get: (id) => {
        const b = bookings.find((x) => x.id === id);
        return b ? wait(b) : fail(new ApiError('Réservation introuvable.', 'not_found'));
      },
      trips: () => {
        if (!user) return fail(new ApiError('Connectez-vous pour voir vos voyages.', 'unauthorized'));
        const list = [...bookings.map(bookingToTrip), ...baseTrips()]
          .filter((t) => !cancelled.has(t.id))
          .map((t) => (ratings[t.id] ? { ...t, canRate: false } : t));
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
      google: () => {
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
  };
}
