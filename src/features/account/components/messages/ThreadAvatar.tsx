import clsx from 'clsx';
import type { Thread } from '@/services/domain';
import styles from './ThreadAvatar.module.css';

/** Square avatar of a conversation (`.av2`): forest for the support, lime for an agency. */
export function ThreadAvatar({
  thread,
  small,
  className,
}: {
  thread: Pick<Thread, 'kind' | 'initials'>;
  small?: boolean;
  className?: string;
}) {
  return (
    <span
      className={clsx(
        styles.av,
        thread.kind === 'agency' ? styles.agency : styles.support,
        small && styles.small,
        className,
      )}
      aria-hidden="true"
    >
      {thread.initials}
    </span>
  );
}
