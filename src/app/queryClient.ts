import { QueryClient } from '@tanstack/react-query';

/** The query cache of one app: one per page load in the browser, one per page rendered at build time. */
export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: { staleTime: 30_000, retry: 1, refetchOnWindowFocus: false },
    },
  });
}
