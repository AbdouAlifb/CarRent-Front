import clsx from 'clsx';
import type { MouseEvent, ReactNode } from 'react';
import { Link } from 'react-router';
import { Icon, Pill } from '@/design-system';
import { paths } from '@/app/paths';
import type { LegalSection } from '../data/legal';
import { PageHeader } from '@/components/layout/PageHeader';
import { scrollToSection } from './scrollToSection';
import { useActiveSection } from './useActiveSection';
import styles from './LegalPage.module.css';

interface LegalPageProps {
  eyebrow: string;
  /** h1 content, with the accent word in `<span className="t-serif">`. */
  title: ReactNode;
  lead: ReactNode;
  sections: readonly LegalSection[];
  /** The other legal document, linked at the end. */
  related: { label: string; text: string; to: string };
}

const num = (i: number) => String(i + 1).padStart(2, '0');

/**
 * Long-form legal layout: a sticky table of contents on desktop (anchor links, the section being read
 * highlighted via IntersectionObserver) and plain numbered sections. Section bodies are placeholders
 * until the final text is taken over from the current site.
 */
export function LegalPage({ eyebrow, title, lead, sections, related }: LegalPageProps) {
  const ids = sections.map((s) => s.id);
  const { active, select } = useActiveSection(ids);

  const go = (e: MouseEvent<HTMLAnchorElement>, id: string) => {
    if (scrollToSection(e, id)) select(id);
  };

  return (
    <div className="l-wrap m-page">
      <PageHeader eyebrow={eyebrow} title={title} lead={lead} />

      <div className={styles.layout}>
        <nav className={styles.toc} aria-label="Sommaire">
          <span className={clsx('t-label', styles.tocLabel)}>Sommaire</span>
          <ol className={styles.tocList}>
            {sections.map((s, i) => {
              const on = s.id === active;
              return (
                <li key={s.id}>
                  <a
                    href={`#${s.id}`}
                    className={clsx(styles.tocLink, on && styles.on)}
                    aria-current={on ? 'location' : undefined}
                    onClick={(e) => go(e, s.id)}
                  >
                    <span className={styles.tocNum}>{num(i)}</span>
                    <span>{s.title}</span>
                  </a>
                </li>
              );
            })}
          </ol>
        </nav>

        <div className={styles.main}>
          <article className={styles.doc}>
            {sections.map((s, i) => (
              <section key={s.id} id={s.id} aria-labelledby={`${s.id}-t`} className={styles.section}>
                <h2 id={`${s.id}-t`} tabIndex={-1} className={clsx('t-display', styles.h2)}>
                  <span className={styles.num}>{num(i)}</span>
                  {s.title}
                </h2>
                <div className={styles.placeholder}>
                  <Pill tone="warn">
                    <Icon name="info" size={13} strokeWidth={2.4} />
                    Texte à fournir par Cardnd
                  </Pill>
                  <p>{s.covers}</p>
                </div>
              </section>
            ))}
          </article>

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
                <b>{'Une question sur ce texte ?'}</b>
                <span>{'Notre assistance vous répond 24 h/24, 7 j/7.'}</span>
              </span>
              <Icon name="chevronRight" size={18} strokeWidth={2.2} className={styles.moreChev} />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
