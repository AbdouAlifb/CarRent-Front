import { Link } from 'react-router';
import { Button, ButtonLink, EmptyState, Icon } from '@/design-system';
import { paths } from '@/app/paths';
import { useOverlays } from '@/app/state/overlays';
import { PageHeader } from '@/components/layout/PageHeader';
import { Seo } from '@/components/seo/Seo';
import styles from './NotFoundPage.module.css';

export default function NotFoundPage() {
  const { open } = useOverlays();

  return (
    <div className="l-wrap m-page">
      <Seo title="Page introuvable" description="Cette page n’existe pas ou plus sur Cardnd." noindex />
      <PageHeader
        centered
        eyebrow="Erreur 404"
        title={
          <>
            Page <span className="t-serif">introuvable.</span>
          </>
        }
        lead="Le lien est peut-être incorrect, ou la page a changé d’adresse."
      />
      <EmptyState
        look="card"
        icon="compass"
        title="Reprenons la route"
        className={styles.empty}
        actions={
          <>
            <ButtonLink to={paths.home}>Retour à l’accueil</ButtonLink>
            <Button variant="ghost" onClick={() => open('vehicleSearch')}>
              <Icon name="search" size={18} strokeWidth={2.2} />
              Rechercher un véhicule
            </Button>
          </>
        }
      >
        {'Revenez à l’accueil ou lancez une nouvelle recherche. Besoin d’aide ? Consultez les'}{' '}
        <Link to={paths.faq}>questions fréquentes</Link> ou contactez l’<Link to={paths.contact}>assistance</Link>.
      </EmptyState>
    </div>
  );
}
