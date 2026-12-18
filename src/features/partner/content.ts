import type { IconName } from '@/design-system';

/**
 * «Devenir partenaire» sends agencies to the mobile app (Decision 125): agencies sign up and run their agency in
 * the app (self-serve, 30-day trial), so the page shows the store badges and a step-by-step guide with real screens.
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
