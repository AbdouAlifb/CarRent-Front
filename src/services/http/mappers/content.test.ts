/** API-FX-1: the platform config's rates come from `GET /api/currency/rates` only; a missing rate stays missing. */
import { describe, expect, it } from 'vitest';
import { toPlatformConfig } from './content';

const cfg = { onlinePaymentMode: 'full', minRentalDays: 1 };

describe('toPlatformConfig rates', () => {
  it('keeps the live rates', () => {
    expect(toPlatformConfig(cfg, { base: 'MAD', rates: { EUR: 0.0915, USD: 0.0998 } }, true).rates).toEqual({
      MAD: 1,
      EUR: 0.0915,
      USD: 0.0998,
    });
  });
  it('a null, missing or invalid rate is null (the currency then shows and charges in MAD), never an indicative one', () => {
    expect(toPlatformConfig(cfg, { base: 'MAD', rates: { EUR: null, USD: 0.1 } }, true).rates).toEqual({
      MAD: 1,
      EUR: null,
      USD: 0.1,
    });
    expect(toPlatformConfig(cfg, { base: 'MAD', rates: { EUR: 0, USD: -2 } }, true).rates).toEqual({
      MAD: 1,
      EUR: null,
      USD: null,
    });
    expect(toPlatformConfig(cfg, { base: 'MAD', rates: null }, true).rates).toEqual({ MAD: 1, EUR: null, USD: null });
  });
  it('the rates call failed: only MAD can be priced', () => {
    expect(toPlatformConfig(cfg, null, true).rates).toEqual({ MAD: 1, EUR: null, USD: null });
  });
});
