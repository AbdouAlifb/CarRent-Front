import axios from "axios";
import BASE_URL from "../../config";

/**
 * Public platform config (`GET /api/config/platform`, no auth).
 *
 * The only field the storefront needs today is `minRentalDays` — the
 * platform-wide minimum rental length. The server applies it as a FLOOR over
 * the per-vehicle minimum when it prices a booking
 * (`reservationController.resolveReservationPricing`); without reading it here
 * the listing page would advertise a shorter stay than the API will accept.
 */
export interface PlatformConfig {
  minRentalDays: number;
}

/** What we assume when the endpoint is unreachable: no platform floor. */
export const PLATFORM_CONFIG_FALLBACK: PlatformConfig = { minRentalDays: 1 };

let cached: Promise<PlatformConfig> | null = null;

/**
 * Fetches the public platform config once per page load and caches it.
 * Never rejects — a failed request degrades to "no floor" so the vehicle's own
 * minimum still applies and the server stays the final authority.
 */
export function fetchPlatformConfig(): Promise<PlatformConfig> {
  if (!cached) {
    cached = axios
      .get(`${BASE_URL}/api/config/platform`)
      .then((res) => ({
        minRentalDays: sanitizeMinDays(res.data?.minRentalDays),
      }))
      .catch((err) => {
        console.warn("Failed to fetch platform config:", err);
        cached = null; // let a later caller retry
        return PLATFORM_CONFIG_FALLBACK;
      });
  }
  return cached;
}

/** Test seam — drops the cached response. */
export function resetPlatformConfigCache(): void {
  cached = null;
}

/** Mirrors the server: any missing/malformed value means "no floor" (1). */
function sanitizeMinDays(value: unknown): number {
  const n = Number(value);
  return Number.isFinite(n) && n >= 1 ? Math.floor(n) : 1;
}

/**
 * The minimum number of nights a client may book, mirroring exactly what the
 * server enforces in `resolveReservationPricing`:
 *
 *     max( platform floor , vehicle minimum )
 *
 * The platform value is always considered — it raises vehicles configured below
 * it — but it never lowers a vehicle that deliberately asks for longer.
 * Applies to bikes as well as cars: the server makes no distinction.
 */
export function resolveMinRentalDays(
  platformMinDays: unknown,
  vehicleMinDays: unknown
): number {
  return Math.max(sanitizeMinDays(platformMinDays), sanitizeMinDays(vehicleMinDays));
}
