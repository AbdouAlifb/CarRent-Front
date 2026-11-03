import clsx from 'clsx';
import { ButtonLink, Icon } from '@/design-system';
import { ns, useT } from '@/i18n';
import { mailUrl, SUPPORT, telUrl, whatsappUrl } from '@/lib/support';
import styles from './SupportLinks.module.css';

export type SupportChannel = 'phone' | 'whatsapp' | 'email';

interface SupportLinksProps {
  /** Pre-filled WhatsApp message (e.g. with the booking reference). */
  whatsappText?: string;
  channels?: readonly SupportChannel[];
  className?: string;
}

const ALL: readonly SupportChannel[] = ['phone', 'whatsapp', 'email'];

/**
 * The support's phone, WhatsApp and e-mail (Decision 27, `lib/support`) as small ghost buttons:
 * the vehicle confirmation and the experience success page.
 */
export function SupportLinks({ whatsappText, channels = ALL, className }: SupportLinksProps) {
  const t = useT(ns.components);
  return (
    <ul className={clsx(styles.links, className)} aria-label={t('support.label')}>
      {channels.map((c) => (
        <li key={c}>
          {c === 'phone' && (
            <ButtonLink
              to={telUrl()}
              variant="ghost"
              size="sm"
              aria-label={t('support.call', { phone: SUPPORT.phoneDisplay })}
            >
              <Icon name="headset" size={17} strokeWidth={1.9} />
              {SUPPORT.phoneDisplay}
            </ButtonLink>
          )}
          {c === 'whatsapp' && (
            <ButtonLink
              to={whatsappUrl(whatsappText)}
              target="_blank"
              rel="noopener noreferrer"
              variant="ghost"
              size="sm"
            >
              <Icon name="chat" size={17} strokeWidth={1.9} />
              WhatsApp
            </ButtonLink>
          )}
          {c === 'email' && (
            <ButtonLink
              to={mailUrl()}
              variant="ghost"
              size="sm"
              aria-label={t('support.emailTo', { email: SUPPORT.email })}
            >
              <Icon name="mail" size={17} strokeWidth={1.9} />
              {t('support.email')}
            </ButtonLink>
          )}
        </li>
      ))}
    </ul>
  );
}
