import { paths } from '@/app/paths';
import { Seo } from '@/components/seo/Seo';
import { LegalPage } from '../components/LegalPage';
import { useContent } from '../data';

/** «Politique de Confidentialité» (the legacy privacy page): text from the content module. */
export default function PrivacyPage() {
  const { privacy } = useContent();
  return (
    <>
      <Seo
        title="Politique de confidentialité"
        description="Les données que Cardnd collecte quand vous réservez une voiture, une moto ou une expérience, pourquoi, et comment exercer vos droits."
        path={paths.privacy}
      />
      <LegalPage
        doc={privacy}
        related={{
          label: 'Conditions générales',
          text: 'Les règles de réservation, de paiement et d’annulation.',
          to: paths.terms,
        }}
      />
    </>
  );
}
