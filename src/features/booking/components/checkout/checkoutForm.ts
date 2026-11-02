import { z } from 'zod';
import { getT, zodMessage, type PlainKeyOf, type Translate } from '@/i18n';
import type { Driver, RefundTier, User } from '@/services/domain';
import { messages } from '../../i18n';
import { countryOfPhone, DEFAULT_COUNTRY, dialOf, phoneError, splitPhone, toInternationalPhone } from './phone';

/** Licence seniority options of the current checkout (CK-01); `label` is a message key. «Moins de 2 ans» blocks the booking. */
export const LICENCE_OPTIONS = [
  { value: 'lt2', label: 'licence.lt2' },
  { value: '2', label: 'licence.2' },
  { value: '5', label: 'licence.5' },
  { value: '10', label: 'licence.10' },
] as const satisfies readonly { value: Driver['licenceYears']; label: PlainKeyOf<typeof messages> }[];

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
/** Validation messages are read in the current language when the form validates. */
const m = (key: PlainKeyOf<typeof messages>) => zodMessage(messages, key);

const fields = z.object({
  firstName: z.string().trim().min(1, m('error.firstName')),
  lastName: z.string().trim().min(1, m('error.lastName')),
  /** Country of the driver; it also gives the phone's dial code. */
  country: z.string().trim().min(1, m('error.country')),
  /** Local digits (or a full «+…» number); checked with the country's dial code below. */
  phone: z.string().trim(),
  email: z.string().trim().min(1, m('error.email')).regex(EMAIL, m('error.emailInvalid')),
  licenceYears: z.enum(['lt2', '2', '5', '10']),
  terms: z.boolean(),
  address: z.string(),
  coupon: z.string().trim().max(40, m('error.couponLength')),
});

export type CheckoutValues = z.input<typeof fields>;

/** The address is required only for a delivery. */
export const checkoutSchema = (delivery: boolean) =>
  fields.superRefine((v, ctx) => {
    const phone = phoneError(dialOf(v.country) ?? '', v.phone);
    if (phone) ctx.addIssue({ code: 'custom', path: ['phone'], message: phone });
    if (delivery && v.address.trim().length < 8)
      ctx.addIssue({
        code: 'custom',
        path: ['address'],
        message: m('error.address').error(),
      });
    if (v.licenceYears === 'lt2')
      ctx.addIssue({
        code: 'custom',
        path: ['licenceYears'],
        message: m('error.licence').error(),
      });
    if (!v.terms) ctx.addIssue({ code: 'custom', path: ['terms'], message: m('error.terms').error() });
  });

/** Driver defaults: the signed-in user (country read from the phone's dial code), else empty with Maroc. */
export function driverDefaults(user: User | null): CheckoutValues {
  const [firstName = '', ...rest] = (user?.name ?? '').trim().split(/\s+/);
  const stored = user?.phone?.trim() ?? '';
  const country = stored ? countryOfPhone(stored) : DEFAULT_COUNTRY;
  const { dial, local } = splitPhone(stored);
  return {
    firstName,
    lastName: rest.join(' '),
    country,
    // A number from another country than the list knows keeps its own «+…».
    phone: dialOf(country) === dial ? local : stored,
    email: user?.email ?? '',
    licenceYears: '5',
    // Consent is never pre-ticked.
    terms: false,
    address: '',
    coupon: '',
  };
}

export const DRIVER_FIELDS = ['firstName', 'lastName', 'country', 'phone', 'email'] as const;

/** The driver posted with the booking: international phone, country name, licence (mapped to the server enum by the http layer). */
export function toDriver(v: CheckoutValues): Driver {
  return {
    firstName: v.firstName.trim(),
    lastName: v.lastName.trim(),
    email: v.email.trim(),
    phone: toInternationalPhone(dialOf(v.country) ?? '', v.phone),
    licenceYears: v.licenceYears,
    country: v.country.trim() || DEFAULT_COUNTRY,
  };
}

const lowerFirst = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

/**
 * «remboursement intégral jusqu’au mer. 11 nov. à 10:00, puis …» from the policy tiers (labels already in the
 * current language, Decision 96); `t` is the page's, so the summary follows a language change.
 */
export const refundSummary = (
  tiers: RefundTier[],
  t: Translate<typeof messages.catalogues.fr> = getT(messages),
): string =>
  `${tiers
    .map((tier, i) =>
      t(i ? 'refund.nextTier' : 'refund.tier', { outcome: lowerFirst(tier.outcome), when: lowerFirst(tier.when) }),
    )
    .join(', ')}.`;
