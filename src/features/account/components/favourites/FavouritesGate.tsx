import clsx from 'clsx';
import { paths, withRedirect } from '@/app/paths';
import { ButtonLink, Icon } from '@/design-system';
import styles from './FavouritesGate.module.css';

/** Signed-out state (`.gate`): favourites need an account. */
export function FavouritesGate() {
  return (
    <div className={styles.gate}>
      <span className={styles.ei}>
        <Icon name="heart" size={30} strokeWidth={1.9} />
      </span>
      <b className={clsx('t-display', styles.title)}>Gardez vos coups de cœur</b>
      <p className={clsx('t-muted', styles.text)}>
        Connectez-vous pour enregistrer des véhicules et les retrouver sur tous vos appareils.
      </p>
      <div className={styles.actions}>
        <ButtonLink to={withRedirect(paths.login, paths.favourites)}>Se connecter</ButtonLink>
        <ButtonLink variant="ghost" to={withRedirect(paths.register, paths.favourites)}>
          Créer un compte
        </ButtonLink>
      </div>
    </div>
  );
}
