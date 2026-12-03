import { describe, expect, it } from 'vitest';
import { AgencyPayViewSchema, mapAgencyPayView } from './agencyPay';

const RAW = {
  success: true,
  agency: { name: 'Atlas Cars', city: 'Marrakech' },
  status: 'trialing', access: 'full', trialEndsAt: '2026-12-20T00:00:00.000Z', readOnlyEndsAt: null, currentPeriodEnd: null,
  selectedPlan: 'essentiel', selectedInterval: 'year',
  plans: [{
    key: 'essentiel', name: 'Gestion Essentiel', names: { fr: 'Gestion Essentiel', en: 'Essential', ar: '' },
    descriptions: { fr: 'Pour démarrer', en: '', ar: '' }, features: { fr: ['Contrats', 'Clients'], en: [], ar: [] },
    marketplace: false, displayPrices: { month: 149, year: 1490 }, order: 1, intervals: ['month', 'year', 'week'], trialDays: 0,
    modules: ['rentals'],
  }],
  subscribed: false, canUpdateCard: false, trialDaysLeft: 12, endsTrialNow: { essentiel: false }, renewableFrom: null,
  serverTime: '2026-12-08T10:00:00.000Z',
};

describe('pay page mapper', () => {
  it('maps the view, picks the current language with a French fallback, drops unknown intervals', () => {
    const fr = mapAgencyPayView(AgencyPayViewSchema.parse(RAW), 'fr');
    expect(fr).toMatchObject({
      agencyName: 'Atlas Cars', agencyCity: 'Marrakech', status: 'trialing', selectedInterval: 'year', trialDaysLeft: 12, subscribed: false,
    });
    expect(fr.plans.at(0)).toEqual({
      key: 'essentiel', name: 'Gestion Essentiel', description: 'Pour démarrer', features: ['Contrats', 'Clients'],
      marketplace: false, family: null, prices: { month: 149, year: 1490 }, intervals: ['month', 'year'],
    });
    const en = mapAgencyPayView(AgencyPayViewSchema.parse(RAW), 'en');
    expect(en.plans.at(0)?.name).toBe('Essential');
    expect(en.plans.at(0)?.description).toBe('Pour démarrer');
    expect(en.plans.at(0)?.features).toEqual(['Contrats', 'Clients']);
  });

  it('tolerates a sparse answer', () => {
    const v = mapAgencyPayView(AgencyPayViewSchema.parse({ success: true }), 'fr');
    expect(v).toMatchObject({ status: 'none', access: 'locked', plans: [], selectedInterval: null, endsTrialNow: {} });
  });
});
