import clsx from 'clsx';
import type { HTMLAttributes } from 'react';
import { Icon, type IconName } from '../Icon/Icon';
import styles from './Alert.module.css';

export type AlertTone = 'error' | 'warn' | 'ok';

const ICON: Record<AlertTone, IconName> = { error: 'alert', warn: 'alert', ok: 'info' };

/** Inline message (`.alert`). Errors are announced (role=alert). */
export function Alert({
  tone = 'warn',
  icon,
  className,
  children,
  ...rest
}: HTMLAttributes<HTMLDivElement> & { tone?: AlertTone; icon?: IconName }) {
  return (
    <div role={tone === 'error' ? 'alert' : 'status'} className={clsx(styles.alert, styles[tone], className)} {...rest}>
      <Icon name={icon ?? ICON[tone]} size={18} strokeWidth={2} className={styles.icon} />
      <div className={styles.body}>{children}</div>
    </div>
  );
}
