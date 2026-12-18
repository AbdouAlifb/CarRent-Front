import { Link } from 'react-router';
import { paths } from '@/app/paths';
import { Seo } from '@/components/seo/Seo';
import { Button, Icon } from '@/design-system';
import { useT } from '@/i18n';
import { PartnerCta } from '../components/PartnerCta';
import { PartnerFaq } from '../components/PartnerFaq';
import { PartnerHero } from '../components/PartnerHero';
import { PartnerReasons, PartnerSteps, SectionHead } from '../components/PartnerSections';
import { messages } from '../i18n';
import { partnerFaq, partnerSeo } from '../seo';
import styles from './PartnerPage.module.css';

const GUIDE_ID = 'pt-guide';

const scrollTo = (id: string) => {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.getElementById(id)?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
};

/**
 * «Devenir partenaire» (screen 22): agencies download the Cardnd app and create their agency there
 * (Decision 125). Store badges, a step-by-step guide with the app's screens, the reasons and the FAQ.
 */
export default function PartnerPage() {
  const t = useT(messages);
  const head = partnerSeo(t);

  return (
    <div className="l-wrap m-page">
      <Seo title={head.title} description={head.description} path={head.path} jsonLd={head.jsonLd} />
      <PartnerHero
        copy="hero"
        page="join_us"
        action={(className) => (
          <Button className={className} onClick={() => scrollTo(GUIDE_ID)}>
            {t('hero.guide')}
            <Icon name="arrowRight" size={18} strokeWidth={2.2} />
          </Button>
        )}
      />

      <section id={GUIDE_ID} className={`l-section ${styles.anchor}`}>
        <SectionHead eyebrow={t('how.eyebrow')} lead={t('how.lead')} accent={t('how.accent')} />
        <PartnerSteps />
      </section>

      <section className="l-section">
        <SectionHead eyebrow={t('why.eyebrow')} lead={t('why.lead')} accent={t('why.accent')} />
        <PartnerReasons />
        {/* The software page: every feature and the prices (Decision 126). */}
        <Link to={paths.agencySoftware} className={styles.more}>
          {t('why.more')}
          <Icon name="arrowRight" size={16} strokeWidth={2.2} />
        </Link>
      </section>

      <section className="l-section">
        <SectionHead eyebrow={t('faq.eyebrow')} lead={t('faq.lead')} accent={t('faq.accent')} />
        <PartnerFaq items={partnerFaq(t)} />
      </section>

      <PartnerCta />
    </div>
  );
}
