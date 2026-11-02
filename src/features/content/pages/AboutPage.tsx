import clsx from 'clsx';
import { Link } from 'react-router';
import { Button, ButtonLink, Icon, type IconName } from '@/design-system';
import { paths } from '@/app/paths';
import { useOverlays } from '@/app/state/overlays';
import { PageHeader } from '@/components/layout/PageHeader';
import { Seo } from '@/components/seo/Seo';
import { useContent } from '../data';
import { breadcrumbJsonLd } from '../seo';
import styles from './AboutPage.module.css';

/** Icons of the three «Pourquoi nous choisir» reasons, in their order. */
const REASON_ICONS: IconName[] = ['eye', 'pin', 'shieldCheck'];

/**
 * «À propos» with the legacy about page's text (`useContent().about`): intro and features, why choose us,
 * how it works, then a link to the FAQ (the legacy page carried the FAQ itself) and the search / partner panel.
 */
export default function AboutPage() {
  const { open } = useOverlays();
  const { about } = useContent();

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
      <PageHeader eyebrow={about.eyebrow} title={about.title} lead={about.lead} />

      {/* Tagline, second paragraph and the four features */}
      <section className={clsx(styles.intro, 'm-rise')} aria-labelledby="about-what">
        <div className={styles.introText}>
          <h2 id="about-what" className="t-display t-h2">
            {about.tagline}
          </h2>
          <p className={styles.body}>{about.body}</p>
        </div>
        <ul className={styles.features}>
          {about.features.map((f) => (
            <li key={f}>
              <span className={styles.featureIcon}>
                <Icon name="check" size={16} strokeWidth={2.6} />
              </span>
              {f}
            </li>
          ))}
        </ul>
      </section>

      {/* Why choose us (`.pt-why`) */}
      <section className="l-section" aria-labelledby="about-why">
        <div className="l-section-head">
          <h2 id="about-why" className={clsx('t-display t-h2', styles.h2)}>
            {about.whyChooseUs.title}
          </h2>
        </div>
        <div className={styles.why}>
          {about.whyChooseUs.reasons.map((r, i) => (
            <div key={r.title}>
              <span className={styles.whyIcon}>
                <Icon name={REASON_ICONS[i] ?? 'check'} size={24} />
              </span>
              <b>{r.title}</b>
              <p>{r.text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* How it works (`.steps3`) */}
      <section className="l-section" aria-labelledby="about-how">
        <div className="l-section-head">
          <h2 id="about-how" className={clsx('t-display t-h2', styles.h2)}>
            {about.howItWorks.title}
          </h2>
        </div>
        <ol className={styles.steps}>
          {about.howItWorks.steps.map((s, i) => (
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

      {/* The legacy page's FAQ block, now its own page */}
      <section className="l-section" aria-labelledby="about-faq">
        <Link to={paths.faq} className={clsx(styles.faqLink, 'm-lift')}>
          <span className={styles.faqIcon}>
            <Icon name="info" size={22} />
          </span>
          <span className={styles.faqText}>
            <h2 id="about-faq" className="t-display">
              {about.faq.title}
            </h2>
            <span>{about.faq.text}</span>
          </span>
          <Icon name="chevronRight" size={20} strokeWidth={2.2} className={styles.faqChev} />
        </Link>
      </section>

      {/* CTA (`.partner` panel) */}
      <section className="l-section" aria-labelledby="about-cta">
        <div className={styles.cta}>
          <div className={styles.ctaMain}>
            <span className={clsx('t-eyebrow', styles.ctaEyebrow)}>{'Prêt à partir ?'}</span>
            <h2 id="about-cta" className={clsx('t-display t-h2', styles.ctaTitle)}>
              Trouvez votre véhicule, <span className="t-serif">au prix affiché.</span>
            </h2>
            <p className={styles.ctaText}>
              {'Choisissez une ville et vos dates : les véhicules disponibles s’affichent avec leur prix total.'}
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
            <b className="t-display">{'Vous êtes une agence de location ?'}</b>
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
