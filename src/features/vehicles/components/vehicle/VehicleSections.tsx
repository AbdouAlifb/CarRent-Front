import clsx from 'clsx';
import { VehicleCard } from '@/components/cards/VehicleCard';
import { useFormat } from '@/app/state/preferences';
import { Card, Icon, Pill, Rail, Skeleton, Stars } from '@/design-system';
import { useT } from '@/i18n';
import type { Vehicle, VehicleSearch } from '@/services/domain';
import { useRefundPolicy, useSimilarVehicles } from '@/services/queries';
import { messages } from '../../i18n';
import { SectionError } from '../SectionError';
import { AreaMap } from './AreaMap';
import styles from './VehicleSections.module.css';

/** «Ce que comprend cette location» (`.inc`). */
export function IncludedSection({ vehicle }: { vehicle: Vehicle }) {
  const t = useT(messages);
  return (
    <section className={styles.vsec} aria-labelledby="veh-inc">
      <h2 id="veh-inc" className="t-display">
        {t('included.title')}
      </h2>
      <div className={styles.inc}>
        {vehicle.included.map((it) => (
          <div key={it.title}>
            <span className={styles.ic}>
              <Icon name={it.icon} size={19} strokeWidth={1.9} />
            </span>
            <span>
              <b>{it.title}</b>
              <span>{it.text}</span>
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}

/** «Votre agence»: assigned at confirmation, with the illustrated zone map. */
export function AgencySection({ city }: { city: string }) {
  const t = useT(messages);
  return (
    <section className={styles.vsec} aria-labelledby="veh-agency">
      <h2 id="veh-agency" className="t-display">
        {t('agency.title')}
      </h2>
      <div className={styles.agency}>
        <Card className={styles.agencyCard}>
          <div className={styles.agencyHead}>
            <span className={styles.agencyIc}>
              <Icon name="shieldCheck" size={22} strokeWidth={1.9} />
            </span>
            <div>
              <b>{t('agency.assigned')}</b>
              <span className="t-small t-muted">{t.rich('agency.oneOf', { city })}</span>
            </div>
          </div>
          <p className={clsx('t-small', styles.ink2)}>{t('agency.text')}</p>
          <div className={styles.pills}>
            <Pill tone="mint">{t('agency.checked')}</Pill>
            <Pill tone="mint">{t('agency.voucher')}</Pill>
            <Pill tone="mint">{t('agency.chat')}</Pill>
          </div>
        </Card>
        <div className={styles.mapbox}>
          <AreaMap className={styles.map} />
          <div className={styles.mapNote}>
            <b>{t.rich('agency.zone', { city })}</b>
            <span className="t-small t-muted">{t('agency.zoneText')}</span>
          </div>
        </div>
      </div>
    </section>
  );
}

/** «Politiques»: refund tiers from the policy service, then the agency rules. */
export function PoliciesSection({ vehicle, search }: { vehicle: Vehicle; search: VehicleSearch }) {
  const refund = useRefundPolicy(search.start, search.pickupTime);
  const t = useT(messages);
  const f = useFormat();
  return (
    <section className={styles.vsec} aria-labelledby="veh-pol">
      <h2 id="veh-pol" className="t-display">
        {t('policies.title')}
      </h2>
      <div className={styles.pol}>
        <div>
          <h3 className={styles.polTitle}>{t('policies.cancel')}</h3>
          <p className={clsx('t-small t-muted', styles.polSub)}>
            {t.rich('policies.for', { day: f.dayShort(search.start), time: search.pickupTime })}
          </p>
          {refund.isError ? (
            <div className={styles.refundErr}>
              <SectionError title={t('policies.error')} onRetry={() => void refund.refetch()} />
            </div>
          ) : (
            <div className={styles.refund}>
              {refund.data
                ? refund.data.map((tier) => (
                    <div key={tier.when}>
                      <Pill tone={tier.tone}>{tier.when}</Pill>
                      <span className="t-small">{tier.outcome}</span>
                    </div>
                  ))
                : [0, 1, 2].map((i) => (
                    <div key={i}>
                      <Skeleton width={180} height={24} radius={999} />
                      <Skeleton width={160} height={14} />
                    </div>
                  ))}
            </div>
          )}
        </div>
        <div>
          <h3 className={styles.polTitle}>{t('policies.rules')}</h3>
          <ul className={clsx('t-small', styles.rules)}>
            {vehicle.rules.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

const CRITERIA = [
  'criteria.service',
  'criteria.condition',
  'criteria.value',
  'criteria.performance',
  'criteria.cleanliness',
] as const;

/** «Avis»: the rating when the data has one, else the empty state with the five criteria. */
export function ReviewsSection({ vehicle, city }: { vehicle: Vehicle; city: string }) {
  const rating = vehicle.rating;
  const t = useT(messages);
  const f = useFormat();
  return (
    <section className={styles.vsec} aria-labelledby="veh-reviews">
      <div className={styles.revHead}>
        <h2 id="veh-reviews" className="t-display">
          {t('reviews.title')}
        </h2>
        <span className="t-small t-muted">{t('reviews.hint')}</span>
      </div>
      {rating ? (
        <div className={styles.rated}>
          <b className="t-display">{f.number(rating.average, 1)}</b>
          <Stars value={rating.average} label={t('reviews.average')} />
          <span className="t-small t-muted">{t.rich('reviews.count', { count: rating.count })}</span>
        </div>
      ) : (
        <div className={styles.empty}>
          <span className={styles.ei}>
            <Icon name="star" size={26} strokeWidth={1.9} />
          </span>
          <b className={clsx('t-display', styles.emptyTitle)}>{t('reviews.empty.title')}</b>
          <p className={clsx('t-small t-muted', styles.emptyText)}>{t.rich('reviews.empty.text', { city })}</p>
          <div className={styles.crit}>
            {CRITERIA.map((c) => (
              <div key={c}>
                {t(c)}
                <b aria-label={t('reviews.notRated')}>—</b>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

/** «Aussi disponibles à …» rail. Hidden when there is nothing to show. */
export function SimilarSection({ vehicleId, city }: { vehicleId: string; city: string }) {
  const similar = useSimilarVehicles(vehicleId);
  const t = useT(messages);
  if (similar.isSuccess && similar.data.length === 0) return null;
  return (
    <section className={styles.vsec} aria-labelledby="veh-similar">
      <h2 id="veh-similar" className="t-display">
        {t.rich('similar.title', { city })}
      </h2>
      {similar.isError ? (
        <SectionError title={t('similar.error')} onRetry={() => void similar.refetch()} />
      ) : (
        <Rail>
          {similar.data
            ? similar.data.map((v) => <VehicleCard key={v.id} vehicle={v} inRail />)
            : [0, 1, 2].map((i) => <Skeleton key={i} className={styles.cardSk} height={354} radius={26} />)}
        </Rail>
      )}
    </section>
  );
}
