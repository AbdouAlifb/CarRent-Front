import clsx from 'clsx';
import { useNavigate } from 'react-router';
import { resultsUrl } from '@/app/paths';
import { useOverlays } from '@/app/state/overlays';
import { useFormat } from '@/app/state/preferences';
import { useVehicleSearch } from '@/app/state/vehicleSearch';
import heroImage from '@/assets/images/hero-route.jpg';
import { Button, Icon } from '@/design-system';
import { useT } from '@/i18n';
import type { VehicleSummary } from '@/services/domain';
import { messages } from '../../i18n';
import { cityShort } from '../labels';
import { VehicleShowcase } from './VehicleShowcase';
import styles from './HomeHero.module.css';

/**
 * Full-bleed hero (`.hero`): Ken Burns photo, headline, showcase card, then the search bar (`.sbar`)
 * overlapping its bottom edge and the trust row. Search fields open the vehicle search sheet.
 */
export function HomeHero({ featured }: { featured: VehicleSummary[] | undefined }) {
  const navigate = useNavigate();
  const { open } = useOverlays();
  const { search, days } = useVehicleSearch();
  const t = useT(messages);
  const f = useFormat();
  const city = cityShort(search.city);
  const openSearch = () => open('vehicleSearch');
  const goResults = () => navigate(resultsUrl(search));
  const depart = `${f.dayShort(search.start)} · ${search.pickupTime}`;
  const back = `${f.dayShort(search.end)} · ${search.returnTime}`;
  const dates = `${f.range(search.start, search.end)} · ${f.days(days)}`;

  return (
    <section className={styles.hero}>
      <div className={styles.inner}>
        <div className={styles.bg}>
          <img className={styles.kb} src={heroImage} alt={t('hero.imageAlt')} fetchPriority="high" />
          <div className={styles.sh1} />
          <div className={styles.sh2} />
        </div>
        <div className={styles.grid}>
          <div className={styles.copy}>
            {/* The page's H1 targets the head term (Decision 114); the brand line keeps its look as a paragraph. */}
            <h1 className={clsx(styles.tag, 'm-rise')}>
              <span className={clsx(styles.tagDot, 'm-live')} />
              {t('hero.tag')}
            </h1>
            <p className="t-display t-h1 m-rise m-d1">
              {t('hero.titleLead')}
              <br />
              <span className="t-serif">{t('hero.titleAccent')}</span>
            </p>
            <p className={clsx(styles.lede, 'm-rise m-d2')}>{t('hero.lede')}</p>
            <div className={clsx(styles.ticks, 'm-rise m-d3')}>
              <span>
                <Icon name="truck" size={18} strokeWidth={1.8} />
                {t('hero.tick.delivery')}
              </span>
              <span>
                <Icon name="shieldCheck" size={18} strokeWidth={1.8} />
                {t('hero.tick.refund')}
              </span>
              <span>
                <Icon name="headset" size={18} strokeWidth={1.8} />
                {t('hero.tick.support')}
              </span>
            </div>
          </div>
          <div className={clsx(styles.showcase, 'm-rise m-d4')}>
            <VehicleShowcase city={city} vehicles={featured} onOpen={goResults} />
          </div>
        </div>
      </div>

      <div className={clsx(styles.sbar, 'm-rise m-d3')}>
        <div className={styles.sbarIn}>
          <button
            type="button"
            className={styles.sf}
            onClick={openSearch}
            aria-label={t('search.placeAria', { city: search.city })}
          >
            <small>{t('search.place')}</small>
            <b>{search.city}</b>
          </button>
          <span className={styles.div} />
          <button
            type="button"
            className={clsx(styles.sf, styles.desk)}
            onClick={openSearch}
            aria-label={t('search.pickupAria', { when: depart })}
          >
            <small>{t('search.pickup')}</small>
            <b>{depart}</b>
          </button>
          <span className={clsx(styles.div, styles.desk)} />
          <button
            type="button"
            className={clsx(styles.sf, styles.desk)}
            onClick={openSearch}
            aria-label={t('search.returnAria', { when: back })}
          >
            <small>{t('search.return')}</small>
            <b>{back}</b>
          </button>
          <button
            type="button"
            className={clsx(styles.sf, styles.mob)}
            onClick={openSearch}
            aria-label={t('search.datesAria', { dates })}
          >
            <small>{t('search.dates')}</small>
            <b>{dates}</b>
          </button>
          <Button className={styles.go} onClick={goResults}>
            <Icon name="search" size={20} strokeWidth={2.4} />
            {t('search.submit')}
          </Button>
        </div>
      </div>

      <div className={styles.trust}>
        <span>
          <Icon name="shieldCheck" size={17} strokeWidth={1.9} />
          {t('trust.agencies')}
        </span>
        <span>
          <Icon name="lock" size={17} strokeWidth={1.9} />
          {t('trust.charge')}
        </span>
        <span>
          <Icon name="creditCard" size={17} strokeWidth={1.9} />
          {t('trust.price')}
        </span>
      </div>
    </section>
  );
}
