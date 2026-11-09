import { createContext } from 'react';

/** What a page's `<Seo>` tells the build-time render (`src/entry-server.tsx`) about its head: the tags it renders. */
export interface SeoHeadReport {
  noindex: boolean;
  /** Full title, « · Cardnd» included. */
  title: string;
  description: string;
  /** Canonical path, when the page has one. */
  path?: string;
  /** Share image as the page gives it (absolute URL or same-site path); the site's default when absent. */
  image?: string;
  jsonLd?: object | object[];
}

/**
 * Provided only by the build-time render: `<Seo>` reports its head there while rendering (idempotent), so a head
 * decided from the build-time data reaches the static head: a thin city × category page's `noindex` (Decision 117),
 * and the whole head of a vehicle or experience page (Decision 118).
 */
export const SeoReport = createContext<((head: SeoHeadReport) => void) | null>(null);
