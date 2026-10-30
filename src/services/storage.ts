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
