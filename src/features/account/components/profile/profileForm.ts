import type { ProfileUpdate, User } from '@/services/domain';
import type { AccountKey } from '../../i18n';

/** The server's limits (clientauthController.updateProfile, uploadProfilePicture). */
const MAX_PHOTO_BYTES = 10 * 1024 * 1024;
const PHOTO_TYPES = /^image\/(jpeg|jpg|png|gif|webp|heic|heif)$/i;
export const BIO_MAX = 500;

export interface ProfileValues {
  name: string;
  phone: string;
  dateOfBirth: string;
  bio: string;
}

/** A photo the server accepts (null), or the message key of the reason it would refuse it. */
export function photoProblem(file: File): AccountKey | null {
  if (!PHOTO_TYPES.test(file.type)) return 'edit.error.photoType';
  if (file.size > MAX_PHOTO_BYTES) return 'edit.error.photoSize';
  return null;
}

/** Only what changed is sent (API-AUTH-8 «changed fields only»). */
export function profileChanges(user: User, v: ProfileValues): ProfileUpdate {
  const out: ProfileUpdate = {};
  if (v.name.trim() !== user.name) out.name = v.name.trim();
  if (v.phone.trim() !== (user.phone ?? '')) out.phone = v.phone.trim();
  if (v.dateOfBirth !== (user.dateOfBirth ?? '')) out.dateOfBirth = v.dateOfBirth;
  if (v.bio.trim() !== (user.bio ?? '')) out.bio = v.bio.trim();
  return out;
}
