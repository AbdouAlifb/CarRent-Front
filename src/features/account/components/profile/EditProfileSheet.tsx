import { zodResolver } from '@hookform/resolvers/zod';
import { useId } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Alert, Button, Sheet, TextField, useToast } from '@/design-system';
import type { User } from '@/services/domain';
import styles from './ProfileSheets.module.css';

const schema = z.object({
  name: z.string().trim().min(2, 'Indiquez votre nom complet.'),
  email: z.string().trim().email('Saisissez une adresse e-mail valide.'),
  phone: z
    .string()
    .trim()
    .regex(/^\+?[\d\s.-]{9,20}$/, 'Saisissez un numéro de téléphone valide.'),
});
type Values = z.infer<typeof schema>;

/**
 * «Informations personnelles» (EditProfileModal fields). The services have no profile update yet,
 * so a valid form is checked and the user is told that nothing was changed.
 */
export function EditProfileSheet({ user, onClose }: { user: User; onClose: () => void }) {
  const formId = useId();
  const toast = useToast();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { name: user.name, email: user.email, phone: user.phone },
  });

  const submit = handleSubmit(() => {
    onClose();
    toast.show('La modification en ligne arrive bientôt : rien n’a été changé.');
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
          <Button type="submit" form={formId} size="sm">
            Enregistrer
          </Button>
        </>
      }
    >
      <form id={formId} className={styles.form} noValidate onSubmit={submit}>
        <TextField label="Nom complet" autoComplete="name" error={errors.name?.message} {...register('name')} />
        <TextField
          label="E-mail"
          type="email"
          autoComplete="email"
          error={errors.email?.message}
          {...register('email')}
        />
        <TextField
          label="Téléphone"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          error={errors.phone?.message}
          {...register('phone')}
        />
        <Alert tone="warn">
          La modification en ligne de ces informations arrive bientôt. En attendant, l’assistance peut les mettre à
          jour.
        </Alert>
      </form>
    </Sheet>
  );
}
