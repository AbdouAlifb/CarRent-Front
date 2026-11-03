import clsx from 'clsx';
import heroImage from '@/assets/images/hero-experiences.jpg';
import { useExperienceSearch } from '@/app/state/experienceSearch';
import { useOverlays } from '@/app/state/overlays';
import { useFormat } from '@/app/state/preferences';
import { Icon } from '@/design-system';
import { useT } from '@/i18n';
import type { ExperienceSummary } from '@/services/domain';
import { messages } from '../i18n';
import { useSearchLabels } from '../search/labels';
import { ExperienceShowcase } from './ExperienceShowcase';
import styles from './ExperiencesHero.module.css';

/**
 * Warm full-bleed hero (`.hero`) with the showcase card (as on the vehicles home), the search bar (`.sbar`) and
 * the trust line (`.trust`). The card opens the grid below.
 */
export function ExperiencesHero({ experiences }: { experiences: ExperienceSummary[] | undefined }) {
  const t = useT(messages);
  const f = useFormat();
  const labels = useSearchLabels();
  const { filters } = useExperienceSearch();
  const { open } = useOverlays();
  const openSearch = () => open('experienceSearch');

  return (
    <section className={styles.hero}>
      <div className={styles.inner}>
        <div className={styles.bg}>
          <img src={heroImage} alt={t('hero.imageAlt')} fetchPriority="high" />
          <div className={styles.side} />
          <div className={styles.foot} />
        </div>
        <div className={styles.grid}>
          <div className={styles.copy}>
            <div className={clsx(styles.tag, 'm-rise')}>
              <span className={clsx(styles.dot, 'm-live-s')} />
              {t('hero.tag')}
            </div>
            <h1 className="t-display t-h1 m-rise m-d1">
              {t('hero.lead')}
              <br />
              <span className="t-serif">{t('hero.accent')}</span>
            </h1>
            <p className={clsx(styles.lead, 'm-rise m-d2')}>{t('hero.text')}</p>
            <div className={clsx(styles.ticks, 'm-rise m-d3')}>
              <span>
                <Icon name="lock" size={18} strokeWidth={1.8} />
                {t('hero.securePayment')}
              </span>
              <span>
                <Icon name="qr" size={18} strokeWidth={1.8} />
                {t('hero.voucher')}
              </span>
              <span>
                <Icon name="pin" size={18} strokeWidth={1.8} />
                {t.rich('hero.pickup', { city: filters.city })}
              </span>
            </div>
          </div>
          {(experiences === undefined || experiences.length > 0) && (
            <div className={clsx(styles.showcase, 'm-rise m-d4')}>
              <ExperienceShowcase
                city={filters.city}
                experiences={experiences}
                onOpen={() => document.getElementById('exp-grid')?.scrollIntoView({ behavior: 'smooth' })}
              />
            </div>
          )}
        </div>
      </div>

      <div className={clsx(styles.sbar, 'm-rise m-d3')}>
        <div className={styles.sbarIn}>
          <button type="button" className={styles.sf} onClick={openSearch}>
            <small>{t('search.where')}</small>
            <b>{filters.city}</b>
          </button>
          <span className={styles.div} />
          <button type="button" className={styles.sf} onClick={openSearch}>
            <small>{t('search.when')}</small>
            <b>{filters.date ? f.dayShort(filters.date) : t('search.addDate')}</b>
          </button>
          <span className={clsx(styles.div, styles.desk)} />
          <button type="button" className={clsx(styles.sf, styles.desk)} onClick={openSearch}>
            <small>{t('search.category')}</small>
            <b>{labels.category(filters.category)}</b>
          </button>
          <button type="button" className={styles.go} onClick={openSearch}>
            <Icon name="search" size={20} strokeWidth={2.4} />
            {t('search.submit')}
          </button>
        </div>
      </div>

      <div className={styles.trust}>
        <span>
          <Icon name="shieldCheck" size={17} strokeWidth={1.9} />
          {t('hero.trust.providers')}
        </span>
        <span>
          <Icon name="calendar" size={17} strokeWidth={1.9} />
          {t('hero.trust.realtime')}
        </span>
        <span>
          <Icon name="car" size={17} strokeWidth={1.9} />
          {t('hero.trust.cars')}
        </span>
      </div>
    </section>
  );
}
