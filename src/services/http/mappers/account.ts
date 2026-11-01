/**
 * Account: client schemas and mappers.
 * Endpoints: /api/client/auth/login, /register, /me, /profile/update, /forgot-password, /reset-password,
 * /api/stats/client/dashboard.
 */
import { z } from 'zod';
import type { User } from '../../domain';

const s = z.string().nullish();

export const ClientSchema = z
  .object({
    clientId: s,
    _id: s,
    clientname: s,
    clientName: s,
    firstName: s,
    lastName: s,
    email: s,
    phoneNumber: s,
    createdAt: s,
    profilePicture: s,
    marketingConsent: z.boolean().nullish(),
  })
  .passthrough();
export type ClientRecord = z.infer<typeof ClientSchema>;

export const AuthResponseSchema = z.object({ token: z.string(), client: ClientSchema }).passthrough();
export const ProfileUpdateSchema = z.object({ client: ClientSchema }).passthrough();
export const ForgotPasswordSchema = z.object({ message: s, clientId: s }).passthrough();

export function toUser(c: ClientRecord): User {
  const id = String(c.clientId ?? c._id ?? '');
  const name =
    (c.clientname ?? c.clientName ?? '').trim() ||
    [c.firstName, c.lastName].filter(Boolean).join(' ').trim() ||
    (c.email ?? '').split('@')[0] ||
    'Client';
  return {
    id,
    name,
    email: c.email ?? '',
    phone: c.phoneNumber ?? '',
    memberSince: (c.createdAt ?? new Date().toISOString()).slice(0, 10),
  };
}

/** Auth error codes of the backend → French. */
export const AUTH_MESSAGES = {
  INVALID_CREDENTIALS: 'E-mail ou mot de passe incorrect.',
  ACCOUNT_NOT_FOUND: 'Aucun compte n’existe avec cet e-mail.',
  GOOGLE_AUTH_ACCOUNT: 'Ce compte utilise la connexion Google : continuez avec Google.',
  EMAIL_EXISTS: 'Un compte existe déjà avec cet e-mail.',
  DB_INDEX_CONFLICT: 'L’inscription est momentanément indisponible. Réessayez plus tard.',
  INVALID_PHONE_NUMBER: 'Numéro de téléphone invalide. Format attendu : 06 12 34 56 78.',
  INVALID_CLIENT_NAME: 'Le nom doit contenir entre 2 et 80 caractères.',
} as const;

export const authMessage = (code: string | undefined): string | undefined =>
  code && code in AUTH_MESSAGES ? AUTH_MESSAGES[code as keyof typeof AUTH_MESSAGES] : undefined;
