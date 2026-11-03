import { paths } from '@/app/paths';
import { Seo } from '@/components/seo/Seo';
import { useLocale, useT } from '@/i18n';
import { LegalPage } from '../components/LegalPage';
import { contentLanguage, useContent } from '../data';
import { messages } from '../i18n';

/** «Politique de Confidentialité» (the legacy privacy page): text from the content module. */
export default function PrivacyPage() {
  const t = useT(messages);
  const locale = useLocale();
  const { privacy } = useContent();
  return (
    <>
      <Seo title={t('privacy.seoTitle')} description={t('privacy.seoDescription')} path={paths.privacy} />
      <LegalPage
        doc={privacy}
        lang={contentLanguage('privacy', locale)}
        related={{
          label: t('terms.seoTitle'),
          text: t('related.terms'),
          to: paths.terms,
        }}
      />
    </>
  );
}
