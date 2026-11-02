import clsx from 'clsx';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { ButtonLink, Icon, Pill, type IconName } from '@/design-system';
import { paths } from '@/app/paths';
import { mailUrl, SUPPORT, telUrl, whatsappUrl } from '@/lib/support';
import { ContactForm } from '../components/ContactForm';
import { PageHeader } from '@/components/layout/PageHeader';
import { Seo } from '@/components/seo/Seo';
import styles from './ContactPage.module.css';

interface Channel {
  icon: IconName;
  title: string;
  text: string;
  badge?: string;
  action: ReactNode;
}

/**
 * «Contactez l’assistance»: chat, phone, WhatsApp and e-mail (Decision 27, `lib/support`), then the contact form
 * (`POST /api/send-email`). The phone and e-mail cards carry the legacy contact page's wording.
 */
export default function ContactPage() {
  const channels: Channel[] = [
    {
      icon: 'chat',
      title: 'Chat dans l’application',
      text: 'Écrivez-nous depuis Messages : vos échanges restent liés à votre compte et à vos réservations.',
      badge: '24 h/24',
      action: (
        <ButtonLink to={paths.messages} size="sm">
          Ouvrir le chat
          <Icon name="arrowRight" size={16} strokeWidth={2.2} />
        </ButtonLink>
      ),
    },
    {
      icon: 'headset',
      title: 'Assistance téléphonique',
      text: 'Appelez-nous pour une assistance urgente.',
      badge: 'Réponse rapide',
      action: (
        <ButtonLink to={telUrl()} variant="ghost" size="sm" aria-label={`Appeler le ${SUPPORT.phoneDisplay}`}>
          {SUPPORT.phoneDisplay}
        </ButtonLink>
      ),
    },
    {
      icon: 'chat',
      title: 'WhatsApp',
      text: 'Pratique en déplacement : écrivez-nous directement depuis votre téléphone.',
      badge: '24 h/24',
      action: (
        <ButtonLink to={whatsappUrl()} target="_blank" rel="noopener noreferrer" variant="ghost" size="sm">
          Ouvrir WhatsApp
          <Icon name="arrowRight" size={16} strokeWidth={2.2} />
        </ButtonLink>
      ),
    },
    {
      icon: 'mail',
      title: 'Assistance e-mail',
      text: 'Pour toute question ou suivi de dossier. Vous pouvez aussi utiliser le formulaire ci-dessous.',
      badge: 'Réponse sous 24h',
      action: (
        <ButtonLink to={mailUrl()} variant="ghost" size="sm">
          {SUPPORT.email}
        </ButtonLink>
      ),
    },
  ];

  return (
    <div className="l-wrap m-page">
      <Seo
        title="Contact et assistance"
        description="Une question sur une réservation, un paiement ou votre compte ? Écrivez au support Cardnd, disponible 7 jours sur 7."
        path={paths.contact}
      />
      <PageHeader
        eyebrow="Assistance · 24 h/24, 7 j/7"
        title={
          <>
            Contactez <span className="t-serif">l’assistance.</span>
          </>
        }
        lead="Une question sur une réservation, une livraison ou un changement d’horaire ? Notre équipe vous répond à toute heure, tous les jours."
      />

      <section aria-labelledby="contact-channels">
        <h2 id="contact-channels" className="u-visually-hidden">
          Nos canaux de contact
        </h2>
        <ul className={styles.channels}>
          {channels.map((c, i) => (
            <li key={c.title} className={clsx(styles.channel, 'm-rise', `m-d${i + 1}`)}>
              <div className={styles.channelTop}>
                <span className={styles.channelIcon}>
                  <Icon name={c.icon} size={22} />
                </span>
                {c.badge && (
                  <Pill tone="mint">
                    <Icon name="clock" size={13} strokeWidth={2.4} />
                    {c.badge}
                  </Pill>
                )}
              </div>
              <h3 className="t-display">{c.title}</h3>
              <p>{c.text}</p>
              <div className={styles.channelAction}>{c.action}</div>
            </li>
          ))}
        </ul>
      </section>

      <section className="l-section" aria-labelledby="contact-form">
        <div className={styles.panel}>
          <div className={styles.panelIntro}>
            <span className="t-eyebrow">Formulaire</span>
            <h2 id="contact-form" className="t-display t-h2">
              Écrivez-<span className="t-serif">nous.</span>
            </h2>
            <p className={clsx('t-lead', styles.panelLead)}>
              {'Décrivez votre demande : nous vous répondons par e-mail.'}
            </p>

            <div className={styles.hours}>
              <span className={styles.hoursIcon}>
                <Icon name="clock" size={20} />
              </span>
              <div>
                <b>Horaires de l’assistance</b>
                <dl className={styles.hoursList}>
                  <div>
                    <dt>Lundi – dimanche</dt>
                    <dd>{'24 h/24'}</dd>
                  </div>
                  <div>
                    <dt>Jours fériés</dt>
                    <dd>{'24 h/24'}</dd>
                  </div>
                </dl>
              </div>
            </div>

            <Link to={paths.faq} className={styles.faqLink}>
              <Icon name="info" size={18} />
              <span>
                Votre question est peut-être déjà dans les <b>questions fréquentes</b>.
              </span>
              <Icon name="chevronRight" size={16} strokeWidth={2.2} className={styles.faqChev} />
            </Link>
          </div>
          <ContactForm />
        </div>
      </section>
    </div>
  );
}
