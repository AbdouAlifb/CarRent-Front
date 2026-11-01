/**
 * The only place that touches browser storage. Every read and write is guarded:
 * storage can be missing (private mode) or full, and the app must keep working.
 */
const PREFIX = 'cardnd.';

export function readStored<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(PREFIX + key);
    return raw === null ? fallback : (JSON.parse(raw) as T);
  } catch {
    return fallback;
  }
}

export function writeStored<T>(key: string, value: T): void {
  try {
    window.localStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch {
    /* storage unavailable: the preference only lasts for this visit */
  }
}

/*
 * Raw keys, without the `cardnd.` prefix: the session of the current site lives under
 * `jwt_token` (raw string) and `auth_client` (JSON), see docs/legacy-audit/STORAGE.md L1/L2.
 * Keeping those exact keys keeps signed-in users of the old site signed in after the switch.
 */

export function readRaw(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function writeRaw(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    /* storage unavailable: the session only lasts for this visit */
  }
}

export function removeRaw(key: string): void {
  try {
    window.localStorage.removeItem(key);
  } catch {
    /* nothing to remove */
  }
}

/** Per-tab raw keys (sessionStorage, no prefix): legacy flags such as `rating_modal_shown_<clientId>` (S3). */
export function readRawSession(key: string): string | null {
  try {
    return window.sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

export function writeRawSession(key: string, value: string): void {
  try {
    window.sessionStorage.setItem(key, value);
  } catch {
    /* storage unavailable: the flag only lasts for this page */
  }
}

/** Per-tab values (sessionStorage, prefixed): e.g. the account id between «mot de passe oublié» and the reset. */
export function readSession<T>(key: string, fallback: T): T {
  try {
    const raw = window.sessionStorage.getItem(PREFIX + key);
    return raw === null ? fallback : (JSON.parse(raw) as T);
  } catch {
    return fallback;
  }
}

export function writeSession<T>(key: string, value: T): void {
  try {
    window.sessionStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch {
    /* storage unavailable */
  }
}
