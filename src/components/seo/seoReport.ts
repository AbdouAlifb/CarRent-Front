import { createContext } from 'react';

/** What a page's `<Seo>` tells the build-time render (`src/entry-server.tsx`) about its head. */
export interface SeoHeadReport {
  noindex: boolean;
}

/**
 * Provided only by the build-time render: `<Seo>` reports its head there while rendering (idempotent), so a head
 * decided from the build-time data (a thin city × category page's `noindex`) reaches the static head.
 */
export const SeoReport = createContext<((head: SeoHeadReport) => void) | null>(null);
