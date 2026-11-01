import { zodResolver } from '@hookform/resolvers/zod';
import { useId } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Alert, Button, Sheet, TextField, useToast } from '@/design-system';
import type { User } from '@/services/domain';
import { useUpdateProfile } from '@/services/queries';
import styles from './ProfileSheets.module.css';

const schema = z.object({
  name: z.string().trim().min(2, 'Indiquez votre nom complet.'),
  email: z.string(),
  phone: z
    .string()
    .trim()
    .regex(/^\+?[\d\s.-]{9,20}$/, 'Saisissez un numéro de téléphone valide.'),
});
type Values = z.infer<typeof schema>;

/**
 * «Informations personnelles» (EditProfileModal fields): name and phone are saved on the account;
 * the e-mail is the sign-in key and cannot be changed here.
 */
export function EditProfileSheet({ user, onClose }: { user: User; onClose: () => void }) {
  const formId = useId();
  const toast = useToast();
  const update = useUpdateProfile();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { name: user.name, email: user.email, phone: user.phone },
  });

  const submit = handleSubmit((v) =>
    update.mutate(
      { name: v.name.trim(), phone: v.phone.trim() },
      {
        onSuccess: () => {
          onClose();
          toast.show('Informations enregistrées.');
        },
      },
    ),
  );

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
        {update.error ? (
          <Alert tone="error">{update.error.message}</Alert>
        ) : (
          <Alert tone="warn">L’e-mail sert à vous connecter : pour le changer, contactez l’assistance.</Alert>
        )}
      </form>
    </Sheet>
  );
}
