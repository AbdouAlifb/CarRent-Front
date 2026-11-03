import clsx from 'clsx';
import { useEffect, type MouseEvent } from 'react';
import { Link, useLocation } from 'react-router';
import { Alert, ButtonLink, Icon } from '@/design-system';
import { useLocale, useT } from '@/i18n';
import { paths } from '@/app/paths';
import { PageHeader } from '@/components/layout/PageHeader';
import type { LegalDocument, LegalPart, LegalSection } from '../data/types';
import { messages } from '../i18n';
import { LegalBlocks } from './LegalBlocks';
import { spiedIds, tocOf } from './legalToc';
import { RichText } from './RichText';
import { scrollToSection } from './scrollToSection';
import { useActiveSection } from './useActiveSection';
import styles from './LegalPage.module.css';

interface LegalPageProps {
  doc: LegalDocument;
  /** The other legal document, linked at the end. */
  related: { label: string; text: string; to: string };
  /** Language of `doc`, when it can differ from the interface's (a text missing in English is French). */
  lang?: 'fr' | 'en';
}

/**
 * Long-form legal layout: hero meta (update, audience, PDF), a sticky table of contents on desktop (a scrollable
 * row on mobile; the section being read is highlighted) and the document, one card per part (terms: documents
 * A, B, C and the annex; privacy: one card). The anchors are the legacy page's, so old links still land.
 */
export function LegalPage({ doc, related, lang }: LegalPageProps) {
  const t = useT(messages);
  const locale = useLocale();
  // A French text in the English interface: `lang="fr"` on the document, and a note that the French text binds.
  const foreign = lang && lang !== locale ? lang : undefined;
  const toc = tocOf(doc);
  const { active, select } = useActiveSection(spiedIds(toc));

  // Legacy deep links (`#art-12`, `#section-7`): the page renders after the router's scroll restoration ran,
  // so the anchor is reached here once the sections exist.
  const { hash } = useLocation();
  // The web fonts can arrive after that first jump and re-wrap the long text above the target (hundreds of
  // pixels on a slow load), so the anchor is reached again once they are ready, unless the visitor scrolled.
  useEffect(() => {
    const id = decodeURIComponent(hash.slice(1));
    const target = id ? document.getElementById(id) : null;
    if (!target) return;
    target.scrollIntoView({ block: 'start' });
    select(id);
    let moved = false;
    const stop = () => {
      moved = true;
    };
    const events = ['wheel', 'touchstart', 'keydown', 'pointerdown'] as const;
    events.forEach((ev) => window.addEventListener(ev, stop, { passive: true, once: true }));
    void document.fonts?.ready.then(() => {
      if (!moved) target.scrollIntoView({ block: 'start' });
    });
    return () => events.forEach((ev) => window.removeEventListener(ev, stop));
  }, [hash, select]);

  const go = (e: MouseEvent<HTMLAnchorElement>, id: string) => {
    if (scrollToSection(e, id)) select(id);
  };

  return (
    <div className="l-wrap m-page">
      {foreign && (
        <Alert tone="warn" icon="info" className={styles.langNote}>
          {t('legal.frenchOnly')}
        </Alert>
      )}
      <PageHeader eyebrow={doc.badge} title={doc.title} lead={doc.subtitle} lang={foreign} />
      <div className={styles.meta} lang={foreign}>
        <span className={styles.metaItem}>
          <Icon name="calendar" size={16} strokeWidth={2} />
          {doc.updated}
        </span>
        {doc.audience && (
          <span className={styles.metaItem}>
            <Icon name="users" size={16} strokeWidth={2} />
            {doc.audience}
          </span>
        )}
        {doc.chip && (
          <a
            href={doc.chip.href}
            className={styles.chip}
            onClick={(e) => go(e, doc.chip?.href.slice(1) ?? '')}
          >
            <Icon name="lock" size={15} strokeWidth={2.2} />
            {doc.chip.label}
          </a>
        )}
        {doc.pdf && <PdfLink pdf={doc.pdf} />}
      </div>

      <div className={styles.layout}>
        <nav className={styles.toc} aria-label={doc.tocTitle} lang={foreign}>
          <span className={clsx('t-label', styles.tocLabel)}>{doc.tocTitle}</span>
          <ol className={styles.tocList}>
            {toc.map((entry) => {
              const on = entry.id === active;
              return (
                <li key={entry.id} className={clsx(entry.part && styles.tocPartItem)}>
                  <a
                    href={`#${entry.id}`}
                    className={clsx(styles.tocLink, entry.part && styles.tocPart, on && styles.on)}
                    aria-current={on ? 'location' : undefined}
                    onClick={(e) => go(e, entry.id)}
                  >
                    {entry.num && <span className={styles.tocNum}>{entry.num}</span>}
                    <span>{entry.label}</span>
                  </a>
                </li>
              );
            })}
          </ol>
        </nav>

        <div className={styles.main}>
          <div lang={foreign} className={styles.docs}>
            {doc.parts.map((part, i) => (
              <Part key={part.id ?? i} part={part} index={i} />
            ))}
          </div>

          {doc.footnote && (
            <div className={styles.footnote} lang={foreign}>
              <p>
                <RichText text={doc.footnote} />
              </p>
              {doc.pdf && <PdfLink pdf={doc.pdf} />}
            </div>
          )}

          <div className={styles.more}>
            <Link to={related.to} className={clsx(styles.moreLink, 'm-lift')}>
              <span className={styles.moreIcon}>
                <Icon name="shieldCheck" size={20} />
              </span>
              <span className={styles.moreText}>
                <b>{related.label}</b>
                <span>{related.text}</span>
              </span>
              <Icon name="chevronRight" size={18} strokeWidth={2.2} className={styles.moreChev} />
            </Link>
            <Link to={paths.contact} className={clsx(styles.moreLink, 'm-lift')}>
              <span className={styles.moreIcon}>
                <Icon name="headset" size={20} />
              </span>
              <span className={styles.moreText}>
                <b>{t('legal.question')}</b>
                <span>{t('legal.support')}</span>
              </span>
              <Icon name="chevronRight" size={18} strokeWidth={2.2} className={styles.moreChev} />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

/** «Télécharger le PDF»: a static file of `public/`, downloaded under the legacy file name. */
function PdfLink({ pdf }: { pdf: NonNullable<LegalDocument['pdf']> }) {
  return (
    <ButtonLink to={pdf.href} reloadDocument download={pdf.filename} variant="ghost" size="sm" className={styles.pdf}>
      <Icon name="arrowUp" size={16} strokeWidth={2.2} className={styles.pdfIcon} />
      {pdf.label}
    </ButtonLink>
  );
}

/** One document of the page: a card with its header (badge, h2, subtitle) when it has a title. */
function Part({ part, index }: { part: LegalPart; index: number }) {
  const titled = !!part.title;
  const key = part.id ?? `part-${index}`;
  // A titled part is a section of the page; an untitled one (privacy) is only the card around the sections.
  const Wrapper = titled ? 'section' : 'div';
  return (
    <Wrapper
      id={part.id}
      className={clsx(styles.doc, titled && styles.docTitled)}
      aria-labelledby={titled ? `${key}-t` : undefined}
    >
      {titled && (
        <header className={styles.docHead}>
          {part.badge && (
            <span className={styles.badge} aria-hidden="true">
              {part.badge}
            </span>
          )}
          <div className={styles.docHeadText}>
            <h2 id={`${key}-t`} tabIndex={-1} className={clsx('t-display', styles.docTitle)}>
              {part.title}
            </h2>
            {part.subtitle && <p>{part.subtitle}</p>}
          </div>
        </header>
      )}
      <div className={styles.docBody}>
        {part.sections.map((s, i) => (
          <Section key={s.id ?? i} section={s} fallbackId={`${key}-${i}`} level={titled ? 3 : 2} />
        ))}
      </div>
    </Wrapper>
  );
}

function Section({ section: s, fallbackId, level }: { section: LegalSection; fallbackId: string; level: 2 | 3 }) {
  const H = `h${level}` as const;
  const headingId = `${s.id ?? fallbackId}-t`;
  return (
    <section
      id={s.id}
      className={clsx(styles.section, s.key && styles.key)}
      aria-labelledby={s.title ? headingId : undefined}
    >
      {s.title && (
        <H id={headingId} tabIndex={-1} className={clsx('t-display', styles.h2, s.minor && styles.minor)}>
          {s.num && <span className={styles.num}>{s.num}</span>}
          {s.title}
        </H>
      )}
      <LegalBlocks blocks={s.blocks} level={level === 2 ? 3 : 4} />
    </section>
  );
}
