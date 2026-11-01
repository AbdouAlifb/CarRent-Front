import { useNavigate } from 'react-router';
import { Button, Icon } from '@/design-system';
import { useGoogleSignIn } from '@/services/queries';
import { useAuthNavigation } from '../useAuthNavigation';
import { GoogleSignInButton } from '@/components/auth/GoogleSignInButton';
import { AuthError, AuthFoot, AuthHeading, OrDivider } from './AuthParts';

interface Props {
  mode: 'login' | 'register';
  /** Where «… avec e-mail et mot de passe» goes. */
  emailTo: string;
  /** The other mode's options step. */
  switchTo: string;
}

const COPY = {
  login: {
    lead: 'Bon retour',
    accent: 'parmi nous.',
    sub: 'Connectez-vous pour gérer vos réservations, vos favoris et vos messages.',
    email: 'Se connecter avec e-mail et mot de passe',
    switchText: 'Vous n’avez pas de compte ?',
    switchCta: 'Créer un compte',
  },
  register: {
    lead: 'Créer un',
    accent: 'compte.',
    sub: 'Réservez plus vite, retrouvez vos bons et échangez avec votre agence.',
    email: 'S’inscrire avec e-mail et mot de passe',
    switchText: 'Vous avez déjà un compte ?',
    switchCta: 'Se connecter',
  },
} as const;

/** Options step (screen 18): Google, or e-mail and password. */
export function AuthOptions({ mode, emailTo, switchTo }: Props) {
  const c = COPY[mode];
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
        onCredential={(credential) =>
          google.mutate(credential, { onSuccess: () => finish('Connexion réussie avec Google !') })
        }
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
