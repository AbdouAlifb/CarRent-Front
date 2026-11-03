import { useLocation } from 'react-router';
import { paths, withRedirect } from '@/app/paths';
import { useFormat } from '@/app/state/preferences';
import { Avatar, ButtonLink, Icon, Pill, Skeleton } from '@/design-system';
import { ns, useT } from '@/i18n';
import type { ProfileStats, User } from '@/services/domain';
import { messages } from '../../i18n';
import styles from './ProfileCard.module.css';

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
  const t = useT(messages);
  const f = useFormat();
  return (
    <section className={styles.card} aria-label={t('card.label')}>
      <ProfilePhoto user={user} size={72} />
      <h2 className={styles.name}>{user.name}</h2>
      <span className="t-small t-muted">
        {user.email} · {user.phone}
      </span>
      <Pill tone="mint">{t.rich('card.memberSince', { date: f.monthYear(user.memberSince) })}</Pill>
      <div className={styles.stats}>
        <Stat value={stats?.trips} label={t('card.trips', { count: stats?.trips ?? 2 })} />
        <Stat value={stats?.favourites} label={t('card.favourites', { count: stats?.favourites ?? 2 })} />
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
  const t = useT(messages);
  const tc = useT(ns.common);
  const { pathname } = useLocation();
  return (
    <section className={styles.card} aria-label={t('card.guestLabel')}>
      <span className={styles.guestAvatar} aria-hidden="true">
        <Icon name="user" size={30} strokeWidth={1.8} />
      </span>
      <h2 className={styles.name}>{t('card.welcome')}</h2>
      <span className={`t-small t-muted ${styles.guestText}`}>{t('card.guestText')}</span>
      <ButtonLink block className={styles.firstAction} to={withRedirect(paths.login, pathname)}>
        {tc('signIn')}
      </ButtonLink>
      <ButtonLink block variant="ghost" to={withRedirect(paths.register, pathname)}>
        {tc('signUp')}
      </ButtonLink>
    </section>
  );
}

/** Loading placeholder with the card's footprint. */
export function ProfileCardSkeleton() {
  const t = useT(messages);
  return (
    <div className={styles.card} aria-busy="true" aria-label={t('card.loading')}>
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
