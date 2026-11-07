import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  installPreloadRecovery,
  isPageChunkFailure,
  PRELOAD_RELOAD_GUARD_MS,
  PRELOAD_RELOAD_KEY,
  shouldReload,
} from './preloadRecovery';

/** A `vite:preloadError` as Vite dispatches it (cancelable, the failure as `payload`). */
function preloadError(message: string) {
  return Object.assign(new Event('vite:preloadError', { cancelable: true }), { payload: new Error(message) });
}

afterEach(() => {
  vi.restoreAllMocks();
  sessionStorage.clear();
});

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
    const event = preloadError('Failed to fetch dynamically imported module: /assets/FaqPage-abc.js');
    window.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(false);
  });

  it('does not reload when the tab cannot remember it (storage blocked): no endless reloads', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('blocked', 'SecurityError');
    });
    installPreloadRecovery();
    const event = preloadError('Failed to fetch dynamically imported module: /assets/FaqPage-abc.js');
    window.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(false);
  });

  it('only for a page’s code: the chat client handles its own failure (polling)', () => {
    expect(isPageChunkFailure(new Error('Failed to fetch dynamically imported module: /assets/FaqPage-abc.js'))).toBe(
      true,
    );
    expect(isPageChunkFailure(new Error('Unable to preload CSS for /assets/HomePage-x1.css'))).toBe(true);
    expect(
      isPageChunkFailure(
        new Error('Failed to fetch dynamically imported module: https://cardnd.com/assets/chat-client-Dk9_x.js'),
      ),
    ).toBe(false);
    installPreloadRecovery();
    const event = preloadError('Failed to fetch dynamically imported module: /assets/chat-client-Dk9_x.js');
    window.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(false);
  });
});
