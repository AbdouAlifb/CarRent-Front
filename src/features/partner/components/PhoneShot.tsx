import clsx from 'clsx';
import styles from './PhoneShot.module.css';

interface PhoneShotProps {
  src: string;
  alt: string;
  width: number;
  height: number;
  className?: string;
  /** Above the fold: load at once instead of lazily. */
  priority?: boolean;
}

/** A screenshot of the app in a simple phone frame. */
export function PhoneShot({ src, alt, width, height, className, priority }: PhoneShotProps) {
  return (
    <figure className={clsx(styles.phone, className)}>
      <img
        src={src}
        alt={alt}
        width={width}
        height={height}
        loading={priority ? 'eager' : 'lazy'}
        decoding="async"
      />
    </figure>
  );
}
