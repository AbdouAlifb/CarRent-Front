import { isSameMonth, parseISO } from 'date-fns';
import { useFormat, type Format } from '@/app/state/preferences';
import { useVehicleSearch } from '@/app/state/vehicleSearch';
import { Button, Icon, Pill, Skeleton, useToast } from '@/design-system';
import { useT } from '@/i18n';
import { useFeaturedVehicles, useVehicleCities } from '@/services/queries';
import { SAMPLE_AGENCY_SHARE } from '../content';
import { messages } from '../i18n';
import styles from './PartnerHero.module.css';

interface PartnerHeroProps {
  onStart: () => void;
  onHow: () => void;
}

/** Dark hero (`.pt-hero`) with the sample request an agency receives. */
export function PartnerHero({ onStart, onHow }: PartnerHeroProps) {
  const t = useT(messages);
  const { data: cities } = useVehicleCities('car');
  const cityCount = cities ? new Set(cities.map((c) => c.name.split(' – ')[0])).size : undefined;

  return (
    <section className={styles.hero}>
      <div className={styles.copy}>
        <span className={`t-eyebrow m-rise ${styles.eyebrow}`}>{t('hero.eyebrow')}</span>
        <h1 className={`m-rise m-d1 ${styles.title}`}>
          {t.rich('hero.title', {
            accent: (chunks) => <span className={`t-serif ${styles.accent}`}>{chunks}</span>,
          })}
        </h1>
        <p className={`m-rise m-d2 ${styles.lead}`}>{t('hero.lead')}</p>
        <div className={`m-rise m-d3 ${styles.ctas}`}>
          <Button variant="lime" onClick={onStart}>
            {t('hero.start')}
            <Icon name="arrowRight" size={18} strokeWidth={2.2} />
          </Button>
          <Button className={styles.how} onClick={onHow}>
            {t('hero.how')}
          </Button>
        </div>
        <ul className={`m-rise m-d4 ${styles.ticks}`}>
          <li>
            <Icon name="check" size={16} strokeWidth={2.6} />
            {t('hero.vehicles')}
          </li>
          {cityCount !== undefined && (
            <li>
              <Icon name="check" size={16} strokeWidth={2.6} />
              {t.rich('hero.cities', { count: cityCount })}
            </li>
          )}
          <li>
            <Icon name="check" size={16} strokeWidth={2.6} />
            {t('hero.answer')}
          </li>
        </ul>
      </div>
      <span className={styles.backCard} aria-hidden="true" />
      <SampleRequest />
    </section>
  );
}

/** «ven. 13 → mar. 17 nov.» (the month once when both days share it); en «Fri 13 → Tue 17 Nov». */
function dayRange(f: Format, start: string, end: string) {
  const sameMonth = isSameMonth(parseISO(start), parseISO(end));
  return `${sameMonth ? f.weekdayDay(start) : f.dayShort(start)} → ${f.dayShort(end)}`;
}

/** Illustration of a request as an agency sees it, built on the current search and a featured vehicle. */
function SampleRequest() {
  const t = useT(messages);
  const f = useFormat();
  const money = f.money;
  const toast = useToast();
  const { search, days } = useVehicleSearch();
  const { data: featured } = useFeaturedVehicles(search.city);
  const vehicle = featured?.[0];

  return (
    <div className={styles.request} role="group" aria-label={t('sample.label')}>
      <div className={styles.requestTop}>
        <Pill tone="lime">
          <span className={`m-live ${styles.liveDot}`} />
          {t('sample.new')}
        </Pill>
        <span className="t-small t-muted">{t('sample.ago')}</span>
      </div>
      <div className={styles.stage}>{vehicle && <img src={vehicle.image} alt="" />}</div>
      <div>
        {vehicle ? (
          <b className={styles.vehicle}>{t.rich('sample.similar', { name: vehicle.name })}</b>
        ) : (
          <Skeleton width="70%" height={23} radius={8} />
        )}
        <span className={`t-small t-muted ${styles.when}`}>
          {search.city} · {dayRange(f, search.start, search.end)} · {f.days(days)}
        </span>
      </div>
      <div className={styles.amounts}>
        <div>
          <span>{t('sample.forAgency')}</span>
          <b>{money(SAMPLE_AGENCY_SHARE)}</b>
        </div>
        <div>
          <span>{t('sample.card')}</span>
          <b>{t('sample.held')}</b>
        </div>
      </div>
      <div className={styles.requestActions}>
        <Button variant="ghost" size="sm" onClick={() => toast.show(t('sample.passed'))}>
          {t('sample.pass')}
        </Button>
        <Button size="sm" onClick={() => toast.show(t('sample.accepted'))}>
          {t('sample.accept')}
        </Button>
      </div>
      <p className={`t-small t-muted ${styles.footnote}`}>{t('sample.first')}</p>
    </div>
  );
}
