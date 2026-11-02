import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, useWatch } from 'react-hook-form';
import { useNavigate, useSearchParams } from 'react-router';
import { paths } from '@/app/paths';
import { Button, TextField, useToast } from '@/design-system';
import { ns, useT } from '@/i18n';
import { useResetPassword } from '@/services/queries';
import { AuthLayout } from '../components/AuthLayout';
import { Seo } from '@/components/seo/Seo';
import { AuthError, AuthHeading, BackLink, PasswordField, PasswordRules } from '../components/AuthParts';
import { messages } from '../i18n';
import { resetSchema, type ResetValues } from '../schemas';
import { useAuthNavigation } from '../useAuthNavigation';
import styles from '../components/AuthParts.module.css';

/** Reset password: the code from the e-mail (pre-filled from `?code=`) and a new password. */
export default function ResetPasswordPage() {
  const t = useT(messages);
  const tc = useT(ns.common);
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { link } = useAuthNavigation();
  const reset = useResetPassword();
  const {
    register,
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<ResetValues>({
    resolver: zodResolver(resetSchema),
    defaultValues: { code: params.get('code') ?? '', password: '', confirm: '' },
  });
  const password = useWatch({ control, name: 'password' });
  const loginEmail = link(paths.login, { step: 'email' });

  const onSubmit = handleSubmit((v) =>
    reset.mutate(
      { code: v.code, password: v.password },
      {
        onSuccess: () => {
          toast.show(t('reset.done'));
          navigate(loginEmail, { replace: true });
        },
      },
    ),
  );

  return (
    <AuthLayout>
      <Seo title={t('reset.seoTitle')} description={t('reset.seoDescription')} path={paths.resetPassword} noindex />
      <form className={styles.form} onSubmit={onSubmit} noValidate>
        <AuthHeading lead={t('reset.lead')} accent={t('reset.accent')}>
          {t('reset.sub')}
        </AuthHeading>
        {reset.error && <AuthError message={reset.error.message} />}
        <TextField
          label={t('field.code')}
          placeholder={t('field.codePlaceholder')}
          autoComplete="one-time-code"
          error={errors.code?.message}
          {...register('code')}
        />
        <PasswordField
          label={t('field.newPassword')}
          placeholder={t('field.newPasswordPlaceholder')}
          autoComplete="new-password"
          error={errors.password?.message}
          {...register('password')}
        />
        <TextField
          label={t('field.confirm')}
          type="password"
          placeholder={t('field.confirmPlaceholder')}
          autoComplete="new-password"
          error={errors.confirm?.message}
          {...register('confirm')}
        />
        <PasswordRules value={password} />
        <Button type="submit" block loading={reset.isPending}>
          {tc('save')}
        </Button>
        <BackLink to={loginEmail}>{t('backToLogin')}</BackLink>
      </form>
    </AuthLayout>
  );
}
