import { useSyncExternalStore } from 'react';

const subscribe = () => () => {};

/**
 * False while the page is rendered at build time (`src/entry-server.tsx`) and while the browser hydrates that HTML,
 * true otherwise. A value only the browser knows (user agent, storage, today's date, `navigator.webdriver`) is read
 * once this is true, so the first client render equals the prerendered HTML. With `createRoot` (every page that is
 * not prerendered) it is true from the first render: nothing changes there.
 */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
}
