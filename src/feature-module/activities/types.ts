export interface ActivityImage {
  url: string;
  alt?: string;
  order?: number;
}

export interface ActivityAddon {
  name: string;
  price: number;
  description?: string;
  required?: boolean;
}

export interface ActivityPriceTier {
  minParticipants: number;
  maxParticipants?: number | null; // null = open-ended ("et plus")
  pricePerPerson: number;
}

export interface ActivityPickupPlace {
  _id?: string;
  name: string;
  address?: string;
  geo?: { lat: number; lng: number };
  /** Integer minor units, charged on top of the option price (backend prices it). */
  surchargeMinor?: number;
}

/** The public half of an option's pickup block — see the form contract's visibility. */
export interface ActivityPickup {
  coverage?: 'place_list' | 'radius' | 'area';
  radiusMeters?: number;
  places?: ActivityPickupPlace[];
  dropOff?: string;
  vehicleType?: string;
}

export interface ActivityOption {
  _id: string;
  name: string;
  title?: string;
  meetingMode?: 'meeting_point' | 'pickup';
  pickup?: ActivityPickup;
  description?: string;
  /** 'per_group' = flat privatisation price (groupPrice, up to maxParticipants). */
  pricingMode?: 'per_person' | 'per_group';
  groupPrice?: number;
  maxParticipants?: number | null;
  priceTiers?: ActivityPriceTier[];
  childPricePerPerson?: number;
  addons?: ActivityAddon[];
  commission?: { mode: string; value: number };
  isDefault?: boolean;
  order?: number;
}

export interface ActivityGuide {
  _id: string;
  fullName: string;
  bio?: string;
  photoUrl?: string;
  languages?: string[];
  yearsExperience?: number;
  specialties?: string[];
}

export interface ActivityCategory {
  _id: string;
  name: string;
  slug?: string;
  type?: string;
  image?: string;
}

export interface ActivityScheduleTemplate {
  weeklyPattern?: Array<{ dayOfWeek: number; times: string[] }>;
  startDate?: string;
  endDate?: string;
  exceptions?: string[];
}

/**
 * Structured content authored in the supplier wizard (backend waves 1–3) and already
 * emitted by `utiles/activityPublicView.js`. The storefront read none of it until
 * 2026-08-30: the detail page showed includes/excludes and an empty "Avis" heading
 * while the app rendered reviews, badges and pickup. These types close that gap and
 * mirror `Cardnd_Mobile/types/experiences.ts` field for field — one payload, one shape.
 */
export type ActivityBadge = 'top_sale' | 'most_booked';

export interface ActivitySeededReview {
  authorName: string;
  authorCountry?: string;
  rating: number;
  comment?: string;
  date?: string;
  isSeeded?: boolean;
}

export interface ActivityDisplayRating {
  avg: number;
  total: number;
  realTotal?: number;
  seededTotal?: number;
}

export interface ActivityVisitedPlace {
  id: string;
  label: string;
}

/** A fee paid ON SITE — surfaced before checkout so it is never a surprise. */
export interface ActivityOnSiteFee {
  label: string;
  amountMinor?: number;
  currency?: string;
  mandatory?: boolean;
}

export interface ActivityRestrictions {
  notSuitableFor?: string[];
  notAllowed?: string[];
  petPolicy?: 'allowed' | 'not_allowed' | 'on_request';
  mandatoryItems?: string[];
}

export interface Activity {
  _id: string;
  /** Opaque catalog identifier used only in public discovery URLs. */
  publicId?: string;
  agencyId: string;
  title: string;
  slug?: string;
  descriptionShort?: string;
  descriptionLong?: string;
  city: string;
  citySlug?: string;
  region?: string;
  country?: string;
  coordinates?: { lat?: number; lng?: number };
  meetingPoint?: {
    address?: string;
    landmarkPhotoUrl?: string;
    instructionsFr?: string;
    instructionsEn?: string;
  };
  categoryId?: ActivityCategory | string;
  images?: ActivityImage[];
  languages?: string[];
  durationMinutes: number;
  difficulty?: 'easy' | 'moderate' | 'challenging';
  minAge?: number;
  maxAge?: number;
  groupSizeMin?: number;
  groupSizeMax?: number;
  bookingType: 'shared' | 'private';
  pricingModel: 'per_person' | 'per_group';
  basePricePerPerson?: number;
  childPricePerPerson?: number;
  basePricePerGroup?: number;
  options?: ActivityOption[];
  addons?: ActivityAddon[];
  includes?: string[];
  excludes?: string[];
  whatToBring?: string[];
  cancellationPolicy?: 'flexible' | 'moderate' | 'strict';
  waiverRequired?: boolean;
  guides?: ActivityGuide[];
  scheduleTemplate?: ActivityScheduleTemplate;
  status: 'draft' | 'pending_review' | 'active' | 'inactive';

  // ── Structured content (waves 1–3) ───────────────────────────────────────────
  highlights?: string[];
  visitedPlaces?: ActivityVisitedPlace[];
  tags?: string[];
  onSiteFees?: ActivityOnSiteFee[];
  restrictions?: ActivityRestrictions;
  /** Inclusion lines the server derives from food/transport/guide — never re-derived. */
  derivedInclusions?: string[];
  skipTheLine?: boolean;

  // ── Decorations from utiles/activityPublicView.js ────────────────────────────
  seededReviews?: ActivitySeededReview[];
  /** Real ratings blended with the editorial seeded ones. Prefer this over ratingStats. */
  displayRating?: ActivityDisplayRating;
  privateAvailable?: boolean;
  pickupIncluded?: boolean;
  badges?: ActivityBadge[];
  ratingStats?: {
    avg?: number;
    total?: number;
    byDimension?: Record<string, number>;
  };
  /** Seasonal windows — read only for their LABEL now; the price is the server's. */
  seasonalRates?: Array<{ label?: string; startDate: string; endDate: string; adjustmentType?: string; adjustmentValue?: number }>;
  /** Marketing discount config — read only for the "-20%" badge. */
  discount?: { enabled?: boolean; compareAtType?: 'percentage' | 'absolute'; compareAtValue?: number };
  // ── Server-computed prices (B12.4) — the client renders these, never derives them.
  /** Cheapest per-person price, in integer minor units. Null ⇒ nothing priced. */
  fromPriceMinor?: number | null;
  /** The struck-through marketing price beside it, in minor units. */
  compareAtFromMinor?: number | null;
  /** One line per bookable option, with its own from-price. */
  optionsSummary?: Array<{
    _id?: string | null;
    title?: string;
    fromPriceMinor?: number | null;
    scheduleCount?: number;
    pickupAvailable?: boolean;
    meetingMode?: string;
  }>;
  availability?: {
    bookableFrom?: string | null;
    bookableUntil?: string | null;
    modes?: string[];
    capacityEnforced?: boolean;
    cutoffMinutes?: number;
  } | null;
}

export interface ActivitySlot {
  _id: string;
  activityId: string | { _id: string; title?: string };
  date: string;
  startTime: string;
  endTime: string;
  capacity: number;
  participantsBooked: number;
  status: 'open' | 'full' | 'cancelled' | 'completed';
  assignedGuideId?: ActivityGuide | string;
}
