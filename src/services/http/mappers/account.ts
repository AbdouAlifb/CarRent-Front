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
    dateOfBirth: s,
    bio: s,
    marketingConsent: z.boolean().nullish(),
  })
  .passthrough();
export type ClientRecord = z.infer<typeof ClientSchema>;

export const AuthResponseSchema = z.object({ token: z.string(), client: ClientSchema }).passthrough();
export const ProfileUpdateSchema = z.object({ client: ClientSchema }).passthrough();
export const ForgotPasswordSchema = z.object({ message: s, clientId: s }).passthrough();

/**
 * Profile photo URL (IMG-4): uploads are served at `/uploads/profile-pictures/<file>` (not under `/api`);
 * Google photos are absolute URLs.
 */
export function avatarUrl(baseUrl: string, stored: string | null | undefined): string | undefined {
  const v = stored?.trim();
  if (!v) return undefined;
  if (/^https?:\/\//i.test(v)) return v;
  return `${baseUrl.replace(/\/$/, '')}/uploads/profile-pictures/${encodeURIComponent(v.replace(/^.*\//, ''))}`;
}

/** `baseUrl` (API origin) is needed for the photo URL: without it the user carries no `avatar`. */
export function toUser(c: ClientRecord, baseUrl?: string): User {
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
    // Consent modal (P11): asked while not `true` (null = never answered, as after a Google sign-up).
    ...(c.marketingConsent !== undefined ? { marketingConsent: c.marketingConsent } : {}),
    ...(baseUrl !== undefined
      ? {
          avatar: avatarUrl(baseUrl, c.profilePicture),
          dateOfBirth: c.dateOfBirth ? c.dateOfBirth.slice(0, 10) : undefined,
          bio: c.bio?.trim() || undefined,
        }
      : {}),
  };
}

/** Auth error codes of the backend → French. */
export const AUTH_MESSAGES = {
  INVALID_CREDENTIALS: 'E-mail ou mot de passe incorrect.',
  ACCOUNT_NOT_FOUND: 'Aucun compte n’existe avec cet e-mail.',
  GOOGLE_AUTH_ACCOUNT: 'Ce compte utilise la connexion Google : continuez avec Google.',
  // Google sign-in (P7, `POST /api/client/auth/google`)
  INVALID_GOOGLE_TOKEN: 'La connexion avec Google a échoué : réessayez, ou utilisez votre e-mail.',
  ACCOUNT_CONFLICT:
    'Un compte Cardnd existe déjà avec ces informations : connectez-vous avec votre e-mail et votre mot de passe.',
  GOOGLE_SIGNIN_ERROR: 'La connexion avec Google n’a pas abouti. Réessayez dans un instant.',
  EMAIL_EXISTS: 'Un compte existe déjà avec cet e-mail.',
  DB_INDEX_CONFLICT: 'L’inscription est momentanément indisponible. Réessayez plus tard.',
  INVALID_PHONE_NUMBER: 'Numéro de téléphone invalide. Format attendu : 06 12 34 56 78.',
  INVALID_CLIENT_NAME: 'Le nom doit contenir entre 2 et 80 caractères.',
  INVALID_DATE_OF_BIRTH: 'Date de naissance invalide.',
  INVALID_BIO: 'La présentation ne peut pas dépasser 500 caractères.',
  IMAGE_TOO_LARGE: 'L’image est trop volumineuse (maximum 10 Mo).',
  UNSUPPORTED_IMAGE_TYPE: 'Format d’image non pris en charge. Utilisez JPG, PNG, WEBP ou HEIC.',
  UPLOAD_FAILED: 'L’envoi de l’image a échoué. Veuillez réessayer.',
} as const;

export const authMessage = (code: string | undefined): string | undefined =>
  code && code in AUTH_MESSAGES ? AUTH_MESSAGES[code as keyof typeof AUTH_MESSAGES] : undefined;
