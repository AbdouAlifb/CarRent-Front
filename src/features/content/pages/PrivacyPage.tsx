import { paths } from '@/app/paths';
import { Seo } from '@/components/seo/Seo';
import { LegalPage } from '../components/LegalPage';
import { PRIVACY_SECTIONS } from '../data/legal';

export default function PrivacyPage() {
  return (
    <>
      <Seo
        title="Politique de confidentialité"
        description="Les données que Cardnd collecte quand vous réservez une voiture, une moto ou une expérience, pourquoi, et comment exercer vos droits."
        path={paths.privacy}
      />
      <LegalPage
      eyebrow="Informations légales"
      title={
        <>
          Politique de <span className="t-serif">confidentialité.</span>
        </>
      }
      lead="Quelles données nous collectons lorsque vous utilisez Cardnd, pourquoi, et comment exercer vos droits."
      sections={PRIVACY_SECTIONS}
      related={{
        label: 'Conditions générales',
        text: 'Les règles de réservation, de paiement et d’annulation.',
        to: paths.terms,
      }}
    />
    </>
  );
}
