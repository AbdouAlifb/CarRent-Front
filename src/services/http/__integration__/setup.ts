/**
 * Shared set-up of the API integration tests (`npm run test:api`): they run in Node against the
 * LOCAL backend only, with an in-memory localStorage / sessionStorage standing in for the browser.
 */
import { createHttpApi } from '../createHttpApi';
import type { Api } from '../../api';

export const LOCAL_API_URL = (process.env.LOCAL_API_URL ?? '').replace(/\/$/, '');

const LOCAL = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);
/** Never anything but a local backend (the production API must never be called from tests). */
export function assertLocal(url: string) {
  if (!url) return;
  const host = new URL(url).hostname;
  if (!LOCAL.has(host)) throw new Error(`LOCAL_API_URL must point at localhost, got ${host}`);
}

class MemoryStorage {
  private map = new Map<string, string>();
  getItem(k: string) {
    return this.map.get(k) ?? null;
  }
  setItem(k: string, v: string) {
    this.map.set(k, String(v));
  }
  removeItem(k: string) {
    this.map.delete(k);
  }
  clear() {
    this.map.clear();
  }
}

/** One storage per test file (like one browser tab): every Api instance of the file shares it. */
export function installBrowserStorage() {
  const g = globalThis as unknown as { window?: unknown; localStorage?: MemoryStorage; sessionStorage?: MemoryStorage };
  if (g.localStorage instanceof MemoryStorage) return;
  g.localStorage = new MemoryStorage();
  g.sessionStorage = new MemoryStorage();
  g.window = globalThis;
}

export function makeApi(): Api {
  assertLocal(LOCAL_API_URL);
  installBrowserStorage();
  return createHttpApi({ baseUrl: LOCAL_API_URL, activitiesEnabled: true, timeoutMs: 30_000 });
}

export const CLIENT = { email: 'client@cardnd.test', password: 'Client12345' };

/** `yyyy-MM-dd`, n days from today (local calendar). */
export function dayFromToday(n: number): string {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() + n);
  const p = (x: number) => String(x).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** Runs `fn` signed out (the stored session is put back afterwards). */
export async function asGuest<T>(fn: () => Promise<T>): Promise<T> {
  const token = localStorage.getItem('jwt_token');
  const client = localStorage.getItem('auth_client');
  localStorage.removeItem('jwt_token');
  localStorage.removeItem('auth_client');
  try {
    return await fn();
  } finally {
    if (token) localStorage.setItem('jwt_token', token);
    if (client) localStorage.setItem('auth_client', client);
  }
}

/** The value, or a test failure naming what was missing. */
export function must<T>(value: T | null | undefined, what = 'value'): T {
  if (value === null || value === undefined) throw new Error(`missing ${what}`);
  return value;
}
