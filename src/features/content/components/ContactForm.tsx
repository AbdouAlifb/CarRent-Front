import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useRef, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { z } from 'zod';
import { Alert, Button, Checkbox, Icon, SelectField, TextAreaField, TextField } from '@/design-system';
import { ns, translate, useT, zodMessage, type PlainKeyOf } from '@/i18n';
import { ApiError } from '@/services';
import { useSendContactMessage, useSession } from '@/services/queries';
import { CONTACT_SUBJECTS } from '../data/contact';
import { messages } from '../i18n';
import styles from './ContactForm.module.css';

/** Validation messages, read in the current language when the form validates. */
const m = (key: PlainKeyOf<typeof messages>) => zodMessage(messages, key);

const schema = z.object({
  name: z.string().trim().min(2, m('form.error.name')),
  email: z.string().trim().min(1, m('form.error.emailRequired')).pipe(z.email(m('form.error.email'))),
  phone: z
    .string()
    .trim()
    .refine((v) => v === '' || /^\+?[\d\s().-]{6,24}$/.test(v), m('form.error.phone')),
  subject: z.string().min(1, m('form.error.subject')),
  message: z
    .string()
    .trim()
    .min(10, m('form.error.messageShort'))
    .max(2000, m('form.error.messageLong')),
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
  const t = useT(messages);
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
          {t('form.done.title')}
        </h3>
        <p>{t('form.done.text')}</p>
        <p className={styles.doneTo}>{t.rich('form.done.to', { email: sentTo, b: (chunks) => <b>{chunks}</b> })}</p>
        <Button
          variant="ghost"
          onClick={() => {
            send.reset();
            setSentTo(null);
          }}
        >
          {t('form.done.again')}
        </Button>
      </div>
    );
  }

  return (
    <form className={styles.form} onSubmit={handleSubmit(onSubmit)} noValidate aria-label={t('form.label')}>
      <div className={styles.fields}>
        <TextField
          label={t('form.name')}
          placeholder={t('form.namePlaceholder')}
          autoComplete="name"
          error={errors.name?.message}
          {...register('name')}
        />
        <TextField
          label={t('form.email')}
          type="email"
          inputMode="email"
          placeholder={t('form.emailPlaceholder')}
          autoComplete="email"
          error={errors.email?.message}
          {...register('email')}
        />
        <TextField
          label={t('form.phone')}
          type="tel"
          inputMode="tel"
          placeholder="+212 6XX XX XX XX"
          autoComplete="tel"
          error={errors.phone?.message}
          {...register('phone')}
        />
        <SelectField
          label={t('form.subject')}
          className={styles.subject}
          required
          error={errors.subject?.message}
          {...register('subject')}
        >
          <option value="" disabled>
            {t('form.subjectPlaceholder')}
          </option>
          {CONTACT_SUBJECTS.map((s) => (
            <option key={s.id} value={s.value}>
              {t(`subject.${s.id}`)}
            </option>
          ))}
        </SelectField>
        <TextAreaField
          label={t('form.message')}
          className={styles.full}
          rows={5}
          placeholder={t('form.messagePlaceholder')}
          error={errors.message?.message}
          {...register('message')}
        />
        <Controller
          control={control}
          name="urgent"
          render={({ field }) => (
            <Checkbox className={styles.full} checked={field.value} onChange={field.onChange}>
              {t('form.urgent')}
            </Checkbox>
          )}
        />
      </div>
      {send.isError && (
        <Alert tone="error" className={styles.error}>
          {send.error instanceof ApiError ? send.error.message : translate(ns.errors, 'contact.failed')}
        </Alert>
      )}
      <Button type="submit" block loading={send.isPending} className={styles.submit}>
        {t('form.submit')}
        <Icon name="arrowRight" size={18} strokeWidth={2.2} />
      </Button>
      <p className={styles.note}>{t('form.note')}</p>
    </form>
  );
}
