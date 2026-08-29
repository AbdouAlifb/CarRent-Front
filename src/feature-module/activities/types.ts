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

export interface ActivityOption {
  _id: string;
  name: string;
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
  status: 'draft' | 'active' | 'inactive';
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
