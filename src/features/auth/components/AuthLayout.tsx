import clsx from 'clsx';
import type { ReactNode } from 'react';
import heroRoute from '@/assets/images/hero-route.jpg';
import { Icon, Pill } from '@/design-system';
import { today } from '@/lib/clock';
import styles from './AuthLayout.module.css';

/** Split auth layout (`.auth`): brand visual on the left (hidden ≤ 899 px), the card on the right. */
export function AuthLayout({ children }: { children: ReactNode }) {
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
            Votre Maroc, <span className="t-serif">clés en main.</span>
          </p>
          <ul className={styles.ticks}>
            <li>
              <Icon name="shieldCheck" size={18} strokeWidth={1.9} />
              Agences vérifiées dans 20 villes
            </li>
            <li>
              <Icon name="lock" size={18} strokeWidth={1.9} />
              Carte débitée seulement à la confirmation
            </li>
            <li>
              <Icon name="qr" size={18} strokeWidth={1.9} />
              Bon QR + code PIN à l’agence
            </li>
          </ul>
        </div>
      </div>
      <div className={styles.f}>
        <div className={styles.card}>
          {children}
          <p className={clsx('t-small t-muted', styles.copy)}>
            © {today().getFullYear()} Cardnd · Agences vérifiées au Maroc
          </p>
        </div>
      </div>
    </div>
  );
}
