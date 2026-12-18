import { Link } from 'react-router';
import { paths } from '@/app/paths';
import { useT } from '@/i18n';
import { messages } from '../i18n';
import { StoreBadges, type BadgePage } from './StoreBadges';
import styles from './PartnerCta.module.css';

/** Closing band: download the app again, and a contact link for questions. */
export function PartnerCta({ page = 'join_us' }: { page?: BadgePage }) {
  const t = useT(messages);
  return (
    <section className="l-section">
      <div className={styles.cta}>
        <div className={styles.copy}>
          <h2 className={`t-display t-h2 ${styles.title}`}>
            {t.rich('cta.title', { accent: (c) => <span className="t-serif">{c}</span> })}
          </h2>
          <p className={styles.text}>{t('cta.text')}</p>
        </div>
        <StoreBadges page={page} source="footer" />
        <p className={styles.help}>
          {t.rich('cta.help', {
            link: (c) => (
              <Link to={paths.contact} className={styles.link}>
                {c}
              </Link>
            ),
          })}
        </p>
      </div>
    </section>
  );
}
