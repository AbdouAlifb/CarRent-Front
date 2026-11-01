import { zodResolver } from '@hookform/resolvers/zod';
import clsx from 'clsx';
import { Controller, useForm } from 'react-hook-form';
import { Link, useSearchParams } from 'react-router';
import { paths } from '@/app/paths';
import { Alert, Button, Checkbox, TextField } from '@/design-system';
import { useLogin } from '@/services/queries';
import { AuthLayout } from '../components/AuthLayout';
import { Seo } from '@/components/seo/Seo';
import { AuthOptions } from '../components/AuthOptions';
import { AuthError, AuthFoot, AuthHeading, BackLink, PasswordField } from '../components/AuthParts';
import { loginSchema, type LoginValues } from '../schemas';
import { useAuthNavigation } from '../useAuthNavigation';
import styles from '../components/AuthParts.module.css';

/** Sign-in (screens 18 and 19): options step, then e-mail and password (`?step=email`). */
export default function LoginPage() {
  const [params] = useSearchParams();
  const { link } = useAuthNavigation();
  const expired = params.get('session') === 'expired';
  return (
    <AuthLayout>
      <Seo title="Se connecter" description="Connectez-vous à Cardnd pour gérer vos réservations, vos favoris et vos messages." path={paths.login} noindex />
      {expired && <Alert tone="ok">Votre session a expiré. Reconnectez-vous pour continuer.</Alert>}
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
    login.mutate({ email: v.email, password: v.password }, { onSuccess: () => finish('Connexion réussie') }),
  );

  return (
    <form className={styles.form} onSubmit={onSubmit} noValidate>
      <BackLink to={link(paths.login)}>Retour aux options</BackLink>
      <AuthHeading lead="Se" accent="connecter.">
        Avec votre e-mail et votre mot de passe.
      </AuthHeading>
      {login.error && <AuthError message={login.error.message} />}
      <TextField
        label="E-mail *"
        type="email"
        placeholder="Entrez votre e-mail"
        autoComplete="email"
        inputMode="email"
        error={errors.email?.message}
        {...register('email')}
      />
      <PasswordField
        label="Mot de passe *"
        placeholder="Entrez votre mot de passe"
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
              Se souvenir de moi
            </Checkbox>
          )}
        />
        <Link to={link(paths.forgotPassword)} className={clsx(styles.link, styles.forgot)}>
          Mot de passe oublié ?
        </Link>
      </div>
      <Button type="submit" block loading={login.isPending}>
        Se connecter
      </Button>
      <AuthFoot text="Vous n’avez pas de compte ?" to={link(paths.register)} cta="Créer un compte" />
    </form>
  );
}
