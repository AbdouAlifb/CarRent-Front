import clsx from 'clsx';
import type { ReactNode } from 'react';
import heroRoute from '@/assets/images/hero-route.jpg';
import { Icon, Pill } from '@/design-system';
import { ns, useT } from '@/i18n';
import { today } from '@/lib/clock';
import { messages } from '../i18n';
import styles from './AuthLayout.module.css';

/** Split auth layout (`.auth`): brand visual on the left (hidden ≤ 899 px), the card on the right. */
export function AuthLayout({ children }: { children: ReactNode }) {
  const t = useT(messages);
  const ts = useT(ns.shell);
  return (
    <div className={clsx('m-page', styles.auth)}>
      <div className={styles.vis}>
        <img src={heroRoute} alt="" />
        <span className={styles.shade} />
        <div className={styles.in}>
          <Pill tone="lime" className={styles.brand}>
            Cardnd
          </Pill>
          <p className={clsx('t-display', styles.claim)}>
            {t.rich('layout.claim', { serif: (chunks) => <span className="t-serif">{chunks}</span> })}
          </p>
          <ul className={styles.ticks}>
            <li>
              <Icon name="shieldCheck" size={18} strokeWidth={1.9} />
              {t('layout.agencies')}
            </li>
            <li>
              <Icon name="lock" size={18} strokeWidth={1.9} />
              {t('layout.card')}
            </li>
            <li>
              <Icon name="qr" size={18} strokeWidth={1.9} />
              {t('layout.voucher')}
            </li>
          </ul>
        </div>
      </div>
      <div className={styles.f}>
        <div className={styles.card}>
          {children}
          <p className={clsx('t-small t-muted', styles.copy)}>
            {ts.rich('footer.copyright', { year: today().getFullYear() })}
          </p>
        </div>
      </div>
    </div>
  );
}
