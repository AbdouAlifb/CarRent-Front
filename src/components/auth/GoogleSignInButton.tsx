import { useEffect, useRef, useState } from 'react';
import { Icon } from '@/design-system';
import { ns, useT } from '@/i18n';
import { googleClientId, loadGoogleIdentity, routeCredential } from '@/services/googleIdentity';
import styles from './GoogleSignInButton.module.css';

interface Props {
  /**
   * Google's ID token, to pass to `useGoogleSignIn().mutate(credential, …)`. An empty string means
   * Google is not available here (no client id, script blocked): the sign-in answers with a French error.
   */
  onCredential: (credential: string) => void;
  /** The sign-in request is running. */
  loading?: boolean;
  /** Override of REACT_APP_GOOGLE_CLIENT_ID (tests). */
  clientId?: string;
}

type GisState = 'off' | 'loading' | 'ready' | 'failed';

/**
 * «Continuer avec Google» (P7, AU-05). With a client id, Google's own button (Google Identity Services)
 * replaces the mockup's: only Google's button hands out the ID token the backend verifies. Without one
 * (demo data, local builds) or while Google's script loads or is blocked, the mockup's button shows.
 * Used by the sign-in and sign-up pages and the vehicle page's sign-in sheet.
 */
export function GoogleSignInButton({ onCredential, loading, clientId = googleClientId() }: Props) {
  const t = useT(ns.components);
  const locale = t.locale;
  const slot = useRef<HTMLDivElement>(null);
  const latest = useRef(onCredential);
  const [state, setState] = useState<GisState>(clientId ? 'loading' : 'off');

  useEffect(() => {
    latest.current = onCredential;
  });

  useEffect(() => {
    if (!clientId) return;
    let alive = true;
    let release: (() => void) | undefined;
    loadGoogleIdentity()
      .then((gis) => {
        const el = slot.current;
        if (!alive || !el) return;
        release = routeCredential(gis, clientId, (credential) => latest.current(credential));
        const width = Math.round(Math.min(400, Math.max(200, el.parentElement?.clientWidth ?? 320)));
        gis.renderButton(el, {
          type: 'standard',
          theme: 'outline',
          size: 'large',
          text: 'continue_with',
          shape: 'pill',
          logo_alignment: 'center',
          locale,
          width,
        });
        setState('ready');
      })
      .catch(() => alive && setState('failed'));
    return () => {
      alive = false;
      release?.();
    };
  }, [clientId, locale]);

  const ready = state === 'ready';
  return (
    <div className={styles.wrap} aria-busy={loading || undefined}>
      <div ref={slot} className={styles.gis} hidden={!ready} data-testid="google-signin" />
      {!ready && (
        <button
          type="button"
          className={styles.gbtn}
          disabled={loading || state === 'loading'}
          aria-busy={loading || undefined}
          // Google not configured or unreachable: the sign-in explains it (empty credential).
          onClick={() => onCredential('')}
        >
          {loading ? (
            <Icon name="spinner" size={18} strokeWidth={2.4} className={styles.spin} />
          ) : (
            <span className={styles.g}>G</span>
          )}
          {t('google.continue')}
        </button>
      )}
      {ready && loading && (
        <span className={styles.busy} role="status">
          <Icon name="spinner" size={18} strokeWidth={2.4} className={styles.spin} />
          {t('google.busy')}
        </span>
      )}
    </div>
  );
}
