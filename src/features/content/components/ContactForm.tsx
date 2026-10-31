import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Button, Icon, SelectField, TextAreaField, TextField, useToast } from '@/design-system';
import { useSession } from '@/services/queries';
import { CONTACT_SUBJECTS } from '../data/support';
import styles from './ContactForm.module.css';

const schema = z.object({
  name: z.string().trim().min(2, 'Indiquez votre nom.'),
  email: z.string().trim().min(1, 'Indiquez votre adresse e-mail.').pipe(z.email('Adresse e-mail invalide.')),
  subject: z.string().min(1, 'Choisissez un sujet.'),
  message: z
    .string()
    .trim()
    .min(10, 'Décrivez votre demande en quelques mots (10 caractères minimum).')
    .max(2000, 'Votre message ne doit pas dépasser 2 000 caractères.'),
});

type FormInput = z.input<typeof schema>;
type FormOutput = z.output<typeof schema>;

/**
 * Short contact form. Phase 1: no backend call, the submit only confirms with a toast.
 * Name and e-mail are prefilled from the session when signed in.
 */
export function ContactForm() {
  const toast = useToast();
  const { data: user } = useSession();
  const {
    register,
    handleSubmit,
    reset,
    getValues,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<FormInput, unknown, FormOutput>({
    resolver: zodResolver(schema),
    defaultValues: { name: '', email: '', subject: '', message: '' },
  });

  useEffect(() => {
    if (!user) return;
    if (!getValues('name')) setValue('name', user.name);
    if (!getValues('email')) setValue('email', user.email);
  }, [user, getValues, setValue]);

  const onSubmit = (values: FormOutput) => {
    // Phase 4: send to the support inbox through a mutation from '@/services/queries'.
    toast.show('Message envoyé');
    reset({ name: values.name, email: values.email, subject: '', message: '' });
  };

  return (
    <form className={styles.form} onSubmit={handleSubmit(onSubmit)} noValidate aria-label="Écrire à l’assistance">
      <div className={styles.fields}>
        <TextField
          label="Nom *"
          placeholder="Prénom et nom"
          autoComplete="name"
          error={errors.name?.message}
          {...register('name')}
        />
        <TextField
          label="E-mail *"
          type="email"
          inputMode="email"
          placeholder="vous@exemple.com"
          autoComplete="email"
          error={errors.email?.message}
          {...register('email')}
        />
        <SelectField
          label="Sujet *"
          className={`${styles.full} ${styles.subject}`}
          required
          error={errors.subject?.message}
          {...register('subject')}
        >
          <option value="" disabled>
            Choisissez un sujet
          </option>
          {CONTACT_SUBJECTS.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </SelectField>
        <TextAreaField
          label="Message *"
          className={styles.full}
          rows={5}
          placeholder="Votre question, avec votre numéro de réservation si vous en avez un."
          error={errors.message?.message}
          {...register('message')}
        />
      </div>
      <Button type="submit" block loading={isSubmitting} className={styles.submit}>
        Envoyer le message
        <Icon name="arrowRight" size={18} strokeWidth={2.2} />
      </Button>
      <p className={styles.note}>
        Pour une demande urgente sur une réservation en cours, privilégiez le chat ou WhatsApp.
      </p>
    </form>
  );
}
