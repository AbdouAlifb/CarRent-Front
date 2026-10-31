import clsx from 'clsx';
import type { ReactNode } from 'react';
import { Icon } from '../Icon/Icon';
import styles from './Checkbox.module.css';

export interface CheckboxProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  /** Visible label; also the accessible name. */
  children: ReactNode;
  className?: string;
  id?: string;
}

/** 24 px checkbox with radius 8 (`.chk`) and its label (`.auth-chk`). */
export function Checkbox({ checked, onChange, children, className, id }: CheckboxProps) {
  return (
    <label className={clsx(styles.row, className)} htmlFor={id}>
      <input
        id={id}
        type="checkbox"
        className={styles.native}
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
      />
      <span className={clsx(styles.box, checked && styles.on)} aria-hidden="true">
        <Icon name="check" size={14} strokeWidth={3} />
      </span>
      <span className={styles.text}>{children}</span>
    </label>
  );
}
