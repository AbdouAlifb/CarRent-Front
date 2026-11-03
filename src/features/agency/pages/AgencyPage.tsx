import clsx from 'clsx';
import { useParams } from 'react-router';
import { paths } from '@/app/paths';
import { useFormat } from '@/app/state/preferences';
import { useShell } from '@/app/shell/ShellContext';
import { VehicleCard } from '@/components/cards/VehicleCard';
import { ButtonLink, EmptyState, Icon, Pill, Skeleton } from '@/design-system';
import { Seo } from '@/components/seo/Seo';
import { ns, useT } from '@/i18n';
import { agencyJsonLd } from '@/features/content/seo';
import { useAgency } from '@/services/queries';
import { messages } from '../i18n';
import styles from './AgencyPage.module.css';

/** Public page of a partner agency (`/pages/agency/:agencyName`): who they are and their vehicles. */
export default function AgencyPage() {
  const t = useT(messages);
  const tc = useT(ns.common);
  const ts = useT(ns.shell);
  const f = useFormat();
  const { agencyName = '' } = useParams();
  const { data: agency, isPending, isError } = useAgency(agencyName);
  useShell({ title: agency?.name ?? ts('title.agency') });

  if (isPending) {
    return (
      <div className="l-wrap m-page" aria-busy="true" aria-label={t('loading')}>
        <div className={styles.hero}>
          <Skeleton width={72} height={72} radius={24} />
          <div className={styles.heroText}>
            <Skeleton width={220} height={14} />
            <Skeleton width="min(420px, 70vw)" height={44} radius={12} />
          </div>
        </div>
        <Skeleton height={360} radius={28} />
      </div>
    );
  }
  if (isError) {
    return (
      <div className="l-wrap m-page">
        <Seo title={t('notFound.seoTitle')} path={paths.agency(agencyName)} noindex />
        <EmptyState
          icon="alert"
          look="card"
          title={t('notFound.title')}
          actions={<ButtonLink to={paths.home}>{tc('backHome')}</ButtonLink>}
        >
          {t('notFound.text')}
        </EmptyState>
      </div>
    );
  }
  const initials = agency.name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join('');

  const path = paths.agency(agencyName);
  return (
    <div className="l-wrap m-page">
      <Seo
        title={t('seoTitle', { name: agency.name, city: agency.city })}
        description={t('seoDescription', { name: agency.name, city: agency.city })}
        path={path}
        jsonLd={agencyJsonLd(agency, path)}
      />
      <header className={styles.hero}>
        <span className={styles.logo} aria-hidden="true">
          {initials}
        </span>
        <div className={styles.heroText}>
          <div className="l-row">
            {agency.verified && (
              <Pill tone="mint">
                <Icon name="shieldCheck" size={14} strokeWidth={2} />
                {t('verified')}
              </Pill>
            )}
            <span className="t-small t-muted">{t.rich('since', { date: f.monthYear(agency.memberSince) })}</span>
          </div>
          <h1 className={clsx('t-display', styles.title)}>{agency.name}</h1>
          <p className="t-lead">{agency.description}</p>
        </div>
      </header>

      <div className={styles.facts}>
        <div>
          <Icon name="pin" size={18} />
          <span>
            <b>{agency.city}</b>
            <span className="t-small t-muted">{agency.address}</span>
          </span>
        </div>
        {agency.responseTime && (
          <div>
            <Icon name="clock" size={18} />
            <span>
              <b>{t('responsiveness')}</b>
              <span className="t-small t-muted">{agency.responseTime}</span>
            </span>
          </div>
        )}
        {agency.rating && (
          <div>
            <Icon name="star" size={18} />
            <span>
              <b>{t.rich('rating', { value: f.fixed(agency.rating.average, 1) })}</b>
              <span className="t-small t-muted">{t.rich('reviews', { count: agency.rating.count })}</span>
            </span>
          </div>
        )}
      </div>

      <section className="l-section" aria-labelledby="agency-fleet">
        <div className="l-section-head">
          <h2 id="agency-fleet" className="t-display t-h2">
            {t.rich('fleet', { serif: (chunks) => <span className="t-serif">{chunks}</span> })}
          </h2>
          <span className="t-muted">{t.rich('vehicles', { count: agency.vehicles.length })}</span>
        </div>
        {agency.vehicles.length ? (
          <div className={styles.grid}>
            {agency.vehicles.map((v) => (
              <VehicleCard key={v.id} vehicle={v} />
            ))}
          </div>
        ) : (
          <EmptyState icon="car" title={t('empty')} />
        )}
      </section>
    </div>
  );
}
