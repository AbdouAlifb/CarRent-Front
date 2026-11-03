import { ns, useT } from '@/i18n';

/** Temporary page body while a page is being built. */
export function PagePlaceholder({ title }: { title: string }) {
  const t = useT(ns.shell);
  return (
    <div className="l-wrap m-page" style={{ padding: '34px 0' }}>
      <span className="t-eyebrow">{t('underConstruction')}</span>
      <h1 className="t-display t-h2" style={{ marginTop: 8 }}>
        {title}
      </h1>
    </div>
  );
}
