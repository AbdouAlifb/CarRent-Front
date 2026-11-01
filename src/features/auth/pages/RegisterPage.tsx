import { zodResolver } from '@hookform/resolvers/zod';
import clsx from 'clsx';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { Link, useSearchParams } from 'react-router';
import { paths } from '@/app/paths';
import { Button, Checkbox, TextField } from '@/design-system';
import { useRegister } from '@/services/queries';
import { AuthLayout } from '../components/AuthLayout';
import { Seo } from '@/components/seo/Seo';
import { AuthOptions } from '../components/AuthOptions';
import { AuthError, AuthFoot, AuthHeading, BackLink, PasswordField, PasswordRules } from '../components/AuthParts';
import { registerSchema, type RegisterValues } from '../schemas';
import { useAuthNavigation } from '../useAuthNavigation';
import styles from '../components/AuthParts.module.css';

/** Sign-up (screen 20): e-mail form by default, options step with `?step=options`. */
export default function RegisterPage() {
  const [params] = useSearchParams();
  const { link } = useAuthNavigation();
  return (
    <AuthLayout>
      <Seo title="Créer un compte" description="Créez votre compte Cardnd pour réserver plus vite, retrouver vos bons et échanger avec votre agence." path={paths.register} noindex />
      {params.get('step') === 'options' ? (
        <AuthOptions mode="register" emailTo={link(paths.register)} switchTo={link(paths.login)} />
      ) : (
        <RegisterForm />
      )}
    </AuthLayout>
  );
}

function RegisterForm() {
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
    signUp.mutate(v, { onSuccess: () => finish('Compte créé : bienvenue sur Cardnd !') }),
  );

  return (
    <form className={styles.form} onSubmit={onSubmit} noValidate>
      <BackLink to={link(paths.register, { step: 'options' })}>Retour aux options</BackLink>
      <AuthHeading lead="Créer un" accent="compte.">
        Quelques secondes, puis vous reprenez là où vous en étiez.
      </AuthHeading>
      {signUp.error && <AuthError message={signUp.error.message} />}
      <TextField
        label="Nom complet *"
        placeholder="Votre nom complet"
        autoComplete="name"
        error={errors.name?.message}
        {...register('name')}
      />
      <TextField
        label="E-mail *"
        type="email"
        placeholder="vous@exemple.com"
        autoComplete="email"
        inputMode="email"
        error={errors.email?.message}
        {...register('email')}
      />
      <PasswordField
        label="Mot de passe *"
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
            J’accepte de recevoir des communications marketing et des offres promotionnelles
          </Checkbox>
        )}
      />
      <Button type="submit" block loading={signUp.isPending}>
        Créer mon compte
      </Button>
      <p className={clsx('t-small t-muted', styles.terms)}>
        En créant un compte, vous acceptez les{' '}
        <Link to={paths.terms} className={styles.link}>
          Conditions générales
        </Link>{' '}
        et la{' '}
        <Link to={paths.privacy} className={styles.link}>
          Politique de confidentialité
        </Link>
        .
      </p>
      <AuthFoot text="Vous avez déjà un compte ?" to={link(paths.login, { step: 'email' })} cta="Se connecter" />
    </form>
  );
}
