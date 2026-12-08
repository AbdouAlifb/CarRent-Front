import { Link } from 'react-router';
import { paths } from '@/app/paths';
import { Seo } from '@/components/seo/Seo';
import { EmptyState } from '@/design-system';
import { useT } from '@/i18n';
import { messages } from '../i18n';
import styles from './AgencyPayPage.module.css';

/**
 * Where Stripe Checkout returns after an agency paid its subscription (agency pack 9.2):
 * `/agence/abonnement/merci?session_id=…`. The subscription itself is confirmed by Stripe's webhook on the
 * backend; this page only thanks and sends the agency back to its app.
 */
export default function AgencyPayThanksPage() {
  const t = useT(messages);
  return (
    <div className={`l-wrap m-page ${styles.page}`}>
      <Seo title={t('thanks.seoTitle')} noindex />
      <EmptyState
        icon="check"
        look="card"
        title={<h1 className={styles.thanksTitle}>{t('thanks.title')}</h1>}
        actions={
          <Link to={paths.home} className={styles.homeLink}>
            {t('thanks.home')}
          </Link>
        }
      >
        {t('thanks.body')}
      </EmptyState>
    </div>
  );
}
