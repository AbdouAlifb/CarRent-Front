import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router';
import { z } from 'zod';
import { paths, withRedirect } from '@/app/paths';
import { Button, Sheet, TextField } from '@/design-system';
import { GoogleSignInButton } from '@/components/auth/GoogleSignInButton';
import { AuthError, OrDivider, PasswordField } from '@/features/auth/components/AuthParts';
import type { User } from '@/services/domain';
import { useGoogleSignIn, useLogin } from '@/services/queries';
import styles from './ReserveSheets.module.css';

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const schema = z.object({
  email: z.string().trim().min(1, 'Saisissez votre e-mail.').regex(EMAIL, 'Format d’e-mail invalide.'),
  password: z.string().min(1, 'Saisissez votre mot de passe.'),
});
type Values = z.infer<typeof schema>;

interface Props {
  onClose: () => void;
  /** Signed in: the flow resumes (checkout), with the search it had. */
  onSignedIn: (user: User) => void;
  /** Where the account pages (sign-up, forgotten password) send the client back. */
  redirectTo: string;
}

/**
 * Sign-in before reserving (CK-03, Decision 3): Google or e-mail, in a sheet over the page, so the reserve
 * flow resumes in place. Google sign-in itself is built in the auth feature (P7); this sheet calls its hook.
 */
export function SignInSheet({ onClose, onSignedIn, redirectTo }: Props) {
  const login = useLogin();
  const google = useGoogleSignIn();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { email: '', password: '' } });
  const submit = handleSubmit((v) => login.mutate(v, { onSuccess: onSignedIn }));
  const error = login.error ?? google.error;

  return (
    <Sheet
      open
      size="sm"
      onClose={onClose}
      eyebrow="Dernière étape avant le paiement"
      title="Connectez-vous pour réserver"
    >
      <form className={styles.form} onSubmit={(e) => void submit(e)} noValidate>
        <p className="t-small t-muted">
          Vos réservations, vos bons et vos paiements sont rattachés à votre compte. Vos dates et horaires sont
          conservés.
        </p>
        {error && <AuthError message={error.message} />}
        <GoogleSignInButton
          loading={google.isPending}
          onCredential={(credential) => google.mutate(credential, { onSuccess: onSignedIn })}
        />
        <OrDivider />
        <TextField
          label="E-mail"
          type="email"
          placeholder="vous@exemple.com"
          autoComplete="email"
          inputMode="email"
          error={errors.email?.message}
          {...register('email')}
        />
        <PasswordField
          label="Mot de passe"
          placeholder="Votre mot de passe"
          autoComplete="current-password"
          error={errors.password?.message}
          {...register('password')}
        />
        <Link to={withRedirect(paths.forgotPassword, redirectTo)} className={styles.link}>
          Mot de passe oublié ?
        </Link>
        <Button type="submit" block loading={login.isPending}>
          Se connecter et continuer
        </Button>
        <p className={styles.signup}>
          Pas encore de compte ?{' '}
          <Link to={withRedirect(paths.register, redirectTo)} className={styles.link}>
            Créer un compte
          </Link>
        </p>
      </form>
    </Sheet>
  );
}
