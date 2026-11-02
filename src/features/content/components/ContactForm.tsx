import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useRef, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { z } from 'zod';
import { Alert, Button, Checkbox, Icon, SelectField, TextAreaField, TextField } from '@/design-system';
import { ApiError } from '@/services';
import { useSendContactMessage, useSession } from '@/services/queries';
import { CONTACT_SUBJECTS } from '../data/contact';
import styles from './ContactForm.module.css';

const schema = z.object({
  name: z.string().trim().min(2, 'Indiquez votre nom.'),
  email: z.string().trim().min(1, 'Indiquez votre adresse e-mail.').pipe(z.email('Adresse e-mail invalide.')),
  phone: z
    .string()
    .trim()
    .refine((v) => v === '' || /^\+?[\d\s().-]{6,24}$/.test(v), 'Numéro de téléphone invalide.'),
  subject: z.string().min(1, 'Choisissez un sujet.'),
  message: z
    .string()
    .trim()
    .min(10, 'Décrivez votre demande en quelques mots (10 caractères minimum).')
    .max(2000, 'Votre message ne doit pas dépasser 2 000 caractères.'),
  urgent: z.boolean(),
});

type FormInput = z.input<typeof schema>;
type FormOutput = z.output<typeof schema>;

const EMPTY: FormInput = { name: '', email: '', phone: '', subject: '', message: '', urgent: false };

/**
 * Contact form → `POST /api/send-email` (API-CNT-4) with the legacy body: the subject label («[URGENT] » first
 * when the box is ticked) and the message («Téléphone: …» first when a phone is given). Name and e-mail are
 * prefilled from the session. A server error shows inline; success replaces the form until «Écrire un autre
 * message».
 */
export function ContactForm() {
  const { data: user } = useSession();
  const send = useSendContactMessage();
  const [sentTo, setSentTo] = useState<string | null>(null);
  const doneRef = useRef<HTMLHeadingElement>(null);
  const {
    register,
    control,
    handleSubmit,
    reset,
    getValues,
    setValue,
    formState: { errors },
  } = useForm<FormInput, unknown, FormOutput>({ resolver: zodResolver(schema), defaultValues: EMPTY });

  useEffect(() => {
    if (!user) return;
    if (!getValues('name')) setValue('name', user.name);
    if (!getValues('email')) setValue('email', user.email);
  }, [user, getValues, setValue]);

  useEffect(() => {
    if (sentTo) doneRef.current?.focus();
  }, [sentTo]);

  const onSubmit = (values: FormOutput) => {
    send.mutate(values, {
      onSuccess: () => {
        setSentTo(values.email);
        reset({ ...EMPTY, name: values.name, email: values.email });
      },
    });
  };

  if (sentTo) {
    return (
      <div className={styles.done} role="status">
        <span className={styles.doneIcon}>
          <Icon name="check" size={26} strokeWidth={2.6} />
        </span>
        <h3 ref={doneRef} tabIndex={-1} className={`t-display ${styles.doneTitle}`}>
          Message reçu
        </h3>
        <p>Votre message a été envoyé avec succès. Notre équipe vous répondra très rapidement.</p>
        <p className={styles.doneTo}>
          Réponse par e-mail à <b>{sentTo}</b>.
        </p>
        <Button
          variant="ghost"
          onClick={() => {
            send.reset();
            setSentTo(null);
          }}
        >
          Écrire un autre message
        </Button>
      </div>
    );
  }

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
        <TextField
          label="Téléphone"
          type="tel"
          inputMode="tel"
          placeholder="+212 6XX XX XX XX"
          autoComplete="tel"
          error={errors.phone?.message}
          {...register('phone')}
        />
        <SelectField
          label="Sujet *"
          className={styles.subject}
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
        <Controller
          control={control}
          name="urgent"
          render={({ field }) => (
            <Checkbox className={styles.full} checked={field.value} onChange={field.onChange}>
              Ceci est un sujet urgent nécessitant une attention immédiate
            </Checkbox>
          )}
        />
      </div>
      {send.isError && (
        <Alert tone="error" className={styles.error}>
          {send.error instanceof ApiError ? send.error.message : 'Échec de l’envoi du message. Réessayez dans un instant.'}
        </Alert>
      )}
      <Button type="submit" block loading={send.isPending} className={styles.submit}>
        Envoyer le message
        <Icon name="arrowRight" size={18} strokeWidth={2.2} />
      </Button>
      <p className={styles.note}>
        Pour une demande urgente sur une réservation en cours, privilégiez le chat ou WhatsApp.
      </p>
    </form>
  );
}
