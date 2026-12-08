/*
 * Agency subscription pay page (agency pack 9.2): `/api/billing/pay/:token` of CarRent-back
 * (`controllers/agencyPayController.js`, docs/agency-suite-api.md « Public routes »). Public: the signed
 * token of the e-mailed link is the only credential, so every call goes out with `auth: 'none'`.
 * Plan texts are picked in the current language (French when the plan has none in it).
 */
import { z } from 'zod';
import { getLocale } from '@/i18n';
import { ApiError, type Api } from '../../api';
import type { AgencyDemandFigure, AgencyPayInterval, AgencyPayPlan, AgencyPayView } from '../../domain';
import type { HttpClient } from '../client';

const Localized = z.record(z.string(), z.string().nullish()).nullish();
const LocalizedList = z.record(z.string(), z.array(z.string()).nullish()).nullish();
const Price = z.number().nullish();
const Interval = z.enum(['month', 'year']);

const PlanSchema = z.object({
  key: z.string(),
  name: z.string().nullish(),
  names: Localized,
  descriptions: Localized,
  features: LocalizedList,
  marketplace: z.boolean().nullish(),
  family: z.string().nullish(),
  displayPrices: z.object({ month: Price, year: Price }).partial().nullish(),
  intervals: z.array(z.string()).nullish(),
});

export const AgencyPayViewSchema = z.object({
  agency: z.object({ name: z.string().nullish(), city: z.string().nullish() }).nullish(),
  status: z.string().nullish(),
  access: z.string().nullish(),
  trialEndsAt: z.string().nullish(),
  readOnlyEndsAt: z.string().nullish(),
  currentPeriodEnd: z.string().nullish(),
  selectedPlan: z.string().nullish(),
  selectedInterval: z.string().nullish(),
  plans: z.array(PlanSchema).nullish(),
  subscribed: z.boolean().nullish(),
  canUpdateCard: z.boolean().nullish(),
  trialDaysLeft: z.number().nullish(),
  endsTrialNow: z.record(z.string(), z.boolean()).nullish(),
  renewableFrom: z.string().nullish(),
  serverTime: z.string().nullish(),
});
type ViewRecord = z.infer<typeof AgencyPayViewSchema>;
type PlanRecord = z.infer<typeof PlanSchema>;

const pick = (bag: Record<string, string | null | undefined> | null | undefined, locale: string) =>
  (bag && (bag[locale] || bag.fr)) || '';

const isInterval = (v: unknown): v is AgencyPayInterval => Interval.safeParse(v).success;

export function mapAgencyPayPlan(p: PlanRecord, locale: string = getLocale()): AgencyPayPlan {
  const features = (p.features && (p.features[locale]?.length ? p.features[locale] : p.features.fr)) || [];
  return {
    key: p.key,
    name: pick(p.names, locale) || p.name || p.key,
    description: pick(p.descriptions, locale),
    features: [...features],
    marketplace: p.marketplace === true,
    family: p.family || null,
    prices: { month: p.displayPrices?.month ?? null, year: p.displayPrices?.year ?? null },
    intervals: (p.intervals || []).filter(isInterval),
  };
}

export function mapAgencyPayView(r: ViewRecord, locale: string = getLocale()): AgencyPayView {
  return {
    agencyName: r.agency?.name || '',
    agencyCity: r.agency?.city || '',
    status: r.status || 'none',
    access: r.access || 'locked',
    trialEndsAt: r.trialEndsAt ?? null,
    readOnlyEndsAt: r.readOnlyEndsAt ?? null,
    currentPeriodEnd: r.currentPeriodEnd ?? null,
    selectedPlan: r.selectedPlan ?? null,
    selectedInterval: isInterval(r.selectedInterval) ? r.selectedInterval : null,
    plans: (r.plans || []).map((p) => mapAgencyPayPlan(p, locale)),
    subscribed: r.subscribed === true,
    canUpdateCard: r.canUpdateCard === true,
    trialDaysLeft: Math.max(0, Math.floor(r.trialDaysLeft ?? 0)),
    endsTrialNow: { ...(r.endsTrialNow || {}) },
    renewableFrom: r.renewableFrom ?? null,
    serverTime: r.serverTime ?? null,
  };
}

const UrlSchema = z.object({ url: z.string().url() });
const ResendSchema = z.object({ email: z.string().nullish() });
// Agency pack 10.2. Anything unexpected → hidden (never a broken line on the page).
const DemandSchema = z.object({ data: z.object({ show: z.boolean(), bucket: z.number().nullish(), city: z.string().nullish(), month: z.string().nullish() }).partial() }).partial();

const path = (token: string, tail = '') => `/api/billing/pay/${encodeURIComponent(token)}${tail}`;

/** The pay-page block of the http Api. */
export function createAgencyPayApi(http: HttpClient): Api['agencyPay'] {
  return {
    view: async (token) => mapAgencyPayView(await http.get(path(token), { auth: 'none', schema: AgencyPayViewSchema })),
    checkout: async (token, planKey, interval) =>
      (await http.post(path(token, '/checkout'), { auth: 'none', json: { planKey, interval }, schema: UrlSchema })).url,
    portal: async (token) => (await http.post(path(token, '/portal'), { auth: 'none', json: {}, schema: UrlSchema })).url,
    resend: async (token) => {
      const r = await http.post(path(token, '/resend'), { auth: 'none', json: {}, schema: ResendSchema });
      return r.email || '';
    },
    demand: async (token) => mapDemandFigure(await http.get(path(token, '/demand'), { auth: 'none', schema: DemandSchema })),
  };
}

/** The server code of a pay-page error (`INVALID_LINK`, `LINK_EXPIRED`, `ALREADY_SUBSCRIBED`…), or ''. */
export const payErrorCode = (e: unknown): string =>
  e instanceof ApiError ? e.details.serverCode || (e.details.status === 410 ? 'LINK_EXPIRED' : e.details.status === 404 ? 'INVALID_LINK' : '') : '';

/** Agency pack 10.2: the server's answer → a figure to show, or hidden (also for any malformed answer). */
export function mapDemandFigure(raw: z.infer<typeof DemandSchema> | null | undefined): AgencyDemandFigure {
  const d = raw && raw.data;
  const bucket = d && typeof d.bucket === 'number' && d.bucket > 0 ? d.bucket : 0;
  if (!d || d.show !== true || !bucket || !d.city) return { show: false, city: null, month: (d && d.month) || '' };
  return { show: true, bucket, city: d.city, month: d.month || '' };
}
