import { zodResolver } from '@hookform/resolvers/zod';
import clsx from 'clsx';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { Link, useSearchParams } from 'react-router';
import { paths } from '@/app/paths';
import { Button, Checkbox, TextField } from '@/design-system';
import { ns, useT } from '@/i18n';
import { useRegister } from '@/services/queries';
import { AuthLayout } from '../components/AuthLayout';
import { Seo } from '@/components/seo/Seo';
import { AuthOptions } from '../components/AuthOptions';
import { AuthError, AuthFoot, AuthHeading, BackLink, PasswordField, PasswordRules } from '../components/AuthParts';
import { messages } from '../i18n';
import { registerSchema, type RegisterValues } from '../schemas';
import { useAuthNavigation } from '../useAuthNavigation';
import styles from '../components/AuthParts.module.css';

/** Sign-up (screen 20): e-mail form by default, options step with `?step=options`. */
export default function RegisterPage() {
  const t = useT(messages);
  const tc = useT(ns.common);
  const [params] = useSearchParams();
  const { link } = useAuthNavigation();
  return (
    <AuthLayout>
      <Seo title={tc('signUp')} description={t('register.seoDescription')} path={paths.register} noindex />
      {params.get('step') === 'options' ? (
        <AuthOptions mode="register" emailTo={link(paths.register)} switchTo={link(paths.login)} />
      ) : (
        <RegisterForm />
      )}
    </AuthLayout>
  );
}

function RegisterForm() {
  const t = useT(messages);
  const tc = useT(ns.common);
  const { link, finish } = useAuthNavigation();
  const signUp = useRegister();
  const {
    register,
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: { name: '', email: '', password: '', marketing: false },
  });
  const password = useWatch({ control, name: 'password' });

  const onSubmit = handleSubmit((v) =>
    signUp.mutate(v, { onSuccess: () => finish(t('register.success')) }),
  );

  return (
    <form className={styles.form} onSubmit={onSubmit} noValidate>
      <BackLink to={link(paths.register, { step: 'options' })}>{t('backToOptions')}</BackLink>
      <AuthHeading lead={t('options.register.lead')} accent={t('options.register.accent')}>
        {t('register.sub')}
      </AuthHeading>
      {signUp.error && <AuthError message={signUp.error.message} />}
      <TextField
        label={t('field.name')}
        placeholder={t('field.namePlaceholder')}
        autoComplete="name"
        error={errors.name?.message}
        {...register('name')}
      />
      <TextField
        label={t('field.email')}
        type="email"
        placeholder={t('field.emailExample')}
        autoComplete="email"
        inputMode="email"
        error={errors.email?.message}
        {...register('email')}
      />
      <PasswordField
        label={t('field.password')}
        placeholder="••••••••"
        autoComplete="new-password"
        error={errors.password?.message}
        {...register('password')}
      />
      <PasswordRules value={password} />
      <Controller
        name="marketing"
        control={control}
        render={({ field }) => (
          <Checkbox checked={field.value} onChange={field.onChange}>
            {t('register.marketing')}
          </Checkbox>
        )}
      />
      <Button type="submit" block loading={signUp.isPending}>
        {t('register.submit')}
      </Button>
      <p className={clsx('t-small t-muted', styles.terms)}>
        {t.rich('register.terms', {
          terms: (chunks) => (
            <Link to={paths.terms} className={styles.link}>
              {chunks}
            </Link>
          ),
          privacy: (chunks) => (
            <Link to={paths.privacy} className={styles.link}>
              {chunks}
            </Link>
          ),
        })}
      </p>
      <AuthFoot text={t('haveAccount')} to={link(paths.login, { step: 'email' })} cta={tc('signIn')} />
    </form>
  );
}
