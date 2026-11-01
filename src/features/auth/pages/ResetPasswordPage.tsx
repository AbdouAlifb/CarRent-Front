import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, useWatch } from 'react-hook-form';
import { useNavigate, useSearchParams } from 'react-router';
import { paths } from '@/app/paths';
import { Button, TextField, useToast } from '@/design-system';
import { useResetPassword } from '@/services/queries';
import { AuthLayout } from '../components/AuthLayout';
import { Seo } from '@/components/seo/Seo';
import { AuthError, AuthHeading, BackLink, PasswordField, PasswordRules } from '../components/AuthParts';
import { resetSchema, type ResetValues } from '../schemas';
import { useAuthNavigation } from '../useAuthNavigation';
import styles from '../components/AuthParts.module.css';

/** Reset password: the code from the e-mail (pre-filled from `?code=`) and a new password. */
export default function ResetPasswordPage() {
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
          toast.show('Mot de passe réinitialisé : vous pouvez vous connecter.');
          navigate(loginEmail, { replace: true });
        },
      },
    ),
  );

  return (
    <AuthLayout>
      <Seo title="Nouveau mot de passe" description="Choisissez un nouveau mot de passe pour votre compte Cardnd." path={paths.resetPassword} noindex />
      <form className={styles.form} onSubmit={onSubmit} noValidate>
        <AuthHeading lead="Nouveau" accent="mot de passe.">
          Il doit être différent de vos mots de passe précédents.
        </AuthHeading>
        {reset.error && <AuthError message={reset.error.message} />}
        <TextField
          label="Code reçu par e-mail *"
          placeholder="Entrez le code"
          autoComplete="one-time-code"
          error={errors.code?.message}
          {...register('code')}
        />
        <PasswordField
          label="Nouveau mot de passe *"
          placeholder="Entrez le nouveau mot de passe"
          autoComplete="new-password"
          error={errors.password?.message}
          {...register('password')}
        />
        <TextField
          label="Confirmez le mot de passe *"
          type="password"
          placeholder="Confirmez le mot de passe"
          autoComplete="new-password"
          error={errors.confirm?.message}
          {...register('confirm')}
        />
        <PasswordRules value={password} />
        <Button type="submit" block loading={reset.isPending}>
          Enregistrer
        </Button>
        <BackLink to={loginEmail}>Retour à la connexion</BackLink>
      </form>
    </AuthLayout>
  );
}
