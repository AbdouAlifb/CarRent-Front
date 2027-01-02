import clsx from 'clsx';
import { APP_STORE_URL, PLAY_STORE_URL } from '@/app/shell/promos/promoRules';
import { useT } from '@/i18n';
import { track, trackCustom } from '@/services/analytics';
import { messages } from '../i18n';
import styles from './StoreBadges.module.css';

type Store = 'appStore' | 'googlePlay';
/** The page the badge is on, for the Pixel `source`: `join_us_hero`, `agency_software_footer`, `home_card`… */
export type BadgePage = 'join_us' | 'agency_software' | 'home' | 'landing';
/** Who the badges speak to: agencies (the partner pages, Pixel `Lead`) or clients (the app card, `AppStoreClick`). */
export type BadgeAudience = 'agency' | 'client';

/* Logos from the legacy site's store badges (`public/assets/img/icons/app-store.svg`, `google-play.svg`). */
const APPLE =
  'M26.8873 19.5093C26.6565 20.0473 26.3714 20.5602 26.0365 21.0402C25.589 21.6793 25.2215 22.121 24.9398 22.3668C24.5023 22.7685 24.0323 22.9752 23.5298 22.9868C23.1698 22.9868 22.7348 22.8843 22.2281 22.676C21.7198 22.4685 21.2531 22.3668 20.8256 22.3668C20.3781 22.3668 19.8981 22.4685 19.384 22.676C18.8706 22.8843 18.4556 22.9935 18.1381 23.0035C17.6573 23.0243 17.1765 22.8127 16.6973 22.3668C16.3915 22.1002 16.009 21.6418 15.5498 20.9935C15.0581 20.3027 14.654 19.4985 14.3373 18.5843C13.9981 17.5952 13.8281 16.6385 13.8281 15.7118C13.8281 14.651 14.0573 13.7352 14.5165 12.9685C14.8637 12.3664 15.3602 11.8639 15.9581 11.5093C16.5477 11.1557 17.2207 10.9653 17.9081 10.9577C18.2915 10.9577 18.794 11.076 19.4165 11.3093C20.039 11.5427 20.439 11.661 20.6131 11.661C20.7448 11.661 21.1873 11.5218 21.9406 11.246C22.6515 10.9902 23.2515 10.8843 23.7431 10.926C25.0765 11.0335 26.0773 11.5585 26.7431 12.5052C25.5515 13.2277 24.9623 14.2385 24.974 15.536C24.984 16.5468 25.3515 17.3877 26.0715 18.0552C26.3898 18.3598 26.7612 18.6035 27.1673 18.7743C27.079 19.0302 26.9856 19.2743 26.8873 19.5093ZM23.8315 7.48352C23.8315 8.27518 23.5415 9.01518 22.9656 9.69935C22.269 10.5127 21.4273 10.9835 20.5148 10.9093C20.5029 10.8098 20.497 10.7096 20.4973 10.6093C20.4973 9.84852 20.8273 9.03518 21.4165 8.36935C21.7098 8.03268 22.0831 7.75185 22.5356 7.52852C22.9873 7.30852 23.414 7.18685 23.8156 7.16602C23.8265 7.27268 23.8315 7.37852 23.8315 7.48352Z';
const PLAY =
  'M21.2952 15.1801L23.7593 12.7159L15.8002 8.24258C15.2727 7.95758 14.7785 7.91758 14.3452 8.22925L21.2952 15.1801ZM24.1793 18.0651L26.741 16.6242C27.241 16.3442 27.5152 15.9476 27.5152 15.5076C27.5152 15.0684 27.241 14.6709 26.7418 14.3909L24.4227 13.0884L21.8118 15.6984L24.1793 18.0651ZM13.9168 8.83508C13.8635 8.99925 13.8335 9.18258 13.8335 9.38341V21.6376C13.8335 21.9551 13.9035 22.2284 14.0302 22.4459L20.7777 15.6976L13.9168 8.83508ZM21.2952 16.2142L14.5852 22.9251C14.7135 22.9742 14.8518 23.0001 14.9977 23.0001C15.2577 23.0001 15.5285 22.9234 15.8043 22.7701L23.5168 18.4392L21.2952 16.2142Z';

const STORES: { id: Store; href: string; logo: string; viewBox: string }[] = [
  { id: 'appStore', href: APP_STORE_URL, logo: APPLE, viewBox: '13.6 6.9 13.8 16.4' },
  { id: 'googlePlay', href: PLAY_STORE_URL, logo: PLAY, viewBox: '13.6 7.6 14.2 15.6' },
];

/**
 * «Télécharger dans l'App Store» / «Disponible sur Google Play». On the agency pages a click is the page's
 * conversion: Meta Pixel `Lead` (the agency form that used to send it is gone, Decision 125). For clients (the app
 * card) it is the custom event `AppStoreClick`, so the agency campaign's `Lead` stays agencies only.
 */
export function StoreBadges({
  page = 'join_us',
  source,
  audience = 'agency',
  className,
}: {
  page?: BadgePage;
  source: 'hero' | 'guide' | 'footer' | 'card';
  audience?: BadgeAudience;
  className?: string;
}) {
  const t = useT(messages);
  return (
    <div className={clsx(styles.badges, className)}>
      {STORES.map((s) => (
        <a
          key={s.id}
          className={styles.badge}
          href={s.href}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={t(`store.${s.id}.label`)}
          onClick={() =>
            audience === 'client'
              ? trackCustom('AppStoreClick', { audience, source: `${page}_${source}`, content_name: s.id })
              : track('Lead', { lead_type: 'agency', source: `${page}_${source}`, content_name: s.id })
          }
        >
          <svg className={styles.logo} viewBox={s.viewBox} aria-hidden="true" focusable="false">
            <path d={s.logo} fill="currentColor" />
          </svg>
          <span className={styles.text}>
            <span className={styles.small}>{t(`store.${s.id}.small`)}</span>
            <span className={styles.name}>{t(`store.${s.id}.name`)}</span>
          </span>
        </a>
      ))}
    </div>
  );
}
