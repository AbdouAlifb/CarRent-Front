import { zodResolver } from '@hookform/resolvers/zod';
import clsx from 'clsx';
import { Controller, useForm } from 'react-hook-form';
import { Link, useSearchParams } from 'react-router';
import { paths } from '@/app/paths';
import { Alert, Button, Checkbox, TextField } from '@/design-system';
import { ns, useT } from '@/i18n';
import { useLogin } from '@/services/queries';
import { AuthLayout } from '../components/AuthLayout';
import { Seo } from '@/components/seo/Seo';
import { AuthOptions } from '../components/AuthOptions';
import { AuthError, AuthFoot, AuthHeading, BackLink, PasswordField } from '../components/AuthParts';
import { messages } from '../i18n';
import { loginSchema, type LoginValues } from '../schemas';
import { useAuthNavigation } from '../useAuthNavigation';
import styles from '../components/AuthParts.module.css';

/** Sign-in (screens 18 and 19): options step, then e-mail and password (`?step=email`). */
export default function LoginPage() {
  const t = useT(messages);
  const [params] = useSearchParams();
  const { link } = useAuthNavigation();
  const expired = params.get('session') === 'expired';
  return (
    <AuthLayout>
      <Seo title={t('login.seoTitle')} description={t('login.seoDescription')} path={paths.login} noindex />
      {expired && <Alert tone="ok">{t('login.expired')}</Alert>}
      {params.get('step') === 'email' ? (
        <LoginForm />
      ) : (
        <AuthOptions
          mode="login"
          emailTo={link(paths.login, { step: 'email' })}
          switchTo={link(paths.register, { step: 'options' })}
        />
      )}
    </AuthLayout>
  );
}

function LoginForm() {
  const t = useT(messages);
  const tc = useT(ns.common);
  const { link, finish } = useAuthNavigation();
  const login = useLogin();
  const {
    register,
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '', remember: true },
  });

  const onSubmit = handleSubmit((v) =>
    login.mutate({ email: v.email, password: v.password }, { onSuccess: () => finish(t('login.success')) }),
  );

  return (
    <form className={styles.form} onSubmit={onSubmit} noValidate>
      <BackLink to={link(paths.login)}>{t('backToOptions')}</BackLink>
      <AuthHeading lead={t('login.lead')} accent={t('login.accent')}>
        {t('login.sub')}
      </AuthHeading>
      {login.error && <AuthError message={login.error.message} />}
      <TextField
        label={t('field.email')}
        type="email"
        placeholder={t('field.emailPlaceholder')}
        autoComplete="email"
        inputMode="email"
        error={errors.email?.message}
        {...register('email')}
      />
      <PasswordField
        label={t('field.password')}
        placeholder={t('field.passwordPlaceholder')}
        autoComplete="current-password"
        error={errors.password?.message}
        {...register('password')}
      />
      <div className={styles.row}>
        <Controller
          name="remember"
          control={control}
          render={({ field }) => (
            <Checkbox checked={field.value} onChange={field.onChange} className={styles.remember}>
              {t('login.remember')}
            </Checkbox>
          )}
        />
        <Link to={link(paths.forgotPassword)} className={clsx(styles.link, styles.forgot)}>
          {t('login.forgot')}
        </Link>
      </div>
      <Button type="submit" block loading={login.isPending}>
        {tc('signIn')}
      </Button>
      <AuthFoot text={t('noAccount')} to={link(paths.register)} cta={tc('signUp')} />
    </form>
  );
}
