/**
 * The signed-in client, stored under the current site's keys so a user signed in on the old site
 * stays signed in on the new one (docs/legacy-audit/STORAGE.md L1/L2):
 *   localStorage['jwt_token']   the raw JWT (not JSON)
 *   localStorage['auth_client'] the client object, JSON, login shape (`clientId`, `clientname`, …)
 * A token whose `exp` has passed counts as signed out (and is cleared, like the old site's boot).
 */
import { readRaw, removeRaw, writeRaw } from '../storage';

export const TOKEN_KEY = 'jwt_token';
export const CLIENT_KEY = 'auth_client';

export type StoredClient = Record<string, unknown> & { clientId?: string; _id?: string };

/** `exp` (seconds) of a JWT, or null when it has none / cannot be read. */
export function jwtExpiry(token: string): number | null {
  const part = token.split('.')[1];
  if (!part) return null;
  try {
    const b64 = part.replace(/-/g, '+').replace(/_/g, '/');
    const json = JSON.parse(atob(b64.padEnd(b64.length + ((4 - (b64.length % 4)) % 4), '='))) as { exp?: unknown };
    return typeof json.exp === 'number' ? json.exp : null;
  } catch {
    return null;
  }
}

export function isExpired(token: string, now = Date.now()): boolean {
  if (token.split('.').length !== 3) return true;
  const exp = jwtExpiry(token);
  return exp !== null && exp * 1000 <= now;
}

/** The stored token when present and not expired; an expired one is cleared. */
export function readToken(): string | null {
  const token = readRaw(TOKEN_KEY);
  if (!token) return null;
  if (isExpired(token)) {
    clearSession();
    return null;
  }
  return token;
}

export function readClient(): StoredClient | null {
  const raw = readRaw(CLIENT_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as unknown;
    return parsed && typeof parsed === 'object' ? (parsed as StoredClient) : null;
  } catch {
    return null;
  }
}

/**
 * Stores the session. The client is merged over the previous one with both identity keys kept equal
 * (`clientId` and `_id`), as the old site's `mergeClient` did; `clientName` (register response)
 * is normalised to `clientname` (login response).
 */
export function saveSession(token: string | null, client: Record<string, unknown> | null): void {
  if (token) writeRaw(TOKEN_KEY, token);
  if (client) {
    const prev = readClient() ?? {};
    const { clientName, ...rest } = client;
    const merged: StoredClient = { ...prev, ...rest };
    if (clientName !== undefined && rest.clientname === undefined) merged.clientname = clientName;
    const id = String(merged.clientId ?? merged._id ?? '');
    if (id) {
      merged.clientId = id;
      merged._id = id;
    }
    writeRaw(CLIENT_KEY, JSON.stringify(merged));
  }
}

export function clearSession(): void {
  removeRaw(TOKEN_KEY);
  removeRaw(CLIENT_KEY);
}
