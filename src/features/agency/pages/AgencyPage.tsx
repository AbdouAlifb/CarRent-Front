import clsx from 'clsx';
import { useParams } from 'react-router';
import { paths } from '@/app/paths';
import { useShell } from '@/app/shell/ShellContext';
import { VehicleCard } from '@/components/cards/VehicleCard';
import { ButtonLink, EmptyState, Icon, Pill, Skeleton } from '@/design-system';
import { Seo } from '@/components/seo/Seo';
import { agencyJsonLd } from '@/features/content/seo';
import { useAgency } from '@/services/queries';
import styles from './AgencyPage.module.css';

const since = (iso: string) =>
  new Intl.DateTimeFormat('fr-MA', { month: 'long', year: 'numeric' }).format(new Date(iso));

/** Public page of a partner agency (`/pages/agency/:agencyName`): who they are and their vehicles. */
export default function AgencyPage() {
  const { agencyName = '' } = useParams();
  const { data: agency, isPending, isError } = useAgency(agencyName);
  useShell({ title: agency?.name ?? 'Agence' });

  if (isPending) {
    return (
      <div className="l-wrap m-page" aria-busy="true" aria-label="Chargement de l'agence">
        <div className={styles.hero}>
          <Skeleton width={72} height={72} radius={24} />
          <div className={styles.heroText}>
            <Skeleton width={220} height={14} />
            <Skeleton width="min(420px, 70vw)" height={44} radius={12} />
          </div>
        </div>
        <Skeleton height={360} radius={28} />
      </div>
    );
  }
  if (isError) {
    return (
      <div className="l-wrap m-page">
        <Seo title="Agence introuvable" path={paths.agency(agencyName)} noindex />
        <EmptyState
          icon="alert"
          look="card"
          title="Cette agence est introuvable"
          actions={<ButtonLink to={paths.home}>Retour à l'accueil</ButtonLink>}
        >
          Le lien est peut-être ancien. Cherchez un véhicule dans la ville de votre choix.
        </EmptyState>
      </div>
    );
  }
  const initials = agency.name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join('');

  const path = paths.agency(agencyName);
  return (
    <div className="l-wrap m-page">
      <Seo
        title={`${agency.name} · location à ${agency.city}`}
        description={`${agency.name}, agence de location vérifiée à ${agency.city} : ses véhicules disponibles sur Cardnd, prix total affiché et paiement sécurisé.`}
        path={path}
        jsonLd={agencyJsonLd(agency, path)}
      />
      <header className={styles.hero}>
        <span className={styles.logo} aria-hidden="true">
          {initials}
        </span>
        <div className={styles.heroText}>
          <div className="l-row">
            {agency.verified && (
              <Pill tone="mint">
                <Icon name="shieldCheck" size={14} strokeWidth={2} />
                Agence vérifiée
              </Pill>
            )}
            <span className="t-small t-muted">Partenaire depuis {since(agency.memberSince)}</span>
          </div>
          <h1 className={clsx('t-display', styles.title)}>{agency.name}</h1>
          <p className="t-lead">{agency.description}</p>
        </div>
      </header>

      <div className={styles.facts}>
        <div>
          <Icon name="pin" size={18} />
          <span>
            <b>{agency.city}</b>
            <span className="t-small t-muted">{agency.address}</span>
          </span>
        </div>
        {agency.responseTime && (
          <div>
            <Icon name="clock" size={18} />
            <span>
              <b>Réactivité</b>
              <span className="t-small t-muted">{agency.responseTime}</span>
            </span>
          </div>
        )}
        {agency.rating && (
          <div>
            <Icon name="star" size={18} />
            <span>
              <b>{agency.rating.average.toFixed(1).replace('.', ',')} / 5</b>
              <span className="t-small t-muted">{agency.rating.count} avis de clients</span>
            </span>
          </div>
        )}
      </div>

      <section className="l-section" aria-labelledby="agency-fleet">
        <div className="l-section-head">
          <h2 id="agency-fleet" className="t-display t-h2">
            Sa <span className="t-serif">flotte</span>
          </h2>
          <span className="t-muted">{agency.vehicles.length} véhicules</span>
        </div>
        {agency.vehicles.length ? (
          <div className={styles.grid}>
            {agency.vehicles.map((v) => (
              <VehicleCard key={v.id} vehicle={v} />
            ))}
          </div>
        ) : (
          <EmptyState icon="car" title="Aucun véhicule en ligne pour le moment" />
        )}
      </section>
    </div>
  );
}
