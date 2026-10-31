import type {
  Agency,
  AvailabilityResult,
  BlogPost,
  BlogPostSummary,
  Booking,
  Cart,
  CategorySummary,
  City,
  Destination,
  Experience,
  ExperienceDay,
  ExperienceFilters,
  ExperienceQuote,
  ExperienceSelection,
  ExperienceSummary,
  Favourites,
  Message,
  PartnerLead,
  PlatformConfig,
  ProfileStats,
  Quote,
  RefundTier,
  Thread,
  Trip,
  User,
  Vehicle,
  VehicleBookingInput,
  VehicleFilters,
  VehicleKind,
  VehicleSearch,
  VehicleSummary,
} from './domain';

/**
 * Everything the UI can ask the backend. One implementation per data source:
 * - services/mock: in-memory demo data (phase 1)
 * - services/http: the Cardnd backend (phase 4), mapping API responses into the domain types
 */
export interface Api {
  config: {
    get(): Promise<PlatformConfig>;
  };
  cities: {
    vehicles(kind: VehicleKind): Promise<City[]>;
    experiences(): Promise<City[]>;
    destinations(): Promise<Destination[]>;
  };
  vehicles: {
    search(search: VehicleSearch, filters: VehicleFilters): Promise<VehicleSummary[]>;
    categories(kind: VehicleKind, city: string): Promise<CategorySummary[]>;
    featured(city: string): Promise<VehicleSummary[]>;
    get(id: string): Promise<Vehicle>;
    similar(id: string): Promise<VehicleSummary[]>;
    quote(vehicleId: string, search: VehicleSearch): Promise<Quote>;
    availability(vehicleId: string, start: string, end: string): Promise<AvailabilityResult>;
    refundPolicy(start: string, pickupTime: string): Promise<RefundTier[]>;
  };
  agencies: {
    get(slug: string): Promise<Agency>;
  };
  blog: {
    list(): Promise<BlogPostSummary[]>;
    get(id: string): Promise<BlogPost>;
  };
  experiences: {
    list(filters: ExperienceFilters): Promise<ExperienceSummary[]>;
    categories(city: string): Promise<{ label: string; count: number }[]>;
    get(id: string): Promise<Experience>;
    days(id: string, from: string): Promise<ExperienceDay[]>;
    quote(selection: ExperienceSelection): Promise<ExperienceQuote>;
  };
  bookings: {
    createVehicle(input: VehicleBookingInput): Promise<Booking>;
    createExperience(selection: ExperienceSelection): Promise<Booking>;
    get(id: string): Promise<Booking>;
    trips(): Promise<Trip[]>;
    carts(): Promise<Cart[]>;
    cancel(tripId: string): Promise<void>;
    removeCart(cartId: string): Promise<void>;
    rate(tripId: string, stars: number): Promise<void>;
  };
  favourites: {
    list(): Promise<Favourites>;
    ids(): Promise<string[]>;
    toggle(id: string): Promise<boolean>;
  };
  auth: {
    session(): Promise<User | null>;
    login(email: string, password: string): Promise<User>;
    register(input: { name: string; email: string; password: string; marketing: boolean }): Promise<User>;
    google(): Promise<User>;
    logout(): Promise<void>;
    forgotPassword(email: string): Promise<void>;
    resetPassword(code: string, password: string): Promise<void>;
  };
  profile: {
    stats(): Promise<ProfileStats>;
  };
  messages: {
    threads(): Promise<Thread[]>;
    send(threadId: string, text: string): Promise<Message>;
    markRead(threadId: string): Promise<void>;
  };
  partner: {
    submit(lead: PartnerLead): Promise<void>;
  };
  newsletter: {
    subscribe(email: string): Promise<void>;
  };
}

/** Errors the UI knows how to show. Message is user-facing French. */
export class ApiError extends Error {
  constructor(
    message: string,
    readonly code: 'unauthorized' | 'not_found' | 'unavailable' | 'invalid' | 'network' = 'invalid',
  ) {
    super(message);
    this.name = 'ApiError';
  }
}
