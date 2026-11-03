import clsx from 'clsx';
import type { ButtonHTMLAttributes, ReactNode } from 'react';
import styles from './OptionCard.module.css';

export interface OptionCardProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  selected: boolean;
  size?: 'md' | 'sm';
  children: ReactNode;
}

/** Radio card with a dot (`.opt`). Put several in a container with role="radiogroup". */
export function OptionCard({ selected, size = 'md', className, children, type = 'button', ...rest }: OptionCardProps) {
  return (
    <button
      type={type}
      role="radio"
      aria-checked={selected}
      className={clsx(styles.opt, size === 'sm' && styles.sm, selected && styles.on, className)}
      {...rest}
    >
      <span className={styles.dot} aria-hidden="true" />
      {children}
    </button>
  );
}
