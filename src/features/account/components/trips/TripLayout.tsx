import clsx from 'clsx';
import type { ReactNode } from 'react';
import styles from './TripLayout.module.css';

interface TripLayoutProps {
  image?: string;
  alt?: string;
  /** `cutout`: vehicle PNG on the soft stage; `photo`: full-bleed photo. */
  look: 'cutout' | 'photo';
  /** Replaces the image (loading skeleton). */
  media?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
}

/** Trip / cart card (`.trip`): thumbnail, details, actions. Three columns on desktop, stacked on mobile. */
export function TripLayout({ image, alt = '', look, media, actions, children }: TripLayoutProps) {
  return (
    <article className={styles.trip}>
      <span className={clsx(styles.thumb, look === 'photo' && styles.photo)}>
        {media ?? <img src={image} alt={alt} />}
      </span>
      <div className={styles.body}>{children}</div>
      {actions && <div className={styles.actions}>{actions}</div>}
    </article>
  );
}

export function TripTitle({ children }: { children: ReactNode }) {
  return <h3 className={styles.title}>{children}</h3>;
}

export function TripLine({ children }: { children: ReactNode }) {
  return <p className={styles.line}>{children}</p>;
}
