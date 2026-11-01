import clsx from 'clsx';
import { Link } from 'react-router';
import { Button, ButtonLink, Icon, Pill, type IconName } from '@/design-system';
import { paths, resultsUrl } from '@/app/paths';
import { useOverlays } from '@/app/state/overlays';
import { useVehicleSearch } from '@/app/state/vehicleSearch';
import { usePlatformConfig } from '@/services/queries';
import { PageHeader } from '@/components/layout/PageHeader';
import { Seo } from '@/components/seo/Seo';
import { breadcrumbJsonLd } from '../seo';
import styles from './AboutPage.module.css';

const PROMISES: { icon: IconName; title: string; text: string }[] = [
  {
    icon: 'shieldCheck',
    title: 'Agences vérifiées',
    text: 'Chaque agence partenaire est examinée par notre équipe avant de pouvoir publier ses véhicules.',
  },
  {
    icon: 'eye',
    title: 'Prix affiché en entier',
    text: 'Le prix total s’affiche avant de réserver, frais de service compris. Pas de surprise au comptoir.',
  },
  {
    icon: 'lock',
    title: 'Débité à la confirmation',
    text: 'Votre carte est pré-autorisée à la demande, puis débitée seulement quand une agence confirme.',
  },
  {
    icon: 'headset',
    title: 'Assistance 24/7',
    text: 'Notre équipe vous répond à toute heure, par le chat de l’application et sur WhatsApp.',
  },
];

/* Same three steps as the home page («Comment ça marche»). */
const STEPS = [
  {
    title: 'Choisissez votre modèle',
    text: 'Le prix total s’affiche avant de réserver, frais de service compris. Pas de surprise au comptoir.',
  },
  {
    title: 'Une agence vérifiée confirme',
    text: 'Votre carte est pré-autorisée, pas débitée. Elle n’est débitée qu’au moment où l’agence accepte.',
  },
  {
    title: 'Présentez votre bon',
    text: 'QR code et code PIN à l’agence, ou livraison à votre adresse. La caution est gérée par l’agence.',
  },
];

export default function AboutPage() {
  const { open } = useOverlays();
  const { search } = useVehicleSearch();
  const experiencesOn = usePlatformConfig().data?.activitiesEnabled !== false;

  const offers: { icon: IconName; title: string; text: string; to: string | null }[] = [
    {
      icon: 'car',
      title: 'Voitures',
      text: 'De la citadine au SUV, avec ou sans livraison.',
      to: resultsUrl({ ...search, kind: 'car' }),
    },
    {
      icon: 'road',
      title: 'Motos',
      text: 'Scooters et motos pour circuler librement.',
      to: resultsUrl({ ...search, kind: 'moto' }),
    },
    {
      icon: 'balloon',
      title: 'Expériences',
      text: 'Activités et excursions à réserver en ligne.',
      to: experiencesOn ? paths.experiences : null,
    },
  ];

  return (
    <div className="l-wrap m-page">
      <Seo
        title="À propos de Cardnd"
        description="Cardnd réunit des agences de location vérifiées au Maroc : voitures, motos et expériences, prix total affiché et paiement sécurisé."
        path={paths.about}
        jsonLd={breadcrumbJsonLd([
          { name: 'Accueil', path: '/' },
          { name: 'À propos', path: paths.about },
        ])}
      />
      <PageHeader
        eyebrow="Qui sommes-nous"
        title={
          <>
            À propos de <span className="t-serif">Cardnd.</span>
          </>
        }
        lead="Cardnd est une place de marché qui réunit des agences de location vérifiées partout au Maroc. Voitures, motos et expériences : vous comparez, vous réservez au prix affiché, et une agence locale confirme."
      />

      {/* What Cardnd is */}
      <section className={clsx(styles.intro, 'm-rise')} aria-labelledby="about-what">
        <div className={styles.introText}>
          <span className="t-eyebrow">Notre mission</span>
          <h2 id="about-what" className="t-display t-h2">
            Louer au Maroc, <span className="t-serif">en confiance.</span>
          </h2>
          <p className={styles.body}>
            Nous travaillons avec des agences locales que nous vérifions avant de les accueillir. Vous voyez le prix
            total avant de réserver, votre carte n’est débitée qu’une fois la location confirmée, et notre équipe reste
            joignable à toute heure pendant votre voyage.
          </p>
        </div>
        <ul className={styles.offers} aria-label="Ce que vous pouvez réserver">
          {offers.map((o) => {
            const inner = (
              <>
                <span className={styles.offerIcon}>
                  <Icon name={o.icon} size={22} />
                </span>
                <span className={styles.offerText}>
                  <b>{o.title}</b>
                  <span>{o.text}</span>
                </span>
                {o.to ? (
                  <Icon name="arrowRight" size={18} strokeWidth={2.2} className={styles.offerArrow} />
                ) : (
                  <Pill tone="sand">Bientôt</Pill>
                )}
              </>
            );
            return (
              <li key={o.title}>
                {o.to ? (
                  <Link to={o.to} className={clsx(styles.offer, styles.offerLink)}>
                    {inner}
                  </Link>
                ) : (
                  <div className={styles.offer}>{inner}</div>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      {/* Promises (`.pt-why`) */}
      <section className="l-section" aria-labelledby="about-promises">
        <div className="l-section-head">
          <div>
            <span className="t-eyebrow">Nos engagements</span>
            <h2 id="about-promises" className={clsx('t-display t-h2', styles.h2)}>
              Pensé pour les <span className="t-serif">voyageurs.</span>
            </h2>
          </div>
        </div>
        <div className={styles.why}>
          {PROMISES.map((p) => (
            <div key={p.title}>
              <span className={styles.whyIcon}>
                <Icon name={p.icon} size={24} />
              </span>
              <b>{p.title}</b>
              <p>{p.text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* How it works (`.steps3`) */}
      <section className="l-section" aria-labelledby="about-how">
        <div className="l-section-head">
          <div>
            <span className="t-eyebrow">En 3 étapes</span>
            <h2 id="about-how" className={clsx('t-display t-h2', styles.h2)}>
              Comment <span className="t-serif">ça marche.</span>
            </h2>
            <p className="t-lead">
              {
                'Vous réservez un modèle. Cardnd transmet votre demande aux agences vérifiées ; la première qui confirme vous remet le véhicule.'
              }
            </p>
          </div>
        </div>
        <ol className={styles.steps}>
          {STEPS.map((s, i) => (
            <li key={s.title} className={styles.step}>
              <span className={styles.stepN} aria-hidden="true">
                {i + 1}
              </span>
              <h3 className="t-display t-h3">{s.title}</h3>
              <p>{s.text}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* CTA (`.partner` panel) */}
      <section className="l-section" aria-labelledby="about-cta">
        <div className={styles.cta}>
          <div className={styles.ctaMain}>
            <span className={clsx('t-eyebrow', styles.ctaEyebrow)}>{'Prêt à partir ?'}</span>
            <h2 id="about-cta" className={clsx('t-display t-h2', styles.ctaTitle)}>
              Trouvez votre véhicule, <span className="t-serif">au prix affiché.</span>
            </h2>
            <p className={styles.ctaText}>
              {'Choisissez une ville et vos dates : les véhicules disponibles s’affichent avec leur prix total.'}
            </p>
            <div>
              <Button variant="lime" onClick={() => open('vehicleSearch')}>
                <Icon name="search" size={18} strokeWidth={2.2} />
                Rechercher un véhicule
              </Button>
            </div>
          </div>
          <div className={styles.ctaSide}>
            <span className={styles.ctaSideIcon}>
              <Icon name="briefcase" size={22} />
            </span>
            <b className="t-display">{'Vous êtes une agence de location ?'}</b>
            <p>Recevez des demandes déjà pré-autorisées et acceptez celles qui vous conviennent.</p>
            <ButtonLink to={paths.partner} variant="white" size="sm">
              Devenir partenaire
              <Icon name="arrowRight" size={16} strokeWidth={2.2} />
            </ButtonLink>
          </div>
        </div>
      </section>
    </div>
  );
}
