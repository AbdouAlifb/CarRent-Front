import clsx from 'clsx';
import type { HTMLAttributes } from 'react';
import styles from './Card.module.css';

/** 28 px radius surface (`.card`). */
export function Card({ className, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return <div className={clsx(styles.card, className)} {...rest} />;
}
