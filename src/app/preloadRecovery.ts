import { readRawSession, writeRawSession } from '@/services/storage';

/** Per-tab time of the last reload made here (sessionStorage, epoch ms). */
export const PRELOAD_RELOAD_KEY = 'cardnd.preloadReload';
/** Within this delay of a reload, a new failure is not reloaded again (no loop when the files are really gone). */
export const PRELOAD_RELOAD_GUARD_MS = 60_000;

/** Pure: reload for a failure at `now`, given the time of the last reload (`null`: never in this tab). */
export function shouldReload(lastReload: string | null, now: number): boolean {
  const at = Number.parseInt(lastReload ?? '', 10);
  return !Number.isFinite(at) || now - at > PRELOAD_RELOAD_GUARD_MS;
}

/**
 * A page's code chunk failed to load (`vite:preloadError`): usually a page (or a cached prerendered HTML) from the
 * previous deploy asking for files the new deploy replaced. The page is reloaded once to get the current files; a
 * second failure within a minute is left to the router's error screen.
 */
export function installPreloadRecovery(): void {
  window.addEventListener('vite:preloadError', (event) => {
    const now = Date.now();
    if (!shouldReload(readRawSession(PRELOAD_RELOAD_KEY), now)) return;
    writeRawSession(PRELOAD_RELOAD_KEY, String(now));
    event.preventDefault();
    window.location.reload();
  });
}
