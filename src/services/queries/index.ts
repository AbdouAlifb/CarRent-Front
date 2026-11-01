/*
 * Data hooks for pages. Every read is a query (cached, deduplicated), every write a mutation that
 * invalidates what it changes. Pages import from '@/services/queries' and never call `api` directly.
 */
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../index';
import type {
  ExperienceFilters,
  ExperienceSelection,
  PartnerLead,
  ProfileUpdate,
  VehicleBookingInput,
  VehicleFilters,
  VehicleKind,
  VehicleSearch,
} from '../domain';
import { qk } from './keys';

export { qk };

/* ── Config and reference data ── */
export const usePlatformConfig = () => useQuery({ queryKey: qk.config, queryFn: api.config.get, staleTime: Infinity });
export const useVehicleCities = (kind: VehicleKind) =>
  useQuery({ queryKey: qk.cities(kind), queryFn: () => api.cities.vehicles(kind), staleTime: Infinity });
export const useExperienceCities = () =>
  useQuery({ queryKey: qk.experienceCities, queryFn: api.cities.experiences, staleTime: Infinity });
export const useDestinations = () =>
  useQuery({ queryKey: qk.destinations, queryFn: api.cities.destinations, staleTime: Infinity });

/* ── Session ── */
export const useSession = () => useQuery({ queryKey: qk.session, queryFn: api.auth.session, staleTime: Infinity });

function useAfterAuthChange() {
  const qc = useQueryClient();
  return () => {
    void qc.invalidateQueries({ queryKey: qk.session });
    void qc.invalidateQueries({ queryKey: qk.favourites });
    void qc.invalidateQueries({ queryKey: qk.trips });
    void qc.invalidateQueries({ queryKey: qk.carts });
    void qc.invalidateQueries({ queryKey: qk.threads });
  };
}

export function useLogin() {
  const done = useAfterAuthChange();
  return useMutation({
    mutationFn: (v: { email: string; password: string }) => api.auth.login(v.email, v.password),
    onSuccess: done,
  });
}
export function useRegister() {
  const done = useAfterAuthChange();
  return useMutation({ mutationFn: api.auth.register, onSuccess: done });
}
export function useGoogleSignIn() {
  const done = useAfterAuthChange();
  return useMutation({ mutationFn: api.auth.google, onSuccess: done });
}
export function useLogout() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: api.auth.logout,
    onSuccess: () => {
      qc.setQueryData(qk.session, null);
      qc.removeQueries({ queryKey: qk.trips });
      qc.removeQueries({ queryKey: qk.threads });
      void qc.invalidateQueries({ queryKey: qk.favourites });
    },
  });
}
export const useForgotPassword = () => useMutation({ mutationFn: (email: string) => api.auth.forgotPassword(email) });
export const useResetPassword = () =>
  useMutation({ mutationFn: (v: { code: string; password: string }) => api.auth.resetPassword(v.code, v.password) });

/* ── Vehicles ── */
export const useVehicleSearchResults = (search: VehicleSearch, filters: VehicleFilters) =>
  useQuery({
    queryKey: qk.vehicleSearch(search, filters),
    queryFn: () => api.vehicles.search(search, filters),
    placeholderData: keepPreviousData,
  });
export const useVehicleCategories = (kind: VehicleKind, city: string) =>
  useQuery({ queryKey: qk.categories(kind, city), queryFn: () => api.vehicles.categories(kind, city) });
export const useFeaturedVehicles = (city: string) =>
  useQuery({ queryKey: qk.featured(city), queryFn: () => api.vehicles.featured(city) });
export const useVehicle = (id: string) => useQuery({ queryKey: qk.vehicle(id), queryFn: () => api.vehicles.get(id) });
export const useSimilarVehicles = (id: string) =>
  useQuery({ queryKey: qk.similar(id), queryFn: () => api.vehicles.similar(id) });
/** The price of record. `enabled` is false until dates and times are valid. */
export const useVehicleQuote = (id: string, search: VehicleSearch, enabled = true) =>
  useQuery({
    queryKey: qk.quote(id, search),
    queryFn: () => api.vehicles.quote(id, search),
    enabled,
    placeholderData: keepPreviousData,
  });
/** Availability of the model on the dates (and hours, when given: the backend checks the exact window). */
export const useAvailability = (
  id: string,
  start: string,
  end: string,
  times?: { pickupTime: string; returnTime: string },
  enabled = true,
) =>
  useQuery({
    queryKey: qk.availability(id, start, end, times?.pickupTime, times?.returnTime),
    queryFn: () => api.vehicles.availability(id, start, end, times?.pickupTime, times?.returnTime),
    enabled,
  });
export const useRefundPolicy = (start: string, pickupTime: string) =>
  useQuery({ queryKey: qk.refund(start, pickupTime), queryFn: () => api.vehicles.refundPolicy(start, pickupTime) });

/* ── Agencies and blog ── */
export const useAgency = (slug: string) =>
  useQuery({ queryKey: qk.agency(slug), queryFn: () => api.agencies.get(slug) });
export const useBlogPosts = () => useQuery({ queryKey: qk.blog, queryFn: api.blog.list });
export const useBlogPost = (id: string) => useQuery({ queryKey: qk.blogPost(id), queryFn: () => api.blog.get(id) });

/* ── Experiences ── */
export const useExperiences = (filters: ExperienceFilters, enabled = true) =>
  useQuery({
    queryKey: qk.experiences(filters),
    queryFn: () => api.experiences.list(filters),
    placeholderData: keepPreviousData,
    enabled,
  });
export const useExperienceCategories = (city: string) =>
  useQuery({ queryKey: qk.experienceCategories(city), queryFn: () => api.experiences.categories(city) });
export const useExperience = (id: string) =>
  useQuery({ queryKey: qk.experience(id), queryFn: () => api.experiences.get(id) });
export const useExperienceDays = (id: string, from: string) =>
  useQuery({ queryKey: qk.experienceDays(id, from), queryFn: () => api.experiences.days(id, from) });
/** Server quote only: never show a client-computed price for an experience. */
export const useExperienceQuote = (sel: ExperienceSelection, enabled = true) =>
  useQuery({
    queryKey: qk.experienceQuote(sel),
    queryFn: () => api.experiences.quote(sel),
    enabled,
    placeholderData: keepPreviousData,
  });

/* ── Bookings and trips ── */
export function useCreateVehicleBooking() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: VehicleBookingInput) => api.bookings.createVehicle(input),
    onSuccess: (b) => {
      qc.setQueryData(qk.booking(b.id), b);
      void qc.invalidateQueries({ queryKey: qk.trips });
    },
  });
}
export function useCreateExperienceBooking() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (sel: ExperienceSelection) => api.bookings.createExperience(sel),
    onSuccess: (b) => {
      qc.setQueryData(qk.booking(b.id), b);
      void qc.invalidateQueries({ queryKey: qk.trips });
    },
  });
}
/** Polls while the agency has not confirmed yet. */
export const useBooking = (id: string) =>
  useQuery({
    queryKey: qk.booking(id),
    queryFn: () => api.bookings.get(id),
    refetchInterval: (q) => (q.state.data?.status === 'pending' ? 2000 : false),
  });
export const useTrips = (enabled = true) => useQuery({ queryKey: qk.trips, queryFn: api.bookings.trips, enabled });
export const useCarts = (enabled = true) => useQuery({ queryKey: qk.carts, queryFn: api.bookings.carts, enabled });
export function useCancelTrip() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.bookings.cancel(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.trips }),
  });
}
export function useRemoveCart() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.bookings.removeCart(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.carts }),
  });
}
export function useRateTrip() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { id: string; stars: number }) => api.bookings.rate(v.id, v.stars),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.trips }),
  });
}

/* ── Favourites ── */
export const useFavourites = (enabled = true) =>
  useQuery({ queryKey: qk.favourites, queryFn: api.favourites.list, enabled });
export const useFavouriteIds = () => useQuery({ queryKey: qk.favouriteIds, queryFn: api.favourites.ids });
export function useToggleFavourite() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.favourites.toggle(id),
    onMutate: async (id) => {
      await qc.cancelQueries({ queryKey: qk.favouriteIds });
      const prev = qc.getQueryData<string[]>(qk.favouriteIds) ?? [];
      qc.setQueryData<string[]>(qk.favouriteIds, prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]);
      return { prev };
    },
    onError: (_e, _id, ctx) => qc.setQueryData(qk.favouriteIds, ctx?.prev),
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: qk.favourites });
      void qc.invalidateQueries({ queryKey: qk.stats });
    },
  });
}

/* ── Profile, messages, partner ── */
export const useProfileStats = (enabled = true) =>
  useQuery({ queryKey: qk.stats, queryFn: api.profile.stats, enabled });
export function useUpdateProfile() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: ProfileUpdate) => api.profile.update(input),
    onSuccess: (user) => qc.setQueryData(qk.session, user),
  });
}
export const useThreads = (enabled = true) =>
  useQuery({ queryKey: qk.threads, queryFn: api.messages.threads, enabled, refetchInterval: 3000 });
export function useSendMessage() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { threadId: string; text: string }) => api.messages.send(v.threadId, v.text),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.threads }),
  });
}
export function useMarkThreadRead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.messages.markRead(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.threads }),
  });
}
export const useSubmitPartnerLead = () => useMutation({ mutationFn: (lead: PartnerLead) => api.partner.submit(lead) });
export const useNewsletterSignup = () =>
  useMutation({ mutationFn: (email: string) => api.newsletter.subscribe(email) });
