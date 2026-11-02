import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useId, useRef, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { z } from 'zod';
import { Alert, Button, Sheet, TextAreaField, TextField, useToast } from '@/design-system';
import { ns, useT, zodMessage } from '@/i18n';
import { toISODate } from '@/lib/clock';
import type { ProfileUpdate, User } from '@/services/domain';
import { useUpdateProfile } from '@/services/queries';
import { messages, type AccountKey } from '../../i18n';
import { ProfilePhoto } from './ProfileCard';
import { BIO_MAX, photoProblem, profileChanges } from './profileForm';
import styles from './ProfileSheets.module.css';

/** Validation messages are read in the current language when the form validates. */
const m = (key: AccountKey) => zodMessage(messages, key);

const schema = z.object({
  name: z.string().trim().min(2, m('edit.error.name')).max(80, m('edit.error.nameLength')),
  email: z.string(),
  phone: z
    .string()
    .trim()
    .regex(/^(\+?[\d\s.-]{9,20})?$/, m('edit.error.phone')),
  dateOfBirth: z
    .string()
    .refine((v) => !v || (/^\d{4}-\d{2}-\d{2}$/.test(v) && v >= '1900-01-01' && v <= toISODate(new Date())), {
      ...m('edit.error.birthDate'),
    }),
  bio: z.string().max(BIO_MAX, zodMessage(messages, 'edit.error.bio', { max: BIO_MAX })),
});
type Values = z.infer<typeof schema>;

/**
 * «Informations personnelles» (EditProfileModal): photo (upload or removal), name, phone, date of birth and a
 * short presentation are saved on the account; the e-mail is the sign-in key and cannot be changed here.
 */
export function EditProfileSheet({ user, onClose }: { user: User; onClose: () => void }) {
  const t = useT(messages);
  const tc = useT(ns.common);
  const formId = useId();
  const toast = useToast();
  const update = useUpdateProfile();
  const fileRef = useRef<HTMLInputElement>(null);
  const [photo, setPhoto] = useState<{ file: File; url: string } | null>(null);
  const photoUrl = useRef<string | null>(null);
  const [removePhoto, setRemovePhoto] = useState(false);
  const [photoError, setPhotoError] = useState<AccountKey | null>(null);
  const {
    register,
    handleSubmit,
    control,
    formState: { errors },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: user.name,
      email: user.email,
      phone: user.phone,
      dateOfBirth: user.dateOfBirth ?? '',
      bio: user.bio ?? '',
    },
  });
  const bio = useWatch({ control, name: 'bio' });

  // The preview URL of the chosen photo is released when replaced and when the sheet closes.
  const release = () => {
    if (photoUrl.current) URL.revokeObjectURL(photoUrl.current);
    photoUrl.current = null;
  };
  useEffect(() => release, []);

  const pick = (file: File | undefined) => {
    if (!file) return;
    const problem = photoProblem(file);
    setPhotoError(problem);
    if (problem) return;
    release();
    photoUrl.current = URL.createObjectURL(file);
    setPhoto({ file, url: photoUrl.current });
    setRemovePhoto(false);
  };

  const shown = removePhoto ? undefined : photo ? photo.url : user.avatar;

  const submit = handleSubmit((v) => {
    const changes: ProfileUpdate = {
      ...profileChanges(user, v),
      ...(photo ? { picture: photo.file } : {}),
      ...(removePhoto && user.avatar ? { removePicture: true } : {}),
    };
    if (Object.keys(changes).length === 0) {
      onClose();
      return;
    }
    update.mutate(changes, {
      onSuccess: () => {
        onClose();
        toast.show(t('edit.saved'));
      },
    });
  });

  return (
    <Sheet
      open
      onClose={onClose}
      size="sm"
      eyebrow={tc('profile')}
      title={t('profile.info')}
      footer={
        <>
          <Button variant="ghost" size="sm" onClick={onClose}>
            {tc('cancel')}
          </Button>
          <Button type="submit" form={formId} size="sm" loading={update.isPending}>
            {tc('save')}
          </Button>
        </>
      }
    >
      <form id={formId} className={styles.form} noValidate onSubmit={submit}>
        <div className={styles.photoRow}>
          <ProfilePhoto user={{ name: user.name, avatar: shown }} size={64} />
          <div className={styles.photoActions}>
            <Button variant="ghost" size="sm" onClick={() => fileRef.current?.click()}>
              {shown ? t('edit.changePhoto') : t('edit.addPhoto')}
            </Button>
            {shown && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setPhoto(null);
                  setRemovePhoto(true);
                }}
              >
                {tc('remove')}
              </Button>
            )}
            <input
              ref={fileRef}
              className="u-visually-hidden"
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif,image/heic,image/heif"
              aria-label={t('edit.photo')}
              tabIndex={-1}
              onChange={(e) => {
                pick(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
          </div>
        </div>
        {photoError && <p className={styles.fieldError}>{t(photoError)}</p>}
        <TextField label={t('edit.name')} autoComplete="name" error={errors.name?.message} {...register('name')} />
        <TextField label={t('edit.email')} type="email" autoComplete="email" readOnly {...register('email')} />
        <TextField
          label={t('edit.phone')}
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          error={errors.phone?.message}
          {...register('phone')}
        />
        <TextField
          label={t('edit.birthDate')}
          type="date"
          autoComplete="bday"
          max={toISODate(new Date())}
          error={errors.dateOfBirth?.message}
          {...register('dateOfBirth')}
        />
        <TextAreaField
          label={t('edit.bio')}
          rows={3}
          maxLength={BIO_MAX}
          hint={`${bio.length}/${BIO_MAX}`}
          error={errors.bio?.message}
          {...register('bio')}
        />
        {update.error ? (
          <Alert tone="error">{update.error.message}</Alert>
        ) : (
          <Alert tone="warn">{t('edit.emailNote')}</Alert>
        )}
      </form>
    </Sheet>
  );
}
