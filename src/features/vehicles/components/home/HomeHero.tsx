import clsx from 'clsx';
import { useNavigate } from 'react-router';
import { resultsUrl } from '@/app/paths';
import { useOverlays } from '@/app/state/overlays';
import { useVehicleSearch } from '@/app/state/vehicleSearch';
import heroImage from '@/assets/images/hero-route.jpg';
import { Button, Icon } from '@/design-system';
import { formatDayShort, formatDays, formatRange } from '@/lib/format';
import type { VehicleSummary } from '@/services/domain';
import { cityShort } from '../labels';
import { HeroShowcase } from './HeroShowcase';
import styles from './HomeHero.module.css';

/**
 * Full-bleed hero (`.hero`): Ken Burns photo, headline, showcase card, then the search bar (`.sbar`)
 * overlapping its bottom edge and the trust row. Search fields open the vehicle search sheet.
 */
export function HomeHero({ featured }: { featured: VehicleSummary[] | undefined }) {
  const navigate = useNavigate();
  const { open } = useOverlays();
  const { search, days } = useVehicleSearch();
  const city = cityShort(search.city);
  const openSearch = () => open('vehicleSearch');
  const goResults = () => navigate(resultsUrl(search));
  const depart = `${formatDayShort(search.start)} · ${search.pickupTime}`;
  const back = `${formatDayShort(search.end)} · ${search.returnTime}`;
  const dates = `${formatRange(search.start, search.end)} · ${formatDays(days)}`;

  return (
    <section className={styles.hero}>
      <div className={styles.inner}>
        <div className={styles.bg}>
          <img
            className={styles.kb}
            src={heroImage}
            alt="Piste de la vallée de l'Ourika face aux sommets enneigés du Haut Atlas"
          />
          <div className={styles.sh1} />
          <div className={styles.sh2} />
        </div>
        <div className={styles.grid}>
          <div className={styles.copy}>
            <div className={clsx(styles.tag, 'm-rise')}>
              <span className={clsx(styles.tagDot, 'm-live')} />
              Agences vérifiées dans 20 villes du Maroc
            </div>
            <h1 className="t-display t-h1 m-rise m-d1">
              Votre Maroc,
              <br />
              <span className="t-serif">clés en main.</span>
            </h1>
            <p className={clsx(styles.lede, 'm-rise m-d2')}>
              Voitures et motos auprès d'agences vérifiées, de l'aéroport à la médina. Le prix final s'affiche avant de
              réserver, et votre carte n'est débitée qu'une fois l'agence confirmée.
            </p>
            <div className={clsx(styles.ticks, 'm-rise m-d3')}>
              <span>
                <Icon name="truck" size={18} strokeWidth={1.8} />
                Livraison à votre adresse
              </span>
              <span>
                <Icon name="shieldCheck" size={18} strokeWidth={1.8} />
                Remboursement intégral jusqu'à 48 h avant
              </span>
              <span>
                <Icon name="headset" size={18} strokeWidth={1.8} />
                Assistance 24/7
              </span>
            </div>
          </div>
          <div className={clsx(styles.showcase, 'm-rise m-d4')}>
            <HeroShowcase city={city} vehicles={featured} onOpen={goResults} />
          </div>
        </div>
      </div>

      <div className={clsx(styles.sbar, 'm-rise m-d3')}>
        <div className={styles.sbarIn}>
          <button
            type="button"
            className={styles.sf}
            onClick={openSearch}
            aria-label={`Lieu de prise en charge : ${search.city}. Modifier la recherche`}
          >
            <small>Lieu de prise en charge</small>
            <b>{search.city}</b>
          </button>
          <span className={styles.div} />
          <button
            type="button"
            className={clsx(styles.sf, styles.desk)}
            onClick={openSearch}
            aria-label={`Départ : ${depart}. Modifier la recherche`}
          >
            <small>Départ</small>
            <b>{depart}</b>
          </button>
          <span className={clsx(styles.div, styles.desk)} />
          <button
            type="button"
            className={clsx(styles.sf, styles.desk)}
            onClick={openSearch}
            aria-label={`Retour : ${back}. Modifier la recherche`}
          >
            <small>Retour</small>
            <b>{back}</b>
          </button>
          <button
            type="button"
            className={clsx(styles.sf, styles.mob)}
            onClick={openSearch}
            aria-label={`Dates : ${dates}. Modifier la recherche`}
          >
            <small>Dates</small>
            <b>{dates}</b>
          </button>
          <Button className={styles.go} onClick={goResults}>
            <Icon name="search" size={20} strokeWidth={2.4} />
            Rechercher
          </Button>
        </div>
      </div>

      <div className={styles.trust}>
        <span>
          <Icon name="shieldCheck" size={17} strokeWidth={1.9} />
          Agences contrôlées par Cardnd
        </span>
        <span>
          <Icon name="lock" size={17} strokeWidth={1.9} />
          Débit seulement à la confirmation
        </span>
        <span>
          <Icon name="creditCard" size={17} strokeWidth={1.9} />
          Prix total affiché, frais compris
        </span>
      </div>
    </section>
  );
}
