import clsx from 'clsx';
import { VehicleCard } from '@/components/cards/VehicleCard';
import { Card, Icon, Pill, Rail, Skeleton, Stars } from '@/design-system';
import { formatDayShort } from '@/lib/format';
import type { Vehicle, VehicleSearch } from '@/services/domain';
import { useRefundPolicy, useSimilarVehicles } from '@/services/queries';
import { SectionError } from '../SectionError';
import { AreaMap } from './AreaMap';
import styles from './VehicleSections.module.css';

/** «Ce que comprend cette location» (`.inc`). */
export function IncludedSection({ vehicle }: { vehicle: Vehicle }) {
  return (
    <section className={styles.vsec} aria-labelledby="veh-inc">
      <h2 id="veh-inc" className="t-display">
        Ce que comprend cette location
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
  return (
    <section className={styles.vsec} aria-labelledby="veh-agency">
      <h2 id="veh-agency" className="t-display">
        Votre agence
      </h2>
      <div className={styles.agency}>
        <Card className={styles.agencyCard}>
          <div className={styles.agencyHead}>
            <span className={styles.agencyIc}>
              <Icon name="shieldCheck" size={22} strokeWidth={1.9} />
            </span>
            <div>
              <b>Attribuée à la confirmation</b>
              <span className="t-small t-muted">Une agence vérifiée de {city}</span>
            </div>
          </div>
          <p className={clsx('t-small', styles.ink2)}>
            Vous réservez le modèle. Cardnd transmet votre demande aux agences partenaires disponibles ; la première qui
            confirme vous envoie son bon de réservation. Si aucune ne confirme, la pré-autorisation est libérée.
          </p>
          <div className={styles.pills}>
            <Pill tone="mint">Agences contrôlées</Pill>
            <Pill tone="mint">Bon QR + code PIN</Pill>
            <Pill tone="mint">Échanges via Cardnd</Pill>
          </div>
        </Card>
        <div className={styles.mapbox}>
          <AreaMap className={styles.map} />
          <div className={styles.mapNote}>
            <b>{city} · zone indicative</b>
            <span className="t-small t-muted">
              Adresse exacte communiquée après la réservation. Livraison possible à votre adresse.
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}

/** «Politiques»: refund tiers from the policy service, then the agency rules. */
export function PoliciesSection({ vehicle, search }: { vehicle: Vehicle; search: VehicleSearch }) {
  const refund = useRefundPolicy(search.start, search.pickupTime);
  return (
    <section className={styles.vsec} aria-labelledby="veh-pol">
      <h2 id="veh-pol" className="t-display">
        Politiques
      </h2>
      <div className={styles.pol}>
        <div>
          <h3 className={styles.polTitle}>Annulation</h3>
          <p className={clsx('t-small t-muted', styles.polSub)}>
            pour un départ le {formatDayShort(search.start)} à {search.pickupTime}
          </p>
          {refund.isError ? (
            <div className={styles.refundErr}>
              <SectionError title="Conditions indisponibles" onRetry={() => void refund.refetch()} />
            </div>
          ) : (
            <div className={styles.refund}>
              {refund.data
                ? refund.data.map((t) => (
                    <div key={t.when}>
                      <Pill tone={t.tone}>{t.when}</Pill>
                      <span className="t-small">{t.outcome}</span>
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
          <h3 className={styles.polTitle}>Règles de l'agence</h3>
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

const CRITERIA = ['Service', 'État du véhicule', 'Rapport qualité-prix', 'Performance', 'Propreté'];

/** «Avis»: the rating when the data has one, else the empty state with the five criteria. */
export function ReviewsSection({ vehicle, city }: { vehicle: Vehicle; city: string }) {
  const rating = vehicle.rating;
  return (
    <section className={styles.vsec} aria-labelledby="veh-reviews">
      <div className={styles.revHead}>
        <h2 id="veh-reviews" className="t-display">
          Avis
        </h2>
        <span className="t-small t-muted">Notés après chaque location terminée</span>
      </div>
      {rating ? (
        <div className={styles.rated}>
          <b className="t-display">{rating.average.toLocaleString('fr-FR', { maximumFractionDigits: 1 })}</b>
          <Stars value={rating.average} label="Note moyenne" />
          <span className="t-small t-muted">{rating.count} avis</span>
        </div>
      ) : (
        <div className={styles.empty}>
          <span className={styles.ei}>
            <Icon name="star" size={26} strokeWidth={1.9} />
          </span>
          <b className={clsx('t-display', styles.emptyTitle)}>Pas encore d'avis</b>
          <p className={clsx('t-small t-muted', styles.emptyText)}>
            Aucun avis pour ce modèle à {city} pour l’instant. Après votre location, vous noterez cinq critères.
          </p>
          <div className={styles.crit}>
            {CRITERIA.map((c) => (
              <div key={c}>
                {c}
                <b aria-label="pas encore noté">—</b>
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
  if (similar.isSuccess && similar.data.length === 0) return null;
  return (
    <section className={styles.vsec} aria-labelledby="veh-similar">
      <h2 id="veh-similar" className="t-display">
        Aussi disponibles à {city}
      </h2>
      {similar.isError ? (
        <SectionError title="Suggestions indisponibles" onRetry={() => void similar.refetch()} />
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
