import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { paths } from '@/app/paths';
import { Button, ButtonLink, TextField } from '@/design-system';
import { useForgotPassword } from '@/services/queries';
import { AuthLayout } from '../components/AuthLayout';
import { Seo } from '@/components/seo/Seo';
import { AuthError, AuthHeading, BackLink, MailArt } from '../components/AuthParts';
import { forgotSchema, type ForgotValues } from '../schemas';
import { useAuthNavigation } from '../useAuthNavigation';
import styles from '../components/AuthParts.module.css';

/** Forgot password (screen 21): e-mail → «Vérifiez votre boîte mail» → reset page. */
export default function ForgotPasswordPage() {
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
      <Seo title="Mot de passe oublié" description="Recevez un code par e-mail pour choisir un nouveau mot de passe Cardnd." path={paths.forgotPassword} noindex />
      {sentTo ? (
        <>
          <MailArt />
          <AuthHeading lead="Vérifiez votre" accent="boîte mail.">
            Si un compte existe pour {sentTo}, vous recevrez un lien de réinitialisation dans quelques minutes.
          </AuthHeading>
          <ButtonLink block to={link(paths.resetPassword)}>
            Saisir le code reçu
          </ButtonLink>
          <ButtonLink variant="ghost" block to={link(paths.login, { step: 'email' })}>
            Retour à la connexion
          </ButtonLink>
        </>
      ) : (
        <form className={styles.form} onSubmit={onSubmit} noValidate>
          <BackLink to={link(paths.login, { step: 'email' })}>Retour à la connexion</BackLink>
          <AuthHeading lead="Mot de passe" accent="oublié ?">
            Entrez votre e-mail : nous vous envoyons un lien pour le réinitialiser.
          </AuthHeading>
          {forgot.error && <AuthError message={forgot.error.message} />}
          <TextField
            label="E-mail *"
            type="email"
            placeholder="Entrez votre e-mail"
            autoComplete="email"
            inputMode="email"
            error={errors.email?.message}
            {...register('email')}
          />
          <Button type="submit" block loading={forgot.isPending}>
            Envoyer le lien
          </Button>
        </form>
      )}
    </AuthLayout>
  );
}
