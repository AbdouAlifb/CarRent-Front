import { Link } from 'react-router';
import { Button, ButtonLink, EmptyState, Icon } from '@/design-system';
import { paths } from '@/app/paths';
import { useOverlays } from '@/app/state/overlays';
import { PageHeader } from '@/components/layout/PageHeader';
import { Seo } from '@/components/seo/Seo';
import { ns, useT } from '@/i18n';
import { messages } from '../i18n';
import styles from './NotFoundPage.module.css';

export default function NotFoundPage() {
  const t = useT(messages);
  const ts = useT(ns.shell);
  const tc = useT(ns.common);
  const { open } = useOverlays();

  return (
    <div className="l-wrap m-page">
      <Seo title={ts('title.notFound')} description={t('notFound.seoDescription')} noindex />
      <PageHeader
        centered
        eyebrow={t('notFound.eyebrow')}
        title={t.rich('notFound.title', { serif: (chunks) => <span className="t-serif">{chunks}</span> })}
        lead={t('notFound.lead')}
      />
      <EmptyState
        look="card"
        icon="compass"
        title={t('notFound.empty')}
        className={styles.empty}
        actions={
          <>
            <ButtonLink to={paths.home}>{tc('backHome')}</ButtonLink>
            <Button variant="ghost" onClick={() => open('vehicleSearch')}>
              <Icon name="search" size={18} strokeWidth={2.2} />
              {ts('nav.searchVehicle')}
            </Button>
          </>
        }
      >
        {t.rich('notFound.text', {
          faq: (chunks) => <Link to={paths.faq}>{chunks}</Link>,
          support: (chunks) => <Link to={paths.contact}>{chunks}</Link>,
        })}
      </EmptyState>
    </div>
  );
}
