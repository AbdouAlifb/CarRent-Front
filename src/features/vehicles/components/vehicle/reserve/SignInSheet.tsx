import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router';
import { z } from 'zod';
import { paths, withRedirect } from '@/app/paths';
import { Button, Sheet, TextField } from '@/design-system';
import { GoogleSignInButton } from '@/components/auth/GoogleSignInButton';
import { AuthError, OrDivider, PasswordField } from '@/features/auth/components/AuthParts';
import { ns, useT, zodMessage } from '@/i18n';
import type { User } from '@/services/domain';
import { useGoogleSignIn, useLogin } from '@/services/queries';
import { messages } from '../../../i18n';
import styles from './ReserveSheets.module.css';

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
/** Validation messages are read in the current language when the form validates. */
const schema = z.object({
  email: z
    .string()
    .trim()
    .min(1, zodMessage(messages, 'signIn.error.emailRequired'))
    .regex(EMAIL, zodMessage(messages, 'signIn.error.emailInvalid')),
  password: z.string().min(1, zodMessage(messages, 'signIn.error.passwordRequired')),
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
  const t = useT(messages);
  const tc = useT(ns.common);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { email: '', password: '' } });
  const submit = handleSubmit((v) => login.mutate(v, { onSuccess: onSignedIn }));
  const error = login.error ?? google.error;

  return (
    <Sheet open size="sm" onClose={onClose} eyebrow={t('signIn.eyebrow')} title={t('signIn.title')}>
      <form className={styles.form} onSubmit={(e) => void submit(e)} noValidate>
        <p className="t-small t-muted">{t('signIn.text')}</p>
        {error && <AuthError message={error.message} />}
        <GoogleSignInButton
          loading={google.isPending}
          onCredential={(credential) => google.mutate(credential, { onSuccess: onSignedIn })}
        />
        <OrDivider />
        <TextField
          label={t('signIn.email')}
          type="email"
          placeholder={t('signIn.emailPlaceholder')}
          autoComplete="email"
          inputMode="email"
          error={errors.email?.message}
          {...register('email')}
        />
        <PasswordField
          label={t('signIn.password')}
          placeholder={t('signIn.passwordPlaceholder')}
          autoComplete="current-password"
          error={errors.password?.message}
          {...register('password')}
        />
        <Link to={withRedirect(paths.forgotPassword, redirectTo)} className={styles.link}>
          {t('signIn.forgot')}
        </Link>
        <Button type="submit" block loading={login.isPending}>
          {t('signIn.submit')}
        </Button>
        <p className={styles.signup}>
          {t('signIn.noAccount')}{' '}
          <Link to={withRedirect(paths.register, redirectTo)} className={styles.link}>
            {tc('signUp')}
          </Link>
        </p>
      </form>
    </Sheet>
  );
}
