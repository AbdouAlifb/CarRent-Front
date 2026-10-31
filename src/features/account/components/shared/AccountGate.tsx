import type { ReactNode } from 'react';
import { useLocation } from 'react-router';
import { paths, withRedirect } from '@/app/paths';
import { ButtonLink, Icon, type IconName } from '@/design-system';
import styles from './AccountGate.module.css';

interface AccountGateProps {
  icon: IconName;
  title: string;
  children: ReactNode;
}

/** Signed-out panel (`.gate`): why to sign in, with sign-in / create-account links that come back here. */
export function AccountGate({ icon, title, children }: AccountGateProps) {
  const { pathname, search } = useLocation();
  const here = pathname + search;
  return (
    <div className={styles.gate}>
      <span className={styles.icon}>
        <Icon name={icon} size={30} strokeWidth={1.9} />
      </span>
      <h2 className={styles.title}>{title}</h2>
      <p className={styles.text}>{children}</p>
      <div className={styles.actions}>
        <ButtonLink to={withRedirect(paths.login, here)}>Se connecter</ButtonLink>
        <ButtonLink variant="ghost" to={withRedirect(paths.register, here)}>
          Créer un compte
        </ButtonLink>
      </div>
    </div>
  );
}
