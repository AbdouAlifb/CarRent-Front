import clsx from 'clsx';
import { forwardRef, useState, type ComponentProps, type ReactNode } from 'react';
import { Link } from 'react-router';
import { Icon, TextField, type IconName } from '@/design-system';
import { PASSWORD_RULES } from '../schemas';
import styles from './AuthParts.module.css';

/** «Bon retour *parmi nous.*» + the line under it. */
export function AuthHeading({ lead, accent, children }: { lead: string; accent: string; children?: ReactNode }) {
  return (
    <div className={styles.heading}>
      <h1 className="t-display">
        {lead} <span className="t-serif">{accent}</span>
      </h1>
      {children && <p className="t-muted">{children}</p>}
    </div>
  );
}

/** API error of an auth form (`.auth-err`). */
export function AuthError({ message }: { message: string }) {
  return (
    <div className={styles.err} role="alert">
      <Icon name="alert" size={18} strokeWidth={2} />
      <span>{message}</span>
    </div>
  );
}

/** «‹ Retour aux options» (`.back-l`). */
export function BackLink({ to, children, onClick }: { to?: string; children: ReactNode; onClick?: () => void }) {
  const content = (
    <>
      <Icon name="chevronLeft" size={16} strokeWidth={2.2} />
      {children}
    </>
  );
  return to ? (
    <Link to={to} className={styles.back}>
      {content}
    </Link>
  ) : (
    <button type="button" className={styles.back} onClick={onClick}>
      {content}
    </button>
  );
}

/** Centred line with a link (`.auth-foot`). */
export function AuthFoot({ text, to, cta }: { text: string; to: string; cta: string }) {
  return (
    <p className={styles.foot}>
      {text}{' '}
      <Link to={to} className={styles.link}>
        {cta}
      </Link>
    </p>
  );
}

/** «Continuer avec Google» (`.gbtn`). */
export function GoogleButton({ onClick, loading }: { onClick: () => void; loading?: boolean }) {
  return (
    <button type="button" className={styles.gbtn} onClick={onClick} disabled={loading} aria-busy={loading || undefined}>
      {loading ? (
        <Icon name="spinner" size={18} strokeWidth={2.4} className={styles.spin} />
      ) : (
        <span className={styles.g}>G</span>
      )}
      Continuer avec Google
    </button>
  );
}

export function OrDivider() {
  return <div className={styles.or}>ou</div>;
}

/** Password input with the show/hide toggle (`.pw`). */
export const PasswordField = forwardRef<
  HTMLInputElement,
  Omit<ComponentProps<typeof TextField>, 'type' | 'suffix' | 'ref'>
>(function PasswordField(props, ref) {
  const [shown, setShown] = useState(false);
  return (
    <TextField
      ref={ref}
      {...props}
      type={shown ? 'text' : 'password'}
      suffix={
        <button
          type="button"
          className={styles.eye}
          aria-label={shown ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
          aria-pressed={shown}
          onClick={() => setShown((s) => !s)}
        >
          <Icon name="eye" size={19} strokeWidth={1.9} />
        </button>
      }
    />
  );
});

/** Live checklist of the password rules (D5). */
export function PasswordRules({ value }: { value: string }) {
  return (
    <ul className={styles.rules} aria-label="Règles du mot de passe">
      {PASSWORD_RULES.map((r) => {
        const ok = r.test(value);
        return (
          <li key={r.id} className={clsx(ok && styles.ruleOk)}>
            <span className={styles.ruleDot} aria-hidden="true">
              <Icon name="check" size={10} strokeWidth={3.4} />
            </span>
            {r.label}
            <span className="u-visually-hidden">{ok ? ' : respecté' : ' : à respecter'}</span>
          </li>
        );
      })}
    </ul>
  );
}

/** «Vérifiez votre boîte mail» illustration (`.mailart`). */
export function MailArt({ icon = 'mail' }: { icon?: IconName }) {
  return (
    <span className={styles.mailart} aria-hidden="true">
      <Icon name={icon} size={34} strokeWidth={1.9} />
    </span>
  );
}
