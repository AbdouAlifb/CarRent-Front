/**
 * Google Identity Services (P7): loads `https://accounts.google.com/gsi/client` once and hands the
 * ID token (`credential`) of the «Continuer avec Google» button to whichever button is mounted.
 * The backend verifies that token (`POST /api/client/auth/google`, audience = REACT_APP_GOOGLE_CLIENT_ID).
 */

export interface GoogleCredentialResponse {
  credential?: string;
}

export interface GoogleIdApi {
  initialize(config: {
    client_id: string;
    callback: (response: GoogleCredentialResponse) => void;
    ux_mode?: 'popup' | 'redirect';
    auto_select?: boolean;
    cancel_on_tap_outside?: boolean;
    itp_support?: boolean;
  }): void;
  renderButton(parent: HTMLElement, options: Record<string, unknown>): void;
}

declare global {
  interface Window {
    google?: { accounts?: { id?: GoogleIdApi } };
  }
}

export const GSI_SCRIPT = 'https://accounts.google.com/gsi/client';
const LOAD_TIMEOUT_MS = 10_000;

/** The build's OAuth client id (DigitalOcean variable of the current site). */
export const googleClientId = (): string => (import.meta.env.REACT_APP_GOOGLE_CLIENT_ID ?? '').trim();

let loading: Promise<GoogleIdApi> | null = null;

/** Resolves with `google.accounts.id` (script injected once); rejects when blocked or offline. */
export function loadGoogleIdentity(): Promise<GoogleIdApi> {
  const ready = window.google?.accounts?.id;
  if (ready) return Promise.resolve(ready);
  if (loading) return loading;
  loading = new Promise<GoogleIdApi>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = GSI_SCRIPT;
    script.async = true;
    script.defer = true;
    const timer = window.setTimeout(() => reject(new Error('gsi timeout')), LOAD_TIMEOUT_MS);
    script.onload = () => {
      window.clearTimeout(timer);
      const id = window.google?.accounts?.id;
      if (id) resolve(id);
      else reject(new Error('gsi missing'));
    };
    script.onerror = () => {
      window.clearTimeout(timer);
      reject(new Error('gsi blocked'));
    };
    document.head.appendChild(script);
  });
  // A failed load can be retried on the next mount.
  loading.catch(() => {
    loading = null;
  });
  return loading;
}

let initialisedFor: string | null = null;
let handler: ((credential: string) => void) | null = null;

/**
 * Routes the credential to `onCredential` while the caller is mounted (the last mounted button wins:
 * a sign-in sheet over a page). Returns the release function.
 */
export function routeCredential(
  id: GoogleIdApi,
  clientId: string,
  onCredential: (credential: string) => void,
): () => void {
  if (initialisedFor !== clientId) {
    id.initialize({
      client_id: clientId,
      callback: (r) => {
        if (r.credential) handler?.(r.credential);
      },
      ux_mode: 'popup',
      auto_select: false,
      cancel_on_tap_outside: true,
      itp_support: true,
    });
    initialisedFor = clientId;
  }
  handler = onCredential;
  return () => {
    if (handler === onCredential) handler = null;
  };
}
