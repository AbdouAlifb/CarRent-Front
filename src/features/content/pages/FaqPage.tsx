import clsx from 'clsx';
import { useState } from 'react';
import { Link } from 'react-router';
import { Alert, ButtonLink, Icon, type IconName } from '@/design-system';
import { useT } from '@/i18n';
import { paths } from '@/app/paths';
import { FaqAccordion } from '../components/FaqAccordion';
import { PageHeader } from '@/components/layout/PageHeader';
import { scrollToSection } from '../components/scrollToSection';
import { useContent } from '../data';
import { Seo } from '@/components/seo/Seo';
import { messages } from '../i18n';
import styles from './FaqPage.module.css';

/** Icon of each FAQ group (the content modules carry text only). */
const GROUP_ICON: Record<string, IconName> = { reservation: 'calendar', conditions: 'idCard' };
const iconOf = (id: string): IconName => GROUP_ICON[id] ?? 'info';

export default function FaqPage() {
  const t = useT(messages);
  const { faq } = useContent();
  const groups = faq.groups;
  // One answer open at a time across the whole page.
  const [openId, setOpenId] = useState<string | null>(groups[0]?.items[0]?.id ?? null);
  const toggle = (id: string) => setOpenId((current) => (current === id ? null : id));

  return (
    <div className="l-wrap m-page">
      <Seo
        title={t('faq.seoTitle')}
        description={t('faq.seoDescription')}
        path={paths.faq}
        jsonLd={{
          '@context': 'https://schema.org',
          '@type': 'FAQPage',
          mainEntity: groups.flatMap((g) =>
            g.items.map((it) => ({
              '@type': 'Question',
              name: it.q,
              acceptedAnswer: { '@type': 'Answer', text: it.a },
            })),
          ),
        }}
      />
      <PageHeader
        eyebrow={t('faq.eyebrow')}
        title={t.rich('faq.title', { serif: (chunks) => <span className="t-serif">{chunks}</span> })}
        lead={faq.lead}
      />

      {/* Mobile: the topics as a chip row above the questions. */}
      <nav aria-label={t('faq.topics')} className={styles.jump}>
        {groups.map((g) => (
          <a key={g.id} href={`#${g.id}`} className={styles.jumpLink} onClick={(e) => scrollToSection(e, g.id)}>
            <Icon name={iconOf(g.id)} size={16} />
            {g.title}
          </a>
        ))}
      </nav>

      <div className={styles.layout}>
        <div className={styles.groups}>
          {groups.map((g) => (
            <section key={g.id} id={g.id} aria-labelledby={`${g.id}-t`} className={styles.group}>
              <h2 id={`${g.id}-t`} tabIndex={-1} className={clsx('t-display', styles.groupTitle)}>
                <span className={styles.groupIcon}>
                  <Icon name={iconOf(g.id)} size={20} />
                </span>
                {g.title}
              </h2>
              <FaqAccordion items={g.items} openId={openId} onToggle={toggle} />
            </section>
          ))}

          <Alert tone="ok" icon="info" className={styles.note}>
            {t.rich('faq.note', {
              terms: (chunks) => (
                <Link to={paths.terms} className={styles.noteLink}>
                  {chunks}
                </Link>
              ),
            })}
          </Alert>
        </div>

        <aside className={styles.aside}>
          <nav aria-label={t('faq.topics')} className={styles.topics}>
            <span className={clsx('t-label', styles.topicsLabel)}>{t('faq.topics')}</span>
            {groups.map((g) => (
              <a key={g.id} href={`#${g.id}`} className={styles.topic} onClick={(e) => scrollToSection(e, g.id)}>
                <span className={styles.topicIcon}>
                  <Icon name={iconOf(g.id)} size={18} />
                </span>
                <span className={styles.topicText}>
                  <b>{g.title}</b>
                  <small>{t.rich('faq.count', { count: g.items.length })}</small>
                </span>
                <Icon name="chevronRight" size={16} strokeWidth={2.2} className={styles.topicChev} />
              </a>
            ))}
          </nav>

          <div className={styles.help}>
            <span className={styles.helpIcon}>
              <Icon name="headset" size={22} />
            </span>
            <span className={clsx('t-eyebrow', styles.helpEyebrow)}>{t('faq.help.eyebrow')}</span>
            <h2 className={clsx('t-display', styles.helpTitle)}>{t('faq.help.title')}</h2>
            <p className={styles.helpText}>{t('faq.help.text')}</p>
            <div className={styles.helpActions}>
              <ButtonLink to={paths.messages} variant="lime" block>
                <Icon name="chat" size={18} strokeWidth={2} />
                {t('form.label')}
              </ButtonLink>
              <ButtonLink to={paths.contact} block className={styles.helpGhost}>
                {t('faq.help.other')}
              </ButtonLink>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
