import clsx from 'clsx';
import heroImage from '@/assets/images/hero-experiences.jpg';
import { useExperienceSearch } from '@/app/state/experienceSearch';
import { useOverlays } from '@/app/state/overlays';
import { Icon } from '@/design-system';
import { formatDayShort } from '@/lib/format';
import styles from './ExperiencesHero.module.css';

/** Warm full-bleed hero (`.hero`) with the search bar (`.sbar`) and the trust line (`.trust`). */
export function ExperiencesHero() {
  const { filters } = useExperienceSearch();
  const { open } = useOverlays();
  const openSearch = () => open('experienceSearch');

  return (
    <section className={styles.hero}>
      <div className={styles.inner}>
        <div className={styles.bg}>
          <img src={heroImage} alt="Campement dans le désert d’Agafay" />
          <div className={styles.side} />
          <div className={styles.foot} />
        </div>
        <div className={styles.grid}>
          <div className={styles.copy}>
            <div className={clsx(styles.tag, 'm-rise')}>
              <span className={clsx(styles.dot, 'm-live-s')} />
              Nouveau sur Cardnd
            </div>
            <h1 className="t-display t-h1 m-rise m-d1">
              Le Maroc,
              <br />
              <span className="t-serif">vécu de près.</span>
            </h1>
            <p className={clsx(styles.lead, 'm-rise m-d2')}>
              Désert, montagnes, médinas : des excursions guidées et des transferts réservés en ligne, au prix affiché.
              Chaque sortie est encadrée par un prestataire vérifié.
            </p>
            <div className={clsx(styles.ticks, 'm-rise m-d3')}>
              <span>
                <Icon name="lock" size={18} strokeWidth={1.8} />
                Paiement en ligne sécurisé
              </span>
              <span>
                <Icon name="qr" size={18} strokeWidth={1.8} />
                Bon envoyé par e-mail
              </span>
              <span>
                <Icon name="pin" size={18} strokeWidth={1.8} />
                Prise en charge à {filters.city}
              </span>
            </div>
          </div>
        </div>
      </div>

      <div className={clsx(styles.sbar, 'm-rise m-d3')}>
        <div className={styles.sbarIn}>
          <button type="button" className={styles.sf} onClick={openSearch}>
            <small>Où ?</small>
            <b>{filters.city}</b>
          </button>
          <span className={styles.div} />
          <button type="button" className={styles.sf} onClick={openSearch}>
            <small>Quand ?</small>
            <b>{filters.date ? formatDayShort(filters.date) : 'Ajouter une date'}</b>
          </button>
          <span className={clsx(styles.div, styles.desk)} />
          <button type="button" className={clsx(styles.sf, styles.desk)} onClick={openSearch}>
            <small>Catégorie</small>
            <b>{filters.category === 'Toutes' ? 'Toutes les catégories' : filters.category}</b>
          </button>
          <button type="button" className={styles.go} onClick={openSearch}>
            <Icon name="search" size={20} strokeWidth={2.4} />
            Rechercher
          </button>
        </div>
      </div>

      <div className={styles.trust}>
        <span>
          <Icon name="shieldCheck" size={17} strokeWidth={1.9} />
          Prestataires vérifiés
        </span>
        <span>
          <Icon name="calendar" size={17} strokeWidth={1.9} />
          Disponibilités en temps réel
        </span>
        <span>
          <Icon name="car" size={17} strokeWidth={1.9} />
          Voitures à louer sur place
        </span>
      </div>
    </section>
  );
}
