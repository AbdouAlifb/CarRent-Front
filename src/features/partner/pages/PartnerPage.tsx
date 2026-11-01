import { useNavigate } from 'react-router';
import { paths, withRedirect } from '@/app/paths';
import { Seo } from '@/components/seo/Seo';
import { useSession } from '@/services/queries';
import { PartnerFaq } from '../components/PartnerFaq';
import { PartnerForm } from '../components/PartnerForm';
import { PartnerHero } from '../components/PartnerHero';
import { PartnerReasons, PartnerSteps, SectionHead } from '../components/PartnerSections';
import styles from './PartnerPage.module.css';

const HOW_ID = 'pt-how';
const FORM_ID = 'pt-form';

const scrollTo = (id: string) => {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.getElementById(id)?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
};

/** «Devenir partenaire» (screen 22): pitch to rental agencies and the application form. */
export default function PartnerPage() {
  const navigate = useNavigate();
  const { data: user } = useSession();

  const start = () => (user === null ? navigate(withRedirect(paths.login, paths.partner)) : scrollTo(FORM_ID));

  return (
    <div className="l-wrap m-page">
      <Seo
        title="Devenir partenaire : louez votre flotte sur Cardnd"
        description="Agence de location de voitures ou de motos au Maroc ? Rejoignez Cardnd : des clients vérifiés, des réservations payées en ligne et un tableau de bord agence."
        path={paths.partner}
      />
      <PartnerHero onStart={start} onHow={() => scrollTo(HOW_ID)} />

      <section id={HOW_ID} className={`l-section ${styles.anchor}`}>
        <SectionHead eyebrow="En 3 étapes" lead="Comment" accent="ça marche." />
        <PartnerSteps />
      </section>

      <section className="l-section">
        <SectionHead eyebrow="Pourquoi Cardnd" lead="Pensé pour les" accent="agences." />
        <PartnerReasons />
      </section>

      <PartnerForm id={FORM_ID} user={user} />

      <section className="l-section">
        <SectionHead eyebrow="Questions fréquentes" lead="Avant de" accent="vous lancer." />
        <PartnerFaq />
      </section>
    </div>
  );
}
