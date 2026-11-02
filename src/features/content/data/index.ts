/*
 * Long content of the content pages, per language. Pages call `useContent()` (or `getContent(locale)`):
 * each language gets its own module since P12. A text the legacy site never had in English falls back to
 * French (MISSING_EN: the terms); the page then says, in English, that the French version is the binding one.
 */
import { useLocale } from '@/i18n';
import { CONTENT_EN } from './en';
import { CONTENT_FR } from './fr';
import type { ContentLocale, ContentModule } from './types';

export type { ContentModule } from './types';

/** Texts with no English source in the legacy site (served in French in English). */
export const MISSING_EN = (Object.keys(CONTENT_FR) as (keyof ContentModule)[]).filter((k) => !(k in CONTENT_EN));

/** The content for a language: English where the legacy site had it, French otherwise. */
export function getContent(locale: ContentLocale): ContentModule {
  return locale === 'en' ? { ...CONTENT_FR, ...CONTENT_EN } : CONTENT_FR;
}

/** The language a text is actually shown in (`fr` for a text missing in English). */
export const contentLanguage = (key: keyof ContentModule, locale: ContentLocale): 'fr' | 'en' =>
  locale === 'en' && !MISSING_EN.includes(key) ? 'en' : 'fr';

/** The content of the page's language; the page re-renders when the language changes. */
export function useContent(): ContentModule {
  return getContent(useLocale());
}
