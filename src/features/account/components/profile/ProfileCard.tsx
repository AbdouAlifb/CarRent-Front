import { format, parseISO } from 'date-fns';
import { fr } from 'date-fns/locale';
import { useLocation } from 'react-router';
import { paths, withRedirect } from '@/app/paths';
import { Avatar, ButtonLink, Icon, Pill, Skeleton } from '@/design-system';
import type { ProfileStats, User } from '@/services/domain';
import styles from './ProfileCard.module.css';

const memberSince = (iso: string) => format(parseISO(iso), 'MMMM yyyy', { locale: fr });

function Stat({ value, label }: { value: number | undefined; label: string }) {
  return (
    <div>
      {value === undefined ? (
        <Skeleton width={30} height={31} radius={8} />
      ) : (
        <b className={styles.statValue}>{value}</b>
      )}
      <span className="t-small t-muted">{label}</span>
    </div>
  );
}

/** Identity card (`.prof-card`): avatar, name, contact, member since and the two counters. Sticky on desktop. */
export function ProfileCard({ user, stats }: { user: User; stats: ProfileStats | undefined }) {
  return (
    <section className={styles.card} aria-label="Votre compte">
      <ProfilePhoto user={user} size={72} />
      <h2 className={styles.name}>{user.name}</h2>
      <span className="t-small t-muted">
        {user.email} · {user.phone}
      </span>
      <Pill tone="mint">Membre depuis {memberSince(user.memberSince)}</Pill>
      <div className={styles.stats}>
        <Stat value={stats?.trips} label="réservations" />
        <Stat value={stats?.favourites} label="favoris" />
      </div>
    </section>
  );
}

/** The client's photo when uploaded, else the initials avatar. */
export function ProfilePhoto({ user, size }: { user: Pick<User, 'name' | 'avatar'>; size: number }) {
  if (!user.avatar) return <Avatar name={user.name} size={size} />;
  return (
    <img
      className={styles.photo}
      src={user.avatar}
      alt=""
      width={size}
      height={size}
      // Shown at the avatar's size: the CSS reads it.
      style={{ ['--size' as string]: `${size}px` }}
    />
  );
}

/** Signed-out card: welcome and the sign-in / create-account actions. */
export function GuestProfileCard() {
  const { pathname } = useLocation();
  return (
    <section className={styles.card} aria-label="Connexion">
      <span className={styles.guestAvatar} aria-hidden="true">
        <Icon name="user" size={30} strokeWidth={1.8} />
      </span>
      <h2 className={styles.name}>Bienvenue sur Cardnd</h2>
      <span className={`t-small t-muted ${styles.guestText}`}>
        Connectez-vous pour gérer vos réservations, vos favoris et vos messages.
      </span>
      <ButtonLink block className={styles.firstAction} to={withRedirect(paths.login, pathname)}>
        Se connecter
      </ButtonLink>
      <ButtonLink block variant="ghost" to={withRedirect(paths.register, pathname)}>
        Créer un compte
      </ButtonLink>
    </section>
  );
}

/** Loading placeholder with the card's footprint. */
export function ProfileCardSkeleton() {
  return (
    <div className={styles.card} aria-busy="true" aria-label="Chargement du profil">
      <Skeleton width={72} height={72} radius={36} />
      <Skeleton width={140} height={29} radius={8} />
      <Skeleton width={220} height={19} radius={8} />
      <Skeleton width={150} height={24} radius={999} />
      <div className={styles.stats}>
        <Skeleton height={78} radius={18} />
        <Skeleton height={78} radius={18} />
      </div>
    </div>
  );
}
