/*
 * Domain model of the storefront. Pages and components only ever see these types.
 * Phase 1 fills them from mock data (services/mock). Phase 4 maps the real API responses
 * into the same types (services/http), so no page changes when the backend is wired.
 *
 * Conventions: dates are ISO `yyyy-MM-dd`, times `HH:mm`, money is a number in MAD
 * (the platform currency). Display conversion happens in lib/format.
 */

export type Universe = 'veh' | 'exp';
export type VehicleKind = 'car' | 'moto';
export type Currency = 'MAD' | 'EUR' | 'USD';
export type Language = 'fr' | 'en' | 'ar';
/** Platform setting (GET /api/config/platform), never a client choice. */
export type PaymentMode = 'full' | 'commission_only';
export type Tone = 'lime' | 'mint' | 'ink' | 'white' | 'warn' | 'saffron' | 'sand';

export interface PlatformConfig {
  paymentMode: PaymentMode;
  activitiesEnabled: boolean;
  /** Long-stay discount, platform-wide (from 7 and 28 billable days: fixed server-side). */
  longStay: { weeklyPct: number; monthlyPct: number };
  /** Indicative display rates from MAD. */
  rates: Record<Currency, number>;
  /** Platform-wide minimum rental length (a floor over each vehicle's own minimum). */
  minRentalDays?: number;
}

export interface City {
  id: string;
  name: string;
  /** Short line under the name, e.g. «24 véhicules» or «Aéroport RAK». */
  caption: string;
}

/** A city tile on the home page. */
export interface Destination {
  city: string;
  vehicles: number;
  /** Airport code shown on the tile. */
  code: string;
  image?: string;
  imageAlt?: string;
}

/** A category with its cheapest price and a representative vehicle image. */
export interface CategorySummary {
  category: string;
  count: number;
  fromPrice: number;
  image: string;
}

/* ── Vehicles ── */

export interface VehicleSearch {
  city: string;
  kind: VehicleKind;
  start: string;
  end: string;
  pickupTime: string;
  returnTime: string;
  delivery: boolean;
}

export interface VehicleFilters {
  category: string;
  transmission: 'all' | 'Manuelle' | 'Automatique';
  freeDelivery: boolean;
  sort: 'price-asc' | 'price-desc' | 'deposit-asc';
}

export interface VehicleTag {
  label: string;
  tone: Tone;
}

export interface VehicleSummary {
  id: string;
  name: string;
  year?: string;
  kind: VehicleKind;
  category: string;
  transmission: string;
  fuel: string;
  seats: number;
  /** Client price per day, commission included. */
  pricePerDay: number;
  /** Lower daily price from `tierFromDays` days (bikes). */
  tierPricePerDay?: number;
  /** Days from which `tierPricePerDay` applies (2 when not given). */
  tierFromDays?: number;
  deposit: number;
  freeDelivery: boolean;
  /** Cut-out vehicle image (transparent PNG). */
  image: string;
  tag?: VehicleTag;
  city: string;
}

export interface AgencySummary {
  id: string;
  name: string;
  city: string;
  verified: boolean;
  responseTime: string;
  rating?: { average: number; count: number };
}

/** Public agency page (`/pages/agency/:agencyName`). */
export interface Agency extends AgencySummary {
  slug: string;
  description: string;
  address: string;
  memberSince: string;
  vehicles: VehicleSummary[];
}

export interface BlogPostSummary {
  id: string;
  title: string;
  excerpt: string;
  image: string;
  imageAlt: string;
  date: string;
  category: string;
  readingMinutes: number;
}

export interface BlogPost extends BlogPostSummary {
  /** Body as paragraphs of plain text (the http mapper sanitises the CMS HTML into this). */
  paragraphs: string[];
}

export interface IncludedItem {
  icon: 'shieldCheck' | 'road' | 'sparkle' | 'headset' | 'truck' | 'clock';
  title: string;
  text: string;
}

export interface Vehicle extends VehicleSummary {
  /** Photos shown beside the main cut-out. */
  gallery: string[];
  agency: AgencySummary;
  mileage: string;
  minDays: number;
  rating?: { average: number; count: number };
  included: IncludedItem[];
  /** Agency rules as plain text paragraphs. */
  rules: string[];
  /** Days already booked (ISO dates). */
  unavailable: string[];
}

/**
 * One row of a price breakdown. Money stays numeric so the UI formats it in the chosen currency:
 * - with `unitPrice`, the UI shows «<unitPrice> × <quantityLabel>» (e.g. «299 MAD × 4 jours»)
 * - with `valueText`, the value column shows that text instead of an amount (e.g. «Incluse»)
 * - `discount` amounts are positive and shown with a minus sign
 */
export interface PriceLine {
  kind: 'base' | 'discount' | 'fee' | 'info';
  label: string;
  amount: number;
  unitPrice?: number;
  quantityLabel?: string;
  valueText?: string;
}

/**
 * The amount of record comes from the server quote. Guests cannot ask the server
 * (`POST /api/reservations/quote` needs a session): they get a front-end estimate computed with the
 * same rules (`lib/pricing`), flagged `isEstimate` so the page says «Estimation».
 */
export interface Quote {
  days: number;
  /** Return later than the pickup time + tolerance adds one billable day. */
  extraDay: boolean;
  pricePerDay: number;
  lines: PriceLine[];
  total: number;
  paymentMode: PaymentMode;
  /** Charged online (pre-authorised today). */
  payOnline: number;
  /** Paid to the agency at pickup (commission_only). */
  payAtPickup: number;
  deposit: number;
  longStay?: { pct: number; amount: number };
  /** True when computed in the browser (guest), false for the server quote. */
  isEstimate: boolean;
}

export interface RefundTier {
  when: string;
  outcome: string;
  tone: Tone;
}

export interface AvailabilityResult {
  available: boolean;
  /** First conflicting day, when not available and the source knows it (the backend does not). */
  conflict?: string;
}

/* ── Experiences ── */

export interface ExperienceSummary {
  id: string;
  title: string;
  category: string;
  city: string;
  image: string;
  imageAlt: string;
  duration: string;
  durationMinutes: number;
  groupLabel: string;
  difficulty?: string;
  fromPrice: number;
  /** Strike-through compare-at price, when the supplier has one. */
  compareAt?: number;
  priceUnit: 'person' | 'vehicle';
}

export interface ExperiencePack {
  id: string;
  label: string;
  price: number;
  popular?: boolean;
  /** Price per person from 3 participants. */
  groupPrice?: number;
}

export interface ExperienceAddon {
  id: string;
  label: string;
  price: number;
}

export interface Experience extends ExperienceSummary {
  gallery: string[];
  startTime?: string;
  cancellation: string;
  mode: string;
  place: string;
  description: string;
  included: string;
  excluded: string;
  bring: string;
  meetingPoint: string;
  pricing: 'per_person' | 'tiered' | 'per_group';
  /** Tiered pricing: price per person for 1, 2, 3 and 4+ adults. */
  tiers?: number[];
  maxGroup: number;
  childPrice: number | null;
  packs: ExperiencePack[];
  addons: ExperienceAddon[];
  languages: string[];
  /** Reviews, when there are any. */
  rating?: { average: number; count: number };
}

export interface ExperienceDay {
  date: string;
  available: boolean;
  /** Few places left. */
  low: boolean;
  /** Departure times open that day (`HH:mm`), when the source lists them. */
  times?: string[];
}

export interface ExperienceSelection {
  experienceId: string;
  date: string;
  packId: string;
  adults: number;
  children: number;
  addonIds: string[];
}

export interface ExperienceQuote {
  lines: PriceLine[];
  total: number;
  participants: number;
  paymentMode: PaymentMode;
}

export interface ExperienceFilters {
  city: string;
  date: string | null;
  category: string;
  duration: '' | 'court' | 'moyen' | 'long' | 'journee';
}

/* ── Account ── */

export interface User {
  id: string;
  name: string;
  email: string;
  phone: string;
  memberSince: string;
}

/** Editable profile fields (the e-mail is the account key: not editable here). */
export interface ProfileUpdate {
  name?: string;
  phone?: string;
}

export type TripStatus = 'pending' | 'confirmed' | 'completed' | 'cancelled';

export interface Trip {
  id: string;
  ref: string;
  kind: 'vehicle' | 'experience';
  status: TripStatus;
  title: string;
  image: string;
  /** `cutout` = vehicle PNG on the soft stage, `photo` = full-bleed photo. */
  imageLook: 'cutout' | 'photo';
  city: string;
  start: string;
  end: string;
  pickupTime: string;
  returnTime: string;
  place: string;
  total: number;
  payOnline: number;
  agency: string;
  pin?: string;
  canRate: boolean;
  /** The vehicle booked (to book it again), for vehicle trips. */
  vehicleId?: string;
}

/** Why the client cancels (backend enum). The trips page does not ask yet: «other». */
export type CancelReason = 'cheaper_offer' | 'plans_changed' | 'support_no_contact' | 'car_mismatch' | 'other';

export interface Cart {
  id: string;
  title: string;
  image: string;
  start: string;
  end: string;
  total: number;
  /** The vehicle page to resume the booking. */
  vehicleId: string;
  city?: string;
}

export interface Favourites {
  vehicles: VehicleSummary[];
  experiences: ExperienceSummary[];
}

export interface Thread {
  id: string;
  kind: 'support' | 'agency';
  name: string;
  subtitle: string;
  initials: string;
  unread: boolean;
  time: string;
  messages: Message[];
  /** Suggested replies offered by the conversation itself (support bot choices); else the page's defaults. */
  quickReplies?: string[];
}

export interface Message {
  id: string;
  from: 'me' | 'them';
  text: string;
  time: string;
  /** ISO day of the message (day separators). */
  date?: string;
}

export interface ProfileStats {
  trips: number;
  favourites: number;
}

/* ── Bookings ── */

export interface Driver {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  licenceYears: 'lt2' | '2' | '5' | '10';
}

export interface VehicleBookingInput {
  vehicleId: string;
  search: VehicleSearch;
  delivery: { enabled: boolean; address: string };
  driver: Driver;
  coupon?: string;
}

export interface Booking {
  id: string;
  ref: string;
  kind: 'vehicle' | 'experience';
  status: 'pending' | 'confirmed';
  title: string;
  image: string;
  city: string;
  start: string;
  end: string;
  pickupTime: string;
  returnTime: string;
  place: string;
  days: number;
  total: number;
  payOnline: number;
  deposit: number;
  pin: string;
  agency: string;
  /** Paid at the agency at pickup (commission_only), when known. */
  payAtPickup?: number;
  /** Name on the booking (driver or lead traveller). */
  driverName?: string;
  /** Experiences: chosen pack, participants and end time of the slot. */
  packLabel?: string;
  participants?: { adults: number; children: number };
  endTime?: string;
  /** Vehicle booked, for vehicle bookings. */
  vehicleId?: string;
  /**
   * Online payment to complete, right after creation (`POST /api/reservations` and
   * `POST /api/client/activity-reservations`): mount Stripe with `clientSecret`, or nothing to pay
   * when `zeroFee`. Absent on bookings read back later.
   */
  payment?: BookingPayment;
}

export interface BookingPayment {
  clientSecret?: string;
  paymentIntentId?: string;
  zeroFee: boolean;
  /** What Stripe will charge, in `currency` (minor units are not used: major units). */
  amount?: number;
  currency?: string;
}

export interface PartnerLead {
  type: 'cars' | 'motos' | 'activities';
  company: string;
  city: string;
  contactName: string;
  email: string;
  phones: string[];
  address: string;
  fleetSize: string;
  /** Neighbourhood or area in the city. */
  zone?: string;
  /** Manager photo (optional upload). */
  photo?: File | null;
}
