import clsx from 'clsx';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { Icon } from '@/design-system';
import { useT } from '@/i18n';
import { messages } from '../i18n';
import styles from './Landing.module.css';

/** A titled section of a landing page. */
export function LandingSection({
  title,
  aside,
  children,
}: {
  title: ReactNode;
  aside?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className={styles.section}>
      <div className={styles.sectionHead}>
        <h2 className={clsx('t-display', styles.h2)}>{title}</h2>
        {aside}
      </div>
      {children}
    </section>
  );
}

/** The city texts, one card per heading. */
export function LandingCopy({ blocks }: { blocks: { title: string; text: string }[] }) {
  return (
    <section className={clsx(styles.section, styles.copy)}>
      {blocks.map((b) => (
        <article key={b.title}>
          <h2 className="t-display">{b.title}</h2>
          <p>{b.text}</p>
        </article>
      ))}
    </section>
  );
}

/** Visible questions and answers (native <details>, readable without JavaScript; no FAQPage markup, Decision 110). */
export function LandingFaq({ items }: { items: { q: string; a: string }[] }) {
  const t = useT(messages);
  return (
    <LandingSection title={t('faq.title')}>
      <div className={styles.faq}>
        {items.map((it) => (
          <details key={it.q}>
            <summary>
              {it.q}
              <Icon name="chevronRight" size={18} strokeWidth={2.2} />
            </summary>
            <p>{it.a}</p>
          </details>
        ))}
      </div>
    </LandingSection>
  );
}

/** Crawlable links to related pages. */
export function LandingLinks({ title, links }: { title: string; links: { to: string; label: string }[] }) {
  return (
    <LandingSection title={title}>
      <nav className={styles.links} aria-label={title}>
        {links.map((l) => (
          <Link key={l.to} to={l.to}>
            {l.label}
            <Icon name="arrowRight" size={16} strokeWidth={2.2} />
          </Link>
        ))}
      </nav>
    </LandingSection>
  );
}
