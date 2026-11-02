import { paths } from '@/app/paths';
import { Seo } from '@/components/seo/Seo';
import { LegalPage } from '../components/LegalPage';
import { useContent } from '../data';

/** «Politiques Client B2C» (the legacy terms page): text, contents and PDF from the content module. */
export default function TermsPage() {
  const { terms } = useContent();
  return (
    <>
      <Seo
        title="Conditions générales"
        description="Conditions générales de Cardnd : réservation, paiement, annulation et remboursement des locations de voitures, motos et expériences au Maroc."
        path={paths.terms}
      />
      <LegalPage
        doc={terms}
        related={{
          label: 'Politique de confidentialité',
          text: 'Comment nous traitons vos données personnelles.',
          to: paths.privacy,
        }}
      />
    </>
  );
}
