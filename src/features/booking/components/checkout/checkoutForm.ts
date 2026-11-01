import { z } from 'zod';
import type { Driver, RefundTier, User } from '@/services/domain';
import { countryOfPhone, DEFAULT_COUNTRY, dialOf, phoneError, splitPhone, toInternationalPhone } from './phone';

/** Licence seniority options of the current checkout (CK-01). «Moins de 2 ans» blocks the booking. */
export const LICENCE_OPTIONS = [
  { value: 'lt2', label: 'Moins de 2 ans' },
  { value: '2', label: '2 à 5 ans' },
  { value: '5', label: '5 à 10 ans' },
  { value: '10', label: 'Plus de 10 ans' },
] as const satisfies readonly { value: Driver['licenceYears']; label: string }[];

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

const fields = z.object({
  firstName: z.string().trim().min(1, 'Indiquez le prénom du conducteur.'),
  lastName: z.string().trim().min(1, 'Indiquez le nom du conducteur.'),
  /** Country of the driver; it also gives the phone's dial code. */
  country: z.string().trim().min(1, 'Choisissez un pays.'),
  /** Local digits (or a full «+…» number); checked with the country's dial code below. */
  phone: z.string().trim(),
  email: z.string().trim().min(1, 'Indiquez votre e-mail.').regex(EMAIL, 'Format d’e-mail invalide.'),
  licenceYears: z.enum(['lt2', '2', '5', '10']),
  terms: z.boolean(),
  address: z.string(),
  coupon: z.string().trim().max(40, 'Code trop long.'),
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
        message: 'Indiquez l’adresse de livraison : rue, numéro et un point de repère.',
      });
    if (v.licenceYears === 'lt2')
      ctx.addIssue({
        code: 'custom',
        path: ['licenceYears'],
        message: 'Votre permis doit avoir au moins 2 ans pour réserver.',
      });
    if (!v.terms)
      ctx.addIssue({ code: 'custom', path: ['terms'], message: 'Acceptez les conditions générales pour continuer.' });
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

/** «remboursement intégral jusqu’au mer. 11 nov. à 10:00, puis …» from the policy tiers. */
export const refundSummary = (tiers: RefundTier[]): string =>
  `${tiers.map((t, i) => `${i ? 'puis ' : ''}${lowerFirst(t.outcome)} ${lowerFirst(t.when)}`).join(', ')}.`;
