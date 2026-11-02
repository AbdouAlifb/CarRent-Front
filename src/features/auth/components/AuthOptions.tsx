import { useNavigate } from 'react-router';
import { Button, Icon } from '@/design-system';
import { ns, useT } from '@/i18n';
import { useGoogleSignIn } from '@/services/queries';
import { useAuthNavigation } from '../useAuthNavigation';
import { GoogleSignInButton } from '@/components/auth/GoogleSignInButton';
import { messages } from '../i18n';
import { AuthError, AuthFoot, AuthHeading, OrDivider } from './AuthParts';

interface Props {
  mode: 'login' | 'register';
  /** Where «… avec e-mail et mot de passe» goes. */
  emailTo: string;
  /** The other mode's options step. */
  switchTo: string;
}

/** Options step (screen 18): Google, or e-mail and password. */
export function AuthOptions({ mode, emailTo, switchTo }: Props) {
  const t = useT(messages);
  const tc = useT(ns.common);
  const c = {
    lead: t(`options.${mode}.lead`),
    accent: t(`options.${mode}.accent`),
    sub: t(`options.${mode}.sub`),
    email: t(`options.${mode}.email`),
    switchText: mode === 'login' ? t('noAccount') : t('haveAccount'),
    switchCta: mode === 'login' ? tc('signUp') : tc('signIn'),
  };
  const navigate = useNavigate();
  const google = useGoogleSignIn();
  const { finish } = useAuthNavigation();
  return (
    <>
      <AuthHeading lead={c.lead} accent={c.accent}>
        {c.sub}
      </AuthHeading>
      {google.error && <AuthError message={google.error.message} />}
      <GoogleSignInButton
        loading={google.isPending}
        onCredential={(credential) => google.mutate(credential, { onSuccess: () => finish(t('googleSuccess')) })}
      />
      <OrDivider />
      <Button variant="ghost" block onClick={() => navigate(emailTo)}>
        <Icon name="mail" size={18} strokeWidth={1.9} />
        {c.email}
      </Button>
      <AuthFoot text={c.switchText} to={switchTo} cta={c.switchCta} />
    </>
  );
}
