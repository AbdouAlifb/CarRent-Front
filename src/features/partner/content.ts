import type { IconName } from '@/design-system';

/**
 * «Devenir partenaire» sends agencies to the mobile app (Decision 125): agencies sign up and run their agency in
 * the app (self-serve, 15-day trial since 2026-12-20), so the page shows the store badges and a step-by-step guide with real screens.
 * Texts are in ./i18n: each item names its keys (`steps.<id>.title`, `steps.<id>.text`…).
 */

/** Screenshots of the app (Android, demo agency on the local stack), in `public/assets/img/partner/`. */
const SHOT = '/assets/img/partner';

export const HERO_SHOT = `${SHOT}/app-aujourdhui.webp`;

/** Screenshots are 540 × 1200 (the phone's 9:20). */
export const SHOT_WIDTH = 540;
export const SHOT_HEIGHT = 1200;

export const STEPS: { id: 'download' | 'account' | 'agency' | 'plan' | 'fleet' | 'manage'; image: string }[] = [
  { id: 'download', image: `${SHOT}/app-1-entree.webp` },
  { id: 'account', image: `${SHOT}/app-2-compte.webp` },
  { id: 'agency', image: `${SHOT}/app-3-agence.webp` },
  { id: 'plan', image: `${SHOT}/app-4-formule.webp` },
  { id: 'fleet', image: `${SHOT}/app-5-parc.webp` },
  { id: 'manage', image: `${SHOT}/app-6-agence.webp` },
];

export const REASONS: { id: 'counter' | 'fleet' | 'blacklist' | 'bookings'; icon: IconName }[] = [
  { id: 'counter', icon: 'creditCard' },
  { id: 'fleet', icon: 'car' },
  { id: 'blacklist', icon: 'shieldCheck' },
  { id: 'bookings', icon: 'bolt' },
];

export const FAQ = ['price', 'computer', 'account', 'bookings', 'vehicles'] as const;

/* ── «Logiciel de gestion pour agence de location» (`/logiciel-location-voiture`, Decision 126) ── */

/**
 * The app's features, one card each with its screen. Only what is live in production for every agency: no team roles,
 * import, fines, invoices, remote signing or ID scan (agency-pack flags, off). Add a card the day a flag goes on.
 */
export const FEATURES: {
  id: 'counter' | 'checkin' | 'fleet' | 'papers' | 'calendar' | 'exports';
  image: string;
}[] = [
  { id: 'counter', image: `${SHOT}/logiciel-encaissements.webp` },
  { id: 'checkin', image: `${SHOT}/logiciel-etat-des-lieux.webp` },
  { id: 'fleet', image: `${SHOT}/logiciel-parc.webp` },
  { id: 'papers', image: `${SHOT}/logiciel-papiers.webp` },
  { id: 'calendar', image: `${SHOT}/logiciel-calendrier.webp` },
  { id: 'exports', image: `${SHOT}/logiciel-exports.webp` },
];

/** Shorter items, without a screen. */
export const EXTRAS: { id: 'customers' | 'blacklist' | 'reminders' | 'expenses' | 'web' | 'bookings'; icon: IconName }[] = [
  { id: 'customers', icon: 'users' },
  { id: 'blacklist', icon: 'shieldCheck' },
  { id: 'reminders', icon: 'bell' },
  { id: 'expenses', icon: 'creditCard' },
  { id: 'web', icon: 'globe' },
  { id: 'bookings', icon: 'bolt' },
];

/**
 * The plans and their monthly price in MAD (no tax added since 2026-12-19: Cardnd is run by VCTRUM INC., Canada), as agreed by the owner and seeded in Stripe:
 * `CarRent-back/domain/billing/agreedPlans.js` (SEED_VERSION 4, 2026-12-27). Yearly prices are the plan's own; the «Réservations Cardnd»
 * option adds `OPTION_MONTHLY`. If the seed changes, change these numbers, the plan texts and the JSON-LD with it.
 */
type PlanFeature =
  | 'contracts'
  | 'payments'
  | 'customers'
  | 'blacklist'
  | 'reminders'
  | 'documents'
  | 'exports'
  | 'everything'
  | 'expenses'
  | 'stats';
/* Complète's «Équipe et accès par rôle» is left out while team roles are off in production. */
export const PLANS: { id: 'essentiel' | 'complete'; monthly: number; features: PlanFeature[] }[] = [
  {
    id: 'essentiel',
    monthly: 149,
    features: ['contracts', 'payments', 'customers', 'blacklist', 'reminders', 'documents', 'exports'],
  },
  { id: 'complete', monthly: 199, features: ['everything', 'expenses', 'stats'] },
];
export const OPTION_MONTHLY = 50;

export const SOFTWARE_FAQ = ['who', 'computer', 'trial', 'export', 'contract', 'bookings'] as const;
