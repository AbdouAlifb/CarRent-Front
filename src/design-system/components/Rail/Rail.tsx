import clsx from 'clsx';
import type { HTMLAttributes } from 'react';
import styles from './Rail.module.css';

/** Horizontal scroll-snap list (`.rail`). Children get `scroll-snap-align: start`. */
export function Rail({ className, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return <div className={clsx(styles.rail, className)} {...rest} />;
}
