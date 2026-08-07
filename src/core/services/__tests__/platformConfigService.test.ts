import axios from "axios";
import {
  fetchPlatformConfig,
  resetPlatformConfigCache,
  resolveMinRentalDays,
  PLATFORM_CONFIG_FALLBACK,
} from "../platformConfigService";

jest.mock("axios");
const mockedGet = axios.get as jest.Mock;

/**
 * These mirror `CarRent-back/__tests__/globalMinRentalDays.test.js`. The server
 * enforces max(platform floor, vehicle min) in resolveReservationPricing; if the
 * two ever diverge, the storefront advertises a stay the API will reject.
 */
describe("resolveMinRentalDays — parity with the server floor", () => {
  it("raises a vehicle configured below the platform floor", () => {
    expect(resolveMinRentalDays(5, 1)).toBe(5);
    expect(resolveMinRentalDays(3, undefined)).toBe(3);
  });

  it("never lowers a vehicle that demands longer than the floor", () => {
    expect(resolveMinRentalDays(5, 7)).toBe(7);
  });

  it("a platform floor of 1 leaves the vehicle minimum in charge", () => {
    expect(resolveMinRentalDays(1, 3)).toBe(3);
    expect(resolveMinRentalDays(1, 1)).toBe(1);
  });

  it("treats a missing or malformed floor as no floor", () => {
    expect(resolveMinRentalDays(undefined, 1)).toBe(1);
    expect(resolveMinRentalDays(null, 2)).toBe(2);
    expect(resolveMinRentalDays("abc", 1)).toBe(1);
    expect(resolveMinRentalDays(NaN, 4)).toBe(4);
  });

  it("a nonsense floor below 1 cannot make booking impossible", () => {
    expect(resolveMinRentalDays(0, 1)).toBe(1);
    expect(resolveMinRentalDays(-5, 1)).toBe(1);
  });

  it("applies to bikes exactly as to cars (server makes no distinction)", () => {
    expect(resolveMinRentalDays(4, 1)).toBe(4);
  });

  it("floors fractional values rather than rejecting a booking on a rounding edge", () => {
    expect(resolveMinRentalDays(3.7, 1)).toBe(3);
  });
});

describe("fetchPlatformConfig", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    resetPlatformConfigCache();
    jest.spyOn(console, "warn").mockImplementation(() => {});
  });
  afterEach(() => jest.restoreAllMocks());

  it("reads minRentalDays from GET /api/config/platform", async () => {
    mockedGet.mockResolvedValue({ data: { minRentalDays: 5, onlinePaymentMode: "full" } });
    await expect(fetchPlatformConfig()).resolves.toEqual({ minRentalDays: 5 });
    expect(mockedGet).toHaveBeenCalledWith(expect.stringContaining("/api/config/platform"));
  });

  it("caches — a second caller does not re-request", async () => {
    mockedGet.mockResolvedValue({ data: { minRentalDays: 3 } });
    await fetchPlatformConfig();
    await fetchPlatformConfig();
    expect(mockedGet).toHaveBeenCalledTimes(1);
  });

  it("degrades to no floor when the endpoint fails, and allows a retry", async () => {
    mockedGet.mockRejectedValueOnce(new Error("network down"));
    await expect(fetchPlatformConfig()).resolves.toEqual(PLATFORM_CONFIG_FALLBACK);

    mockedGet.mockResolvedValueOnce({ data: { minRentalDays: 4 } });
    await expect(fetchPlatformConfig()).resolves.toEqual({ minRentalDays: 4 });
  });

  it("sanitizes a malformed payload instead of propagating NaN", async () => {
    mockedGet.mockResolvedValue({ data: { minRentalDays: "oops" } });
    await expect(fetchPlatformConfig()).resolves.toEqual({ minRentalDays: 1 });
  });
});
