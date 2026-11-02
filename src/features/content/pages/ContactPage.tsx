import clsx from 'clsx';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { ButtonLink, Icon, Pill, type IconName } from '@/design-system';
import { paths } from '@/app/paths';
import { ns, useT } from '@/i18n';
import { mailUrl, SUPPORT, telUrl, whatsappUrl } from '@/lib/support';
import { ContactForm } from '../components/ContactForm';
import { PageHeader } from '@/components/layout/PageHeader';
import { Seo } from '@/components/seo/Seo';
import { messages } from '../i18n';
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
  const t = useT(messages);
  const tcomp = useT(ns.components);
  const channels: Channel[] = [
    {
      icon: 'chat',
      title: t('contact.chat.title'),
      text: t('contact.chat.text'),
      badge: t('contact.allDay'),
      action: (
        <ButtonLink to={paths.messages} size="sm">
          {t('contact.chat.action')}
          <Icon name="arrowRight" size={16} strokeWidth={2.2} />
        </ButtonLink>
      ),
    },
    {
      icon: 'headset',
      title: t('contact.phone.title'),
      text: t('contact.phone.text'),
      badge: t('contact.phone.badge'),
      action: (
        <ButtonLink
          to={telUrl()}
          variant="ghost"
          size="sm"
          aria-label={tcomp('support.call', { phone: SUPPORT.phoneDisplay })}
        >
          {SUPPORT.phoneDisplay}
        </ButtonLink>
      ),
    },
    {
      icon: 'chat',
      title: t('contact.whatsapp.title'),
      text: t('contact.whatsapp.text'),
      badge: t('contact.allDay'),
      action: (
        <ButtonLink to={whatsappUrl()} target="_blank" rel="noopener noreferrer" variant="ghost" size="sm">
          {t('contact.whatsapp.action')}
          <Icon name="arrowRight" size={16} strokeWidth={2.2} />
        </ButtonLink>
      ),
    },
    {
      icon: 'mail',
      title: t('contact.email.title'),
      text: t('contact.email.text'),
      badge: t('contact.email.badge'),
      action: (
        <ButtonLink to={mailUrl()} variant="ghost" size="sm">
          {SUPPORT.email}
        </ButtonLink>
      ),
    },
  ];

  return (
    <div className="l-wrap m-page">
      <Seo title={t('contact.seoTitle')} description={t('contact.seoDescription')} path={paths.contact} />
      <PageHeader
        eyebrow={t('contact.eyebrow')}
        title={t.rich('contact.title', { serif: (chunks) => <span className="t-serif">{chunks}</span> })}
        lead={t('contact.lead')}
      />

      <section aria-labelledby="contact-channels">
        <h2 id="contact-channels" className="u-visually-hidden">
          {t('contact.channels')}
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
            <span className="t-eyebrow">{t('contact.form.eyebrow')}</span>
            <h2 id="contact-form" className="t-display t-h2">
              {t.rich('contact.form.title', { serif: (chunks) => <span className="t-serif">{chunks}</span> })}
            </h2>
            <p className={clsx('t-lead', styles.panelLead)}>{t('contact.form.lead')}</p>

            <div className={styles.hours}>
              <span className={styles.hoursIcon}>
                <Icon name="clock" size={20} />
              </span>
              <div>
                <b>{t('contact.hours.title')}</b>
                <dl className={styles.hoursList}>
                  <div>
                    <dt>{t('contact.hours.week')}</dt>
                    <dd>{t('contact.hours.allDay')}</dd>
                  </div>
                  <div>
                    <dt>{t('contact.hours.holidays')}</dt>
                    <dd>{t('contact.hours.allDay')}</dd>
                  </div>
                </dl>
              </div>
            </div>

            <Link to={paths.faq} className={styles.faqLink}>
              <Icon name="info" size={18} />
              <span>{t.rich('contact.faqLink', { b: (chunks) => <b>{chunks}</b> })}</span>
              <Icon name="chevronRight" size={16} strokeWidth={2.2} className={styles.faqChev} />
            </Link>
          </div>
          <ContactForm />
        </div>
      </section>
    </div>
  );
}
