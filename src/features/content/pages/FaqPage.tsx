import clsx from 'clsx';
import { useState } from 'react';
import { Link } from 'react-router';
import { Alert, ButtonLink, Icon, type IconName } from '@/design-system';
import { paths } from '@/app/paths';
import { FaqAccordion } from '../components/FaqAccordion';
import { PageHeader } from '@/components/layout/PageHeader';
import { scrollToSection } from '../components/scrollToSection';
import { useContent } from '../data';
import { Seo } from '@/components/seo/Seo';
import styles from './FaqPage.module.css';

/** Icon of each FAQ group (the content modules carry text only). */
const GROUP_ICON: Record<string, IconName> = { reservation: 'calendar', conditions: 'idCard' };
const iconOf = (id: string): IconName => GROUP_ICON[id] ?? 'info';

export default function FaqPage() {
  const { faq } = useContent();
  const groups = faq.groups;
  // One answer open at a time across the whole page.
  const [openId, setOpenId] = useState<string | null>(groups[0]?.items[0]?.id ?? null);
  const toggle = (id: string) => setOpenId((current) => (current === id ? null : id));

  return (
    <div className="l-wrap m-page">
      <Seo
        title="Questions fréquentes"
        description="Réservation, paiement, documents, livraison, annulation : les réponses aux questions fréquentes sur la location avec Cardnd au Maroc."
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
        eyebrow="Aide"
        title={
          <>
            Questions <span className="t-serif">fréquentes.</span>
          </>
        }
        lead={faq.lead}
      />

      {/* Mobile: the topics as a chip row above the questions. */}
      <nav aria-label="Rubriques" className={styles.jump}>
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
            Ces réponses sont données à titre général. Les conditions précises d’une location (remboursement, caution,
            kilométrage, livraison…) sont celles affichées sur la page du véhicule et dans nos{' '}
            <Link to={paths.terms} className={styles.noteLink}>
              conditions générales
            </Link>
            .
          </Alert>
        </div>

        <aside className={styles.aside}>
          <nav aria-label="Rubriques" className={styles.topics}>
            <span className={clsx('t-label', styles.topicsLabel)}>Rubriques</span>
            {groups.map((g) => (
              <a key={g.id} href={`#${g.id}`} className={styles.topic} onClick={(e) => scrollToSection(e, g.id)}>
                <span className={styles.topicIcon}>
                  <Icon name={iconOf(g.id)} size={18} />
                </span>
                <span className={styles.topicText}>
                  <b>{g.title}</b>
                  <small>{g.items.length} questions</small>
                </span>
                <Icon name="chevronRight" size={16} strokeWidth={2.2} className={styles.topicChev} />
              </a>
            ))}
          </nav>

          <div className={styles.help}>
            <span className={styles.helpIcon}>
              <Icon name="headset" size={22} />
            </span>
            <span className={clsx('t-eyebrow', styles.helpEyebrow)}>Assistance 24/7</span>
            <h2 className={clsx('t-display', styles.helpTitle)}>{'Vous ne trouvez pas votre réponse ?'}</h2>
            <p className={styles.helpText}>
              Notre équipe répond à toute heure, par le chat de l’application et sur WhatsApp.
            </p>
            <div className={styles.helpActions}>
              <ButtonLink to={paths.messages} variant="lime" block>
                <Icon name="chat" size={18} strokeWidth={2} />
                Écrire à l’assistance
              </ButtonLink>
              <ButtonLink to={paths.contact} block className={styles.helpGhost}>
                Autres moyens de contact
              </ButtonLink>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
