import { format, isSameMonth, parseISO } from 'date-fns';
import { fr } from 'date-fns/locale';
import { useMoney } from '@/app/state/preferences';
import { useVehicleSearch } from '@/app/state/vehicleSearch';
import { Button, Icon, Pill, Skeleton, useToast } from '@/design-system';
import { formatDayShort, formatDays } from '@/lib/format';
import { useFeaturedVehicles, useVehicleCities } from '@/services/queries';
import { SAMPLE_AGENCY_SHARE } from '../content';
import styles from './PartnerHero.module.css';

interface PartnerHeroProps {
  onStart: () => void;
  onHow: () => void;
}

/** Dark hero (`.pt-hero`) with the sample request an agency receives. */
export function PartnerHero({ onStart, onHow }: PartnerHeroProps) {
  const { data: cities } = useVehicleCities('car');
  const cityCount = cities ? new Set(cities.map((c) => c.name.split(' – ')[0])).size : undefined;

  return (
    <section className={styles.hero}>
      <div className={styles.copy}>
        <span className={`t-eyebrow m-rise ${styles.eyebrow}`}>Agences de location · Maroc</span>
        <h1 className={`m-rise m-d1 ${styles.title}`}>
          Il est facile de <span className={`t-serif ${styles.accent}`}>commencer sur Cardnd.</span>
        </h1>
        <p className={`m-rise m-d2 ${styles.lead}`}>
          Recevez des demandes de clients déjà pré-autorisées, acceptez celles qui vous conviennent et remettez le
          véhicule sur présentation du bon.
        </p>
        <div className={`m-rise m-d3 ${styles.ctas}`}>
          <Button variant="lime" onClick={onStart}>
            Commencer
            <Icon name="arrowRight" size={18} strokeWidth={2.2} />
          </Button>
          <Button className={styles.how} onClick={onHow}>
            Comment ça marche
          </Button>
        </div>
        <ul className={`m-rise m-d4 ${styles.ticks}`}>
          <li>
            <Icon name="check" size={16} strokeWidth={2.6} />
            Voitures et motos
          </li>
          {cityCount !== undefined && (
            <li>
              <Icon name="check" size={16} strokeWidth={2.6} />
              {cityCount} villes au Maroc
            </li>
          )}
          <li>
            <Icon name="check" size={16} strokeWidth={2.6} />
            Réponse sous 2 jours ouvrés
          </li>
        </ul>
      </div>
      <span className={styles.backCard} aria-hidden="true" />
      <SampleRequest />
    </section>
  );
}

/** «ven. 13 → mar. 17 nov.» (the month once when both days share it). */
function dayRange(start: string, end: string) {
  const sameMonth = isSameMonth(parseISO(start), parseISO(end));
  return `${sameMonth ? format(parseISO(start), 'EEE d', { locale: fr }) : formatDayShort(start)} → ${formatDayShort(end)}`;
}

/** Illustration of a request as an agency sees it, built on the current search and a featured vehicle. */
function SampleRequest() {
  const money = useMoney();
  const toast = useToast();
  const { search, days } = useVehicleSearch();
  const { data: featured } = useFeaturedVehicles(search.city);
  const vehicle = featured?.[0];

  return (
    <div className={styles.request} role="group" aria-label="Exemple de demande reçue par une agence">
      <div className={styles.requestTop}>
        <Pill tone="lime">
          <span className={`m-live ${styles.liveDot}`} />
          Nouvelle demande
        </Pill>
        <span className="t-small t-muted">il y a 2 min</span>
      </div>
      <div className={styles.stage}>{vehicle && <img src={vehicle.image} alt="" />}</div>
      <div>
        {vehicle ? (
          <b className={styles.vehicle}>{vehicle.name} · ou similaire</b>
        ) : (
          <Skeleton width="70%" height={23} radius={8} />
        )}
        <span className={`t-small t-muted ${styles.when}`}>
          {search.city} · {dayRange(search.start, search.end)} · {formatDays(days)}
        </span>
      </div>
      <div className={styles.amounts}>
        <div>
          <span>Pour votre agence</span>
          <b>{money(SAMPLE_AGENCY_SHARE)}</b>
        </div>
        <div>
          <span>Carte du client</span>
          <b>Pré-autorisée</b>
        </div>
      </div>
      <div className={styles.requestActions}>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => toast.show('La demande reste ouverte pour les autres agences de la ville.')}
        >
          Laisser passer
        </Button>
        <Button size="sm" onClick={() => toast.show('Acceptée : le client est débité et reçoit son bon QR.')}>
          Accepter
        </Button>
      </div>
      <p className={`t-small t-muted ${styles.footnote}`}>La première agence qui accepte obtient la réservation</p>
    </div>
  );
}
