import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useId, useRef, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { z } from 'zod';
import { Alert, Button, Sheet, TextAreaField, TextField, useToast } from '@/design-system';
import { toISODate } from '@/lib/clock';
import type { ProfileUpdate, User } from '@/services/domain';
import { useUpdateProfile } from '@/services/queries';
import { ProfilePhoto } from './ProfileCard';
import { BIO_MAX, photoProblem, profileChanges } from './profileForm';
import styles from './ProfileSheets.module.css';


const schema = z.object({
  name: z.string().trim().min(2, 'Indiquez votre nom complet.').max(80, 'Le nom doit contenir 80 caractères au plus.'),
  email: z.string(),
  phone: z
    .string()
    .trim()
    .regex(/^(\+?[\d\s.-]{9,20})?$/, 'Saisissez un numéro de téléphone valide.'),
  dateOfBirth: z
    .string()
    .refine((v) => !v || (/^\d{4}-\d{2}-\d{2}$/.test(v) && v >= '1900-01-01' && v <= toISODate(new Date())), {
      message: 'Date de naissance invalide.',
    }),
  bio: z.string().max(BIO_MAX, `${BIO_MAX} caractères au plus.`),
});
type Values = z.infer<typeof schema>;


/**
 * «Informations personnelles» (EditProfileModal): photo (upload or removal), name, phone, date of birth and a
 * short presentation are saved on the account; the e-mail is the sign-in key and cannot be changed here.
 */
export function EditProfileSheet({ user, onClose }: { user: User; onClose: () => void }) {
  const formId = useId();
  const toast = useToast();
  const update = useUpdateProfile();
  const fileRef = useRef<HTMLInputElement>(null);
  const [photo, setPhoto] = useState<{ file: File; url: string } | null>(null);
  const photoUrl = useRef<string | null>(null);
  const [removePhoto, setRemovePhoto] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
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
        toast.show('Informations enregistrées.');
      },
    });
  });

  return (
    <Sheet
      open
      onClose={onClose}
      size="sm"
      eyebrow="Profil"
      title="Informations personnelles"
      footer={
        <>
          <Button variant="ghost" size="sm" onClick={onClose}>
            Annuler
          </Button>
          <Button type="submit" form={formId} size="sm" loading={update.isPending}>
            Enregistrer
          </Button>
        </>
      }
    >
      <form id={formId} className={styles.form} noValidate onSubmit={submit}>
        <div className={styles.photoRow}>
          <ProfilePhoto user={{ name: user.name, avatar: shown }} size={64} />
          <div className={styles.photoActions}>
            <Button variant="ghost" size="sm" onClick={() => fileRef.current?.click()}>
              {shown ? 'Changer la photo' : 'Ajouter une photo'}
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
                Retirer
              </Button>
            )}
            <input
              ref={fileRef}
              className="u-visually-hidden"
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif,image/heic,image/heif"
              aria-label="Photo de profil"
              tabIndex={-1}
              onChange={(e) => {
                pick(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
          </div>
        </div>
        {photoError && <p className={styles.fieldError}>{photoError}</p>}
        <TextField label="Nom complet" autoComplete="name" error={errors.name?.message} {...register('name')} />
        <TextField label="E-mail" type="email" autoComplete="email" readOnly {...register('email')} />
        <TextField
          label="Téléphone"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          error={errors.phone?.message}
          {...register('phone')}
        />
        <TextField
          label="Date de naissance"
          type="date"
          autoComplete="bday"
          max={toISODate(new Date())}
          error={errors.dateOfBirth?.message}
          {...register('dateOfBirth')}
        />
        <TextAreaField
          label="Présentation (facultatif)"
          rows={3}
          maxLength={BIO_MAX}
          hint={`${bio.length}/${BIO_MAX}`}
          error={errors.bio?.message}
          {...register('bio')}
        />
        {update.error ? (
          <Alert tone="error">{update.error.message}</Alert>
        ) : (
          <Alert tone="warn">L’e-mail sert à vous connecter : pour le changer, contactez l’assistance.</Alert>
        )}
      </form>
    </Sheet>
  );
}
