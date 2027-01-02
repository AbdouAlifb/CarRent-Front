import clsx from 'clsx';
import { StoreBadges, type BadgePage } from '@/features/partner/components/StoreBadges';
import { ns, useT } from '@/i18n';
import styles from './AppDownloadCard.module.css';

/**
 * « Plus de 12 000 téléchargements »: the client app card with both store badges (home and car landing pages).
 * Plain `<a href>` to the stores, rendered at build time so crawlers see the text and both links. No rating: the
 * figure is the all-time store downloads the owner approved (Google Play + App Store to 31 Dec 2026).
 */
export function AppDownloadCard({ page, className }: { page: Extract<BadgePage, 'home' | 'landing'>; className?: string }) {
  const t = useT(ns.components);
  return (
    <section className={className} aria-labelledby={`app-card-${page}`}>
      <div className={styles.card}>
        <div className={styles.copy}>
          <span className="t-eyebrow">{t('appCard.eyebrow')}</span>
          <h2 id={`app-card-${page}`} className={clsx('t-display t-h2', styles.title)}>
            {t('appCard.title')}
          </h2>
          <p className={styles.text}>{t('appCard.text')}</p>
        </div>
        <StoreBadges page={page} source="card" audience="client" className={styles.badges} />
      </div>
    </section>
  );
}
