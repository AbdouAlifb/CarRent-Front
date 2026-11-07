import { QueryClientProvider, type QueryClient } from '@tanstack/react-query';
import { RouterProvider, type DataRouter } from 'react-router';

/**
 * The app in the browser. The router and the query client are created by `src/main.tsx` (after the code of a
 * prerendered page is loaded), never when a module loads: `src/entry-server.tsx` renders the same routes with a
 * static router at build time.
 */
export function App({ router, queryClient }: { router: DataRouter; queryClient: QueryClient }) {
  return (
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  );
}
