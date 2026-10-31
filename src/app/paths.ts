/*
 * Every URL of the storefront. Paths are kept identical to the current site so links, bookmarks,
 * e-mails and search-engine results keep working.
 */
import type { VehicleKind, VehicleSearch } from '@/services/domain';

export const paths = {
  home: '/',
  results: '/listings/listing-grid',
  vehicle: (id: string) => `/listings/listing-details/${encodeURIComponent(id)}`,
  checkout: (vehicleId: string) => `/pages/booking-detail/${encodeURIComponent(vehicleId)}`,
  confirmation: (bookingId: string) => `/pages/booking-success?id=${encodeURIComponent(bookingId)}`,
  trips: '/user/reservationsHistory',
  favourites: '/user/user-wishlist',
  profile: '/user/user-profile/profile',
  messages: '/user/user-messages',
  reviews: '/user/user-reviews',
  login: '/authentication/login',
  register: '/authentication/register',
  forgotPassword: '/authentication/forgot-password',
  resetPassword: '/authentication/reset-password',
  partner: '/join-us',
  experiences: '/activities',
  experience: (id: string) => `/activities/details/${encodeURIComponent(id)}`,
  experienceCheckout: (id: string) => `/activities/checkout/${encodeURIComponent(id)}`,
  experienceBooked: (bookingId: string) => `/activities/booking-success/${encodeURIComponent(bookingId)}`,
  about: '/pages/aboutUs',
  faq: '/pages/faq',
  terms: '/pages/terms-condition',
  privacy: '/pages/privacy-policy',
  contact: '/contact-us',
  blog: '/blog',
  blogPost: (id: string) => `/blog/blog-details/${encodeURIComponent(id)}`,
  agency: (slug: string) => `/pages/agency/${encodeURIComponent(slug)}`,
} as const;

/** Adds `?redirect=` so sign-in returns the user where they were. */
export const withRedirect = (path: string, redirect: string) => `${path}?redirect=${encodeURIComponent(redirect)}`;

/* ── Vehicle search in the URL ── */
const KEYS = {
  city: 'city',
  kind: 'type',
  start: 'startDate',
  end: 'returnDate',
  pickupTime: 'pickupTime',
  returnTime: 'returnTime',
  delivery: 'delivery',
} as const;

export function searchToParams(s: VehicleSearch, extra: Record<string, string> = {}): string {
  const p = new URLSearchParams({
    [KEYS.city]: s.city,
    [KEYS.kind]: s.kind,
    [KEYS.start]: s.start,
    [KEYS.end]: s.end,
    [KEYS.pickupTime]: s.pickupTime,
    [KEYS.returnTime]: s.returnTime,
    ...(s.delivery ? { [KEYS.delivery]: '1' } : {}),
    ...extra,
  });
  return p.toString();
}

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const HM = /^\d{2}:\d{2}$/;

/** Reads a search from URL params. Returns only the valid fields. */
export function paramsToSearch(params: URLSearchParams): Partial<VehicleSearch> {
  const out: Partial<VehicleSearch> = {};
  const city = params.get(KEYS.city);
  const kind = params.get(KEYS.kind);
  const start = params.get(KEYS.start);
  const end = params.get(KEYS.end);
  const pt = params.get(KEYS.pickupTime);
  const rt = params.get(KEYS.returnTime);
  if (city) out.city = city;
  if (kind === 'car' || kind === 'moto') out.kind = kind as VehicleKind;
  if (start && ISO.test(start)) out.start = start;
  if (end && ISO.test(end)) out.end = end;
  if (pt && HM.test(pt)) out.pickupTime = pt;
  if (rt && HM.test(rt)) out.returnTime = rt;
  if (params.get(KEYS.delivery) === '1') out.delivery = true;
  return out;
}

export const resultsUrl = (s: VehicleSearch, category?: string) =>
  `${paths.results}?${searchToParams(s, category && category !== 'Toutes' ? { category } : {})}`;
export const vehicleUrl = (id: string, s: VehicleSearch) => `${paths.vehicle(id)}?${searchToParams(s)}`;
