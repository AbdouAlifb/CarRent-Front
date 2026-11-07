import { describe, expect, it } from 'vitest';
import { installPreloadRecovery, PRELOAD_RELOAD_GUARD_MS, PRELOAD_RELOAD_KEY, shouldReload } from './preloadRecovery';

describe('reload once when a chunk of the previous deploy is gone', () => {
  it('reloads unless it already reloaded for this within the guard delay', () => {
    const now = 1_800_000_000_000;
    expect(shouldReload(null, now)).toBe(true);
    expect(shouldReload('garbage', now)).toBe(true);
    expect(shouldReload(String(now - 5_000), now)).toBe(false);
    expect(shouldReload(String(now - PRELOAD_RELOAD_GUARD_MS - 1), now)).toBe(true);
  });

  it('leaves a second failure to the error screen (no reload loop)', () => {
    sessionStorage.setItem(PRELOAD_RELOAD_KEY, String(Date.now()));
    installPreloadRecovery();
    const event = new Event('vite:preloadError', { cancelable: true });
    window.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(false);
  });
});
