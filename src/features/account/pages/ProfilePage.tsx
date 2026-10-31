import { useState } from 'react';
import { useNavigate } from 'react-router';
import { paths } from '@/app/paths';
import { useOverlays } from '@/app/state/overlays';
import { usePreferences } from '@/app/state/preferences';
import { Skeleton, useToast } from '@/design-system';
import type { User } from '@/services/domain';
import { useFavourites, useLogout, useProfileStats, useSession, useThreads, useTrips } from '@/services/queries';
import { favouritesLabel } from '../components/favourites/favouritesLabel';
import { EditProfileSheet } from '../components/profile/EditProfileSheet';
import { GuestProfileCard, ProfileCard, ProfileCardSkeleton } from '../components/profile/ProfileCard';
import { ProfileGroup, ProfileList, ProfileRow } from '../components/profile/ProfileList';
import { SecuritySheet } from '../components/profile/SecuritySheet';
import { PageHeader } from '../components/shared/PageHeader';
import styles from './ProfilePage.module.css';

const LANG_NAMES = { fr: 'Français', en: 'English', ar: 'العربية' } as const;
/** Keeps the hint line's height while its data loads. */
const LOADING_HINT = ' ';

/** «Votre profil» (screen 12): identity card and the account shortcuts. */
export default function ProfilePage() {
  const session = useSession();
  return (
    <div className="l-wrap m-page">
      <PageHeader lead="Votre" accent="profil" />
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
  const overlays = useOverlays();
  const { language, currency } = usePreferences();
  return (
    <ProfileRow
      icon="globe"
      title="Langue et devise"
      hint={`${LANG_NAMES[language]} · ${currency}`}
      onClick={() => overlays.open('preferences')}
    />
  );
}

function CommonRows({ withPreferences = true }: { withPreferences?: boolean }) {
  return (
    <>
      {withPreferences && <PreferencesRow />}
      <ProfileRow
        icon="briefcasePlus"
        title="Devenir partenaire"
        hint="Vous êtes une agence ? Rejoignez Cardnd"
        to={paths.partner}
      />
      <ProfileRow icon="headset" title="Assistance" hint="24/7 · chat et WhatsApp" to={paths.contact} />
    </>
  );
}

function SignedIn({ user }: { user: User }) {
  const navigate = useNavigate();
  const toast = useToast();
  const stats = useProfileStats();
  const trips = useTrips();
  const favourites = useFavourites();
  const threads = useThreads();
  const logout = useLogout();
  const [sheet, setSheet] = useState<'info' | 'security' | null>(null);

  const upcoming = trips.data?.filter((t) => t.status === 'pending' || t.status === 'confirmed').length;
  const unread = threads.data?.filter((t) => t.unread).length ?? 0;
  const close = () => setSheet(null);

  return (
    <div className={styles.layout}>
      <ProfileCard user={user} stats={stats.data} />
      <ProfileList>
        <ProfileGroup>
          <ProfileRow
            icon="briefcase"
            title="Mes réservations"
            hint={upcoming === undefined ? LOADING_HINT : `${upcoming} à venir`}
            to={paths.trips}
          />
          <ProfileRow
            icon="heart"
            title="Favoris"
            hint={favourites.data ? favouritesLabel(favourites.data) : LOADING_HINT}
            to={paths.favourites}
          />
          <ProfileRow
            icon="chat"
            title="Messages"
            hint={
              threads.data
                ? unread
                  ? `${unread} ${unread > 1 ? 'messages non lus' : 'message non lu'}`
                  : 'Aucun message non lu'
                : LOADING_HINT
            }
            count={unread}
            to={paths.messages}
          />
        </ProfileGroup>
        <ProfileGroup>
          <ProfileRow
            icon="user"
            title="Informations personnelles"
            hint="Nom, téléphone, e-mail"
            onClick={() => setSheet('info')}
          />
          <ProfileRow
            icon="lock"
            title="Sécurité"
            hint="Mot de passe et connexion"
            onClick={() => setSheet('security')}
          />
          <PreferencesRow />
          <ProfileRow
            icon="bell"
            title="Notifications"
            hint="E-mail et SMS"
            onClick={() => toast.show('Les réglages de notification arrivent bientôt.')}
          />
        </ProfileGroup>
        <ProfileGroup>
          <CommonRows withPreferences={false} />
          <ProfileRow
            icon="logout"
            title="Se déconnecter"
            hint={`Connecté avec ${user.email}`}
            danger
            onClick={() =>
              logout.mutate(undefined, {
                onSuccess: () => {
                  toast.show('Vous êtes déconnecté.');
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
