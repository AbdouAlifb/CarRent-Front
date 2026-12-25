import clsx from 'clsx';
import { useId, type HTMLAttributes, type ReactNode } from 'react';
import styles from './CheckoutSection.module.css';

/** White bordered panel (`.cs`) used by the checkout and confirmation pages. */
export function Panel({ className, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return <div className={clsx(styles.cs, className)} {...rest} />;
}

/** A numbered checkout step, flat under a rule (Decision 130): «1 Votre trajet», «2 Conducteur principal», «3 Paiement». */
export function CheckoutSection({
  n,
  title,
  children,
  className,
}: {
  n: number;
  title: string;
  children: ReactNode;
  className?: string;
}) {
  const id = useId();
  return (
    <section className={clsx(styles.step, className)} aria-labelledby={id}>
      <div className={styles.head}>
        <span className={styles.n} aria-hidden="true">
          {n}
        </span>
        <h2 id={id} className="t-display">
          {title}
        </h2>
      </div>
      {children}
    </section>
  );
}
