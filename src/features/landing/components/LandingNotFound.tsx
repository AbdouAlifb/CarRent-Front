import { paths } from '@/app/paths';
import { Seo } from '@/components/seo/Seo';
import { ButtonLink, EmptyState } from '@/design-system';
import { ns, useT } from '@/i18n';

/** An unknown landing slug: «Page introuvable», never indexed (no data query). */
export function LandingNotFound() {
  const tc = useT(ns.common);
  const ts = useT(ns.shell);
  return (
    <div className="l-wrap m-page">
      <Seo title={ts('title.notFound')} noindex />
      <EmptyState
        icon="pin"
        title={ts('title.notFound')}
        actions={<ButtonLink to={paths.home}>{tc('backHome')}</ButtonLink>}
      />
    </div>
  );
}
