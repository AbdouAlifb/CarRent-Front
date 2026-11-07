import { readRawSession, writeRawSession } from '@/services/storage';

/** Per-tab time of the last reload made here (sessionStorage, epoch ms). */
export const PRELOAD_RELOAD_KEY = 'cardnd.preloadReload';
/** Within this delay of a reload, a new failure is not reloaded again (no loop when the files are really gone). */
export const PRELOAD_RELOAD_GUARD_MS = 60_000;

/**
 * Chunks that are not a page's code and handle their own failure: the live chat client (`socket.io-client`, named
 * `chat-client` by `vite.config.ts`; without it the messages keep polling). Reloading for them would throw away the
 * page the visitor is on.
 */
const NOT_A_PAGE = /\/assets\/chat-client-[\w-]+\.js/;

/** Pure: reload for a failure at `now`, given the time of the last reload (`null`: never in this tab). */
export function shouldReload(lastReload: string | null, now: number): boolean {
  const at = Number.parseInt(lastReload ?? '', 10);
  return !Number.isFinite(at) || now - at > PRELOAD_RELOAD_GUARD_MS;
}

/** Pure: is the failure (`vite:preloadError`'s payload) about a page's code, the only kind a reload fixes? */
export function isPageChunkFailure(payload: unknown): boolean {
  const message = payload instanceof Error ? payload.message : String(payload ?? '');
  return !NOT_A_PAGE.test(message);
}

/**
 * A page's code chunk failed to load (`vite:preloadError`): usually a page (or a cached prerendered HTML) from the
 * previous deploy asking for files the new deploy replaced. The page is reloaded once to get the current files; a
 * second failure within a minute is left to the router's error screen. The reload happens only when this tab can
 * remember it (the time written to sessionStorage reads back): with storage blocked, a file that is really gone would
 * otherwise reload the page forever. Chunks that are not a page's code (`NOT_A_PAGE`) are left to their own fallback.
 */
export function installPreloadRecovery(): void {
  window.addEventListener('vite:preloadError', (event) => {
    if (!isPageChunkFailure(event.payload)) return;
    const now = Date.now();
    if (!shouldReload(readRawSession(PRELOAD_RELOAD_KEY), now)) return;
    writeRawSession(PRELOAD_RELOAD_KEY, String(now));
    if (readRawSession(PRELOAD_RELOAD_KEY) !== String(now)) return;
    event.preventDefault();
    window.location.reload();
  });
}
