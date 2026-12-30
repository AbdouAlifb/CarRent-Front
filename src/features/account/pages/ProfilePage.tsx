import { useState } from 'react';
import { useNavigate } from 'react-router';
import { paths } from '@/app/paths';
import { useOverlays } from '@/app/state/overlays';
import { usePreferences } from '@/app/state/preferences';
import { Seo } from '@/components/seo/Seo';
import { SupportLinks } from '@/components/support/SupportLinks';
import { Skeleton, useToast } from '@/design-system';
import { LANGUAGE_NAMES, ns, useT } from '@/i18n';
import type { User } from '@/services/domain';
import {
  useFavourites,
  useLogout,
  usePartnerStatus,
  usePlatformConfig,
  useProfileStats,
  useSession,
  useThreads,
  useTrips,
} from '@/services/queries';
import { favouritesLabel } from '../components/favourites/favouritesLabel';
import { EditProfileSheet } from '../components/profile/EditProfileSheet';
import { GuestProfileCard, ProfileCard, ProfileCardSkeleton } from '../components/profile/ProfileCard';
import { ProfileGroup, ProfileList, ProfileRow } from '../components/profile/ProfileList';
import { SecuritySheet } from '../components/profile/SecuritySheet';
import { PageHeader } from '../components/shared/PageHeader';
import { messages } from '../i18n';
import styles from './ProfilePage.module.css';

/** Keeps the hint line's height while its data loads. */
const LOADING_HINT = ' ';

/** «Votre profil» (screen 12): identity card and the account shortcuts. */
export default function ProfilePage() {
  const t = useT(messages);
  const session = useSession();
  return (
    <div className="l-wrap m-page">
      <Seo title={t('profile.seoTitle')} description={t('profile.seoDescription')} path={paths.profile} noindex />
      <PageHeader lead={t('profile.lead')} accent={t('profile.accent')} />
      {session.isPending ? (
        <div className={styles.layout}>
          <ProfileCardSkeleton />
          <Skeleton height={220} radius={26} />
        </div>
      ) : session.data ? (
        <SignedIn user={session.data} />
      ) : (
        <div className={styles.layout}>
          <GuestProfileCard />
          <ProfileList>
            <ProfileGroup>
              <CommonRows />
            </ProfileGroup>
          </ProfileList>
        </div>
      )}
    </div>
  );
}

/** Rows shown signed in and signed out: preferences, partner, help. */
function PreferencesRow() {
  const ts = useT(ns.shell);
  const overlays = useOverlays();
  const { language, currency } = usePreferences();
  return (
    <ProfileRow
      icon="globe"
      title={ts('preferences')}
      hint={`${LANGUAGE_NAMES[language]} · ${currency}`}
      onClick={() => overlays.open('preferences')}
    />
  );
}

/**
 * «Devenir partenaire», or «Mode Agence» (the external agency dashboard) once the client's partner request is
 * approved (API-AUTH-12). Signed out or on error: «Devenir partenaire».
 */
function PartnerRow({ signedIn }: { signedIn: boolean }) {
  const t = useT(messages);
  const ts = useT(ns.shell);
  const status = usePartnerStatus(signedIn);
  const s = signedIn ? status.data : undefined;
  if (s?.status === 'approved' && s.dashboardUrl)
    return (
      <ProfileRow icon="briefcase" title={ts('agencyMode')} hint={t('profile.agencyHint')} href={s.dashboardUrl} />
    );
  return (
    <ProfileRow
      icon="briefcasePlus"
      title={ts('becomePartner')}
      hint={s?.status === 'requested' ? t('profile.partnerRequested') : t('profile.partnerHint')}
      to={paths.partner}
    />
  );
}

function CommonRows({ withPreferences = true, signedIn = false }: { withPreferences?: boolean; signedIn?: boolean }) {
  const t = useT(messages);
  const ts = useT(ns.shell);
  return (
    <>
      {withPreferences && <PreferencesRow />}
      <PartnerRow signedIn={signedIn} />
      <ProfileRow icon="headset" title={ts('menu.support')} hint={t('profile.supportHint')} to={paths.contact} />
      {/* The legacy profile's call and WhatsApp buttons, plus the e-mail (Decision 27, `lib/support`). */}
      <SupportLinks className={styles.support} />
    </>
  );
}

function SignedIn({ user }: { user: User }) {
  const t = useT(messages);
  const tc = useT(ns.common);
  const ts = useT(ns.shell);
  const navigate = useNavigate();
  const toast = useToast();
  const stats = useProfileStats();
  const trips = useTrips();
  const favourites = useFavourites();
  const threads = useThreads();
  const logout = useLogout();
  const referral = usePlatformConfig().data?.referralCoupon;
  const [sheet, setSheet] = useState<'info' | 'security' | null>(null);

  const upcoming = trips.data?.filter((trip) => trip.status === 'pending' || trip.status === 'confirmed').length;
  const unread = threads.data?.filter((thread) => thread.unread).length ?? 0;
  const close = () => setSheet(null);

  return (
    <div className={styles.layout}>
      <ProfileCard user={user} stats={stats.data} />
      <ProfileList>
        <ProfileGroup>
          <ProfileRow
            icon="briefcase"
            title={ts('menu.bookings')}
            hint={upcoming === undefined ? LOADING_HINT : ts('menu.upcoming', { count: upcoming })}
            to={paths.trips}
          />
          <ProfileRow
            icon="heart"
            title={tc('favourites')}
            hint={favourites.data ? favouritesLabel(favourites.data, t) : LOADING_HINT}
            to={paths.favourites}
          />
          <ProfileRow
            icon="chat"
            title={tc('messages')}
            hint={threads.data ? t('profile.unread', { count: unread }) : LOADING_HINT}
            count={unread}
            to={paths.messages}
          />
          {referral?.enabled && (
            <ProfileRow
              icon="ticket"
              title={t('profile.coupons')}
              hint={t('profile.couponsHint', { amount: referral.amountMad })}
              to={paths.coupons}
            />
          )}
        </ProfileGroup>
        <ProfileGroup>
          <ProfileRow
            icon="user"
            title={t('profile.info')}
            hint={t('profile.infoHint')}
            onClick={() => setSheet('info')}
          />
          <ProfileRow
            icon="lock"
            title={t('profile.security')}
            hint={t('profile.securityHint')}
            onClick={() => setSheet('security')}
          />
          <PreferencesRow />
        </ProfileGroup>
        <ProfileGroup>
          <CommonRows withPreferences={false} signedIn />
          <ProfileRow
            icon="logout"
            title={ts('menu.signOut')}
            hint={t('profile.signedInAs', { email: user.email })}
            danger
            onClick={() =>
              logout.mutate(undefined, {
                onSuccess: () => {
                  toast.show(ts('menu.signedOut'));
                  navigate(paths.home);
                },
              })
            }
          />
        </ProfileGroup>
      </ProfileList>
      {sheet === 'info' && <EditProfileSheet user={user} onClose={close} />}
      {sheet === 'security' && <SecuritySheet user={user} onClose={close} />}
    </div>
  );
}
