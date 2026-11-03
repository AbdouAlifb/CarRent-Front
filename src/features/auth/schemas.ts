import { z } from 'zod';
import { zodMessage, type PlainKeyOf } from '@/i18n';
import { messages } from './i18n';

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
/** Validation messages are read in the current language when the form validates. */
const m = (key: PlainKeyOf<typeof messages>) => zodMessage(messages, key);

export const emailField = z.string().trim().min(1, m('error.emailRequired')).regex(EMAIL, m('error.emailInvalid'));

/** Password rules (D5), shown live under the field and enforced on submit. */
export const PASSWORD_RULES = [
  { id: 'length', label: 'rule.length', test: (v: string) => v.length >= 8 },
  { id: 'upper', label: 'rule.upper', test: (v: string) => /\p{Lu}/u.test(v) },
  { id: 'digit', label: 'rule.digit', test: (v: string) => /\d/.test(v) },
] as const;

export const newPasswordField = z
  .string()
  .min(1, m('error.passwordChoose'))
  .min(8, m('error.passwordLength'))
  .regex(/\p{Lu}/u, m('error.passwordUpper'))
  .regex(/\d/, m('error.passwordDigit'));

export const loginSchema = z.object({
  email: emailField,
  password: z.string().min(1, m('error.passwordRequired')),
  remember: z.boolean(),
});
export type LoginValues = z.infer<typeof loginSchema>;

export const registerSchema = z.object({
  name: z.string().trim().min(1, m('error.nameRequired')).min(2, m('error.nameRequired')),
  email: emailField,
  password: newPasswordField,
  marketing: z.boolean(),
});
export type RegisterValues = z.infer<typeof registerSchema>;

export const forgotSchema = z.object({ email: emailField });
export type ForgotValues = z.infer<typeof forgotSchema>;

export const resetSchema = z
  .object({
    code: z.string().trim().min(1, m('error.codeRequired')).min(4, m('error.codeLength')),
    password: newPasswordField,
    confirm: z.string().min(1, m('error.confirmRequired')),
  })
  .refine((v) => v.password === v.confirm, { path: ['confirm'], ...m('error.confirmMismatch') });
export type ResetValues = z.infer<typeof resetSchema>;
