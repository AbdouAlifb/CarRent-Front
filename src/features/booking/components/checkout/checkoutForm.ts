import { z } from 'zod';
import type { Driver, RefundTier, User } from '@/services/domain';

/** Licence seniority options of the current checkout (CK-01). «Moins de 2 ans» blocks the booking. */
export const LICENCE_OPTIONS = [
  { value: 'lt2', label: 'Moins de 2 ans' },
  { value: '2', label: '2 à 5 ans' },
  { value: '5', label: '5 à 10 ans' },
  { value: '10', label: 'Plus de 10 ans' },
] as const satisfies readonly { value: Driver['licenceYears']; label: string }[];

const PHONE = /^0?[5-7]\d{8}$/;
const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

const fields = z.object({
  firstName: z.string().trim().min(1, 'Indiquez le prénom du conducteur.'),
  lastName: z.string().trim().min(1, 'Indiquez le nom du conducteur.'),
  phone: z
    .string()
    .trim()
    .min(1, 'Indiquez un numéro de téléphone.')
    .refine((v) => PHONE.test(v.replace(/[\s.-]/g, '')), 'Numéro marocain à 9 chiffres, ex. 6 12 34 56 78.'),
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

/** Driver defaults: the signed-in user, else empty. */
export function driverDefaults(user: User | null): CheckoutValues {
  const [firstName = '', ...rest] = (user?.name ?? '').trim().split(/\s+/);
  return {
    firstName,
    lastName: rest.join(' '),
    phone: (user?.phone ?? '').replace(/^\+212\s*/, ''),
    email: user?.email ?? '',
    licenceYears: '5',
    // Consent is never pre-ticked.
    terms: false,
    address: '',
    coupon: '',
  };
}

export const DRIVER_FIELDS = ['firstName', 'lastName', 'phone', 'email'] as const;

const lowerFirst = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

/** «remboursement intégral jusqu’au mer. 11 nov. à 10:00, puis …» from the policy tiers. */
export const refundSummary = (tiers: RefundTier[]): string =>
  `${tiers.map((t, i) => `${i ? 'puis ' : ''}${lowerFirst(t.outcome)} ${lowerFirst(t.when)}`).join(', ')}.`;
