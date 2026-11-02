/*
 * Long content of the content pages, per language. Pages call `useContent()` (or `getContent(locale)`):
 * today it always serves French; the English pass (P12) switches it on with one line (`CONTENT_LOCALE_ENABLED`).
 * A text the legacy site never had in English falls back to French (MISSING_EN).
 */
import { usePreferences } from '@/app/state/preferences';
import { CONTENT_EN } from './en';
import { CONTENT_FR } from './fr';
import type { ContentLocale, ContentModule } from './types';

export type { ContentModule } from './types';

/** P12: set to true to serve each language its own module. */
const CONTENT_LOCALE_ENABLED = false;

/** Texts with no English source in the legacy site (served in French in English). */
export const MISSING_EN = (Object.keys(CONTENT_FR) as (keyof ContentModule)[]).filter((k) => !(k in CONTENT_EN));

/** The content for a language: English where the legacy site had it, French otherwise. */
export function getContent(locale: ContentLocale): ContentModule {
  return locale === 'en' ? { ...CONTENT_FR, ...CONTENT_EN } : CONTENT_FR;
}

/** The content of the page's language (French until P12 sets CONTENT_LOCALE_ENABLED). */
export function useContent(): ContentModule {
  const { language } = usePreferences();
  return getContent(CONTENT_LOCALE_ENABLED ? language : 'fr');
}
