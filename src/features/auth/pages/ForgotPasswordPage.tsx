import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { paths } from '@/app/paths';
import { Button, ButtonLink, TextField } from '@/design-system';
import { useT } from '@/i18n';
import { useForgotPassword } from '@/services/queries';
import { AuthLayout } from '../components/AuthLayout';
import { Seo } from '@/components/seo/Seo';
import { AuthError, AuthHeading, BackLink, MailArt } from '../components/AuthParts';
import { messages } from '../i18n';
import { forgotSchema, type ForgotValues } from '../schemas';
import { useAuthNavigation } from '../useAuthNavigation';
import styles from '../components/AuthParts.module.css';

/** Forgot password (screen 21): e-mail → «Vérifiez votre boîte mail» → reset page. */
export default function ForgotPasswordPage() {
  const t = useT(messages);
  const { link } = useAuthNavigation();
  const forgot = useForgotPassword();
  const [sentTo, setSentTo] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ForgotValues>({ resolver: zodResolver(forgotSchema), defaultValues: { email: '' } });

  const onSubmit = handleSubmit((v) => forgot.mutate(v.email, { onSuccess: () => setSentTo(v.email) }));

  return (
    <AuthLayout>
      <Seo title={t('forgot.seoTitle')} description={t('forgot.seoDescription')} path={paths.forgotPassword} noindex />
      {sentTo ? (
        <>
          <MailArt />
          <AuthHeading lead={t('forgot.sentLead')} accent={t('forgot.sentAccent')}>
            {t.rich('forgot.sentText', { email: sentTo })}
          </AuthHeading>
          <ButtonLink block to={link(paths.resetPassword)}>
            {t('forgot.enterCode')}
          </ButtonLink>
          <ButtonLink variant="ghost" block to={link(paths.login, { step: 'email' })}>
            {t('backToLogin')}
          </ButtonLink>
        </>
      ) : (
        <form className={styles.form} onSubmit={onSubmit} noValidate>
          <BackLink to={link(paths.login, { step: 'email' })}>{t('backToLogin')}</BackLink>
          <AuthHeading lead={t('forgot.lead')} accent={t('forgot.accent')}>
            {t('forgot.sub')}
          </AuthHeading>
          {forgot.error && <AuthError message={forgot.error.message} />}
          <TextField
            label={t('field.email')}
            type="email"
            placeholder={t('field.emailPlaceholder')}
            autoComplete="email"
            inputMode="email"
            error={errors.email?.message}
            {...register('email')}
          />
          <Button type="submit" block loading={forgot.isPending}>
            {t('forgot.submit')}
          </Button>
        </form>
      )}
    </AuthLayout>
  );
}
