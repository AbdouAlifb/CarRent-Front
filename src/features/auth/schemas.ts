import { z } from 'zod';

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

export const emailField = z.string().trim().min(1, 'Saisissez votre e-mail.').regex(EMAIL, 'Format d’e-mail invalide.');

/** Password rules (D5), shown live under the field and enforced on submit. */
export const PASSWORD_RULES = [
  { id: 'length', label: '8 caractères min.', test: (v: string) => v.length >= 8 },
  { id: 'upper', label: '1 majuscule', test: (v: string) => /\p{Lu}/u.test(v) },
  { id: 'digit', label: '1 chiffre', test: (v: string) => /\d/.test(v) },
] as const;

export const newPasswordField = z
  .string()
  .min(1, 'Choisissez un mot de passe.')
  .min(8, 'Au moins 8 caractères.')
  .regex(/\p{Lu}/u, 'Ajoutez une lettre majuscule.')
  .regex(/\d/, 'Ajoutez un chiffre.');

export const loginSchema = z.object({
  email: emailField,
  password: z.string().min(1, 'Saisissez votre mot de passe.'),
  remember: z.boolean(),
});
export type LoginValues = z.infer<typeof loginSchema>;

export const registerSchema = z.object({
  name: z.string().trim().min(1, 'Saisissez votre nom complet.').min(2, 'Saisissez votre nom complet.'),
  email: emailField,
  password: newPasswordField,
  marketing: z.boolean(),
});
export type RegisterValues = z.infer<typeof registerSchema>;

export const forgotSchema = z.object({ email: emailField });
export type ForgotValues = z.infer<typeof forgotSchema>;

export const resetSchema = z
  .object({
    code: z
      .string()
      .trim()
      .min(1, 'Saisissez le code reçu par e-mail.')
      .min(4, 'Le code contient au moins 4 caractères.'),
    password: newPasswordField,
    confirm: z.string().min(1, 'Confirmez le mot de passe.'),
  })
  .refine((v) => v.password === v.confirm, { path: ['confirm'], message: 'Les mots de passe ne correspondent pas.' });
export type ResetValues = z.infer<typeof resetSchema>;
