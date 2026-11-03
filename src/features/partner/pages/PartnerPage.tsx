import { useNavigate } from 'react-router';
import { paths, withRedirect } from '@/app/paths';
import { Seo } from '@/components/seo/Seo';
import { useT } from '@/i18n';
import { useSession } from '@/services/queries';
import { PartnerFaq } from '../components/PartnerFaq';
import { PartnerForm } from '../components/PartnerForm';
import { PartnerHero } from '../components/PartnerHero';
import { PartnerReasons, PartnerSteps, SectionHead } from '../components/PartnerSections';
import { messages } from '../i18n';
import styles from './PartnerPage.module.css';

const HOW_ID = 'pt-how';
const FORM_ID = 'pt-form';

const scrollTo = (id: string) => {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.getElementById(id)?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
};

/** «Devenir partenaire» (screen 22): pitch to rental agencies and the application form. */
export default function PartnerPage() {
  const t = useT(messages);
  const navigate = useNavigate();
  const { data: user } = useSession();

  const start = () => (user === null ? navigate(withRedirect(paths.login, paths.partner)) : scrollTo(FORM_ID));

  return (
    <div className="l-wrap m-page">
      <Seo title={t('seoTitle')} description={t('seoDescription')} path={paths.partner} />
      <PartnerHero onStart={start} onHow={() => scrollTo(HOW_ID)} />

      <section id={HOW_ID} className={`l-section ${styles.anchor}`}>
        <SectionHead eyebrow={t('how.eyebrow')} lead={t('how.lead')} accent={t('how.accent')} />
        <PartnerSteps />
      </section>

      <section className="l-section">
        <SectionHead eyebrow={t('why.eyebrow')} lead={t('why.lead')} accent={t('why.accent')} />
        <PartnerReasons />
      </section>

      <PartnerForm id={FORM_ID} user={user} />

      <section className="l-section">
        <SectionHead eyebrow={t('faq.eyebrow')} lead={t('faq.lead')} accent={t('faq.accent')} />
        <PartnerFaq />
      </section>
    </div>
  );
}
