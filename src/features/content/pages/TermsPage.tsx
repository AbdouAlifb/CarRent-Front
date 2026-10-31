import { paths } from '@/app/paths';
import { LegalPage } from '../components/LegalPage';
import { TERMS_SECTIONS } from '../data/legal';

export default function TermsPage() {
  return (
    <LegalPage
      eyebrow="Informations légales"
      title={
        <>
          Conditions <span className="t-serif">générales.</span>
        </>
      }
      lead="Les règles qui encadrent l’utilisation de Cardnd et les réservations effectuées auprès des agences partenaires."
      sections={TERMS_SECTIONS}
      related={{
        label: 'Politique de confidentialité',
        text: 'Comment nous traitons vos données personnelles.',
        to: paths.privacy,
      }}
    />
  );
}
