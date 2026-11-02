import { paths } from '@/app/paths';
import { Seo } from '@/components/seo/Seo';
import { useLocale, useT } from '@/i18n';
import { LegalPage } from '../components/LegalPage';
import { contentLanguage, useContent } from '../data';
import { messages } from '../i18n';

/** «Politiques Client B2C» (the legacy terms page): text, contents and PDF from the content module. */
export default function TermsPage() {
  const t = useT(messages);
  const locale = useLocale();
  const { terms } = useContent();
  return (
    <>
      <Seo title={t('terms.seoTitle')} description={t('terms.seoDescription')} path={paths.terms} />
      <LegalPage
        doc={terms}
        // The legacy terms exist in French only (MISSING_EN): in English the page says the French text binds.
        lang={contentLanguage('terms', locale)}
        related={{
          label: t('privacy.seoTitle'),
          text: t('related.privacy'),
          to: paths.privacy,
        }}
      />
    </>
  );
}
