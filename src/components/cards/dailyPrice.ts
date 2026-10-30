import type { VehicleSummary } from '@/services/domain';

/** Daily price for the period: bikes have a lower rate from 2 days. Display only; the quote is the price of record. */
export const dailyPrice = (v: VehicleSummary, days: number) => (v.tierPricePerDay && days >= 2 ? v.tierPricePerDay : v.pricePerDay);
