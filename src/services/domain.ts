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
  /** Platform blackout on these dates: nothing can be booked (check-availability `blackout: true`). */
  blackout?: boolean;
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
  /** Profile photo URL, when the client uploaded one. */
  avatar?: string;
  /** `yyyy-MM-dd`, when given. */
  dateOfBirth?: string;
  bio?: string;
}

/** Editable profile fields (the e-mail is the account key: not editable here). */
export interface ProfileUpdate {
  name?: string;
  phone?: string;
  /** `yyyy-MM-dd`; an empty string clears it. */
  dateOfBirth?: string;
  bio?: string;
  /** New profile photo (≤ 10 MB). */
  picture?: File;
  /** Removes the current photo. */
  removePicture?: boolean;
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
  /* Trip actions (P5): what the server would accept for this booking. */
  /** Self-cancel allowed (non-terminal and the start day not reached). */
  canCancel?: boolean;
  /** Extension request allowed (vehicle, pending or confirmed, not started, none asked yet). */
  canExtend?: boolean;
  /** The extension the client asked for, with the agency's answer. */
  extension?: TripExtension;
  /** A voucher PDF can be downloaded (confirmed or completed with a voucher code). */
  voucherPdf?: boolean;
  /** Experiences: the cancellation terms of the booking, in French. */
  cancellationText?: string;
}

export interface TripExtension {
  status: 'pending' | 'accepted' | 'rejected';
  returnDate: string;
  returnTime: string;
  /** New total and the difference, priced by the server. */
  newTotal?: number;
  difference?: number;
}

/** Why the client cancels (backend enum, one of five; the cancel sheet asks for it). */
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
  /** International number: dial code + local digits, e.g. «+33612345678». */
  phone: string;
  licenceYears: 'lt2' | '2' | '5' | '10';
  /** Country of residence as the server stores it (French name); «Maroc» when not given. */
  country?: string;
}

export interface VehicleBookingInput {
  vehicleId: string;
  search: VehicleSearch;
  delivery: { enabled: boolean; address: string };
  driver: Driver;
  /** Code validated with `coupons.check` (the server applies the discount). */
  coupon?: string;
  /** Currency the card is charged in (the server converts at its own rate). Default MAD. */
  currency?: Currency;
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
  /** Meta event id sent as `X-Meta-Event-Id` with the reservation (the Purchase pixel reuses it). */
  metaEventId?: string;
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

/* ── Payments and coupons (Stripe card step, shared by the vehicle checkout, cart resume and experiences) ── */

/** `GET /api/payments/config`. `provider: 'demo'` is the mock data source: no card form, nothing charged. */
export interface PaymentConfig {
  provider: 'stripe' | 'demo';
  publishableKey: string | null;
  /** False when the server has no Stripe key: online payment is unavailable. */
  configured: boolean;
}

/** `POST /api/payments/finalize`: what the server read from Stripe after the card step. */
export interface PaymentFinalizeResult {
  /** Stripe status (`requires_capture` = card authorised, `succeeded` = charged). */
  status: string;
  /** Authorised or charged (PAY-04). */
  paid: boolean;
  reservationId?: string;
}

/** `GET /api/coupons/check`: the coupon as the server validated it. */
export interface CouponCheck {
  /** Normalised code (upper case), the one to send with the booking. */
  code: string;
  label: string;
  /** Client discount, in percent. */
  pct: number;
}

/* ── Trip actions, reviews, partner status, results paging (P5, P13, P15) ── */

/** `GET /api/reservations/:id/cancel-preview`: what cancelling now would give back (the server's figure). */
export interface CancelPreview {
  cancellable: boolean;
  /** Why not, when not cancellable. */
  blocked?: 'already_terminal' | 'start_date_reached';
  /** Refund in `currency` (the card's currency), 0 when nothing comes back. */
  refundAmount: number;
  currency: string;
  /** Share of the amount paid online, in percent. */
  pct: number;
  /** Paid online, in `currency`. */
  paidOnline: number;
  /** The card was only authorised: cancelling releases the hold, nothing was charged. */
  released: boolean;
  /** Nothing was paid online (cash booking or unpaid). */
  noOnlinePayment: boolean;
  /** End of the free-cancellation window (ISO), when the policy has one. */
  freeUntil?: string;
}

/** The questions asked when the pickup is less than 48 h away (`alertAnswers`). */
export interface CancelAlertAnswers {
  supportReachedOut: boolean | null;
  supportReachedOutNote: string;
  foundCheaperCar: boolean | null;
  foundCheaperCarNote: string;
  plansChanged: boolean | null;
  plansChangedNote: string;
}

export interface CancelRequest {
  reason: CancelReason;
  /** ≤ 500 characters. */
  note?: string;
  alertAnswers?: CancelAlertAnswers;
}

/** What happened to the money once cancelled (`refund` of the cancel response). */
export interface CancelOutcome {
  /** Card hold released: nothing was charged. */
  released: boolean;
  /** Refund executed now. */
  refunded: boolean;
  /** Refund created, settles in a few days. */
  pending: boolean;
  amount: number;
  pct: number;
  currency: string;
  /** Nothing was paid online. */
  noOnlinePayment: boolean;
}

export interface ExtensionRequest {
  /** Local `yyyy-MM-dd`, sent as is (no UTC shift). */
  returnDate: string;
  returnTime: string;
  reason?: string;
}

/** Criteria of a rating: the vehicle set or the experience set, each 1–5. */
export type VehicleRatingCriterion = 'service' | 'carCondition' | 'valueForMoney' | 'carPerformance' | 'cleanliness';
export type ExperienceRatingCriterion = 'knowledge' | 'fun' | 'value' | 'communication' | 'accuracy';

export interface TripRatingInput {
  scores: Partial<Record<VehicleRatingCriterion | ExperienceRatingCriterion, number>>;
  /** Required by the server. */
  comment: string;
}

/** A review the client wrote («Mes avis», `GET /api/ratings/client`). */
export interface Review {
  id: string;
  vehicleId?: string;
  title: string;
  image: string;
  /** «Atlas Cars · Marrakech», when known. */
  agencyLine: string;
  /** ISO date-time. */
  createdAt: string;
  average: number;
  scores: Partial<Record<VehicleRatingCriterion, number>>;
  comment: string;
}

/** `GET /api/client/auth/partner/status`. */
export interface PartnerStatus {
  status: 'none' | 'requested' | 'approved' | 'rejected';
  /** The agency dashboard (external), for approved partners. */
  dashboardUrl: string | null;
}

/** One page of vehicle results (`page` from 1). */
export interface VehicleResultsPage {
  items: VehicleSummary[];
  page: number;
  totalPages: number;
}

/** A downloadable file (voucher PDF). */
export interface DownloadFile {
  blob: Blob;
  fileName: string;
}
