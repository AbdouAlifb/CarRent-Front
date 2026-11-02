/*
 * The interface language (P12): one store that React (`useLocale`) and non-React code (`getLocale`) share.
 *
 * - Persisted under the existing preference key `lang` (localStorage `cardnd.lang`, JSON string).
 * - French unless English was chosen: a stored `ar` (Arabic is hidden, Decision 75) or any unknown value reads
 *   as French, and a first visit is French whatever the browser language (Decision 93): crawlers and the legacy
 *   site start in French, and one URL serves one language.
 * - `<html lang>` follows (set by the preferences provider, `applyDocumentLang`).
 */
import { useSyncExternalStore } from 'react';
import { readStored, writeStored } from '@/services/storage';

export type Locale = 'fr' | 'en';
export const LOCALES: readonly Locale[] = ['fr', 'en'];
export const DEFAULT_LOCALE: Locale = 'fr';

/** Each language in its own language (never translated): the picker and the account menu show these. */
export const LANGUAGE_NAMES: Record<Locale, string> = { fr: 'Français', en: 'English' };

const STORAGE_KEY = 'lang';

/** `en` stays English; anything else (absent, `ar`, garbage) is French. */
export const coerceLocale = (value: unknown): Locale => (value === 'en' ? 'en' : DEFAULT_LOCALE);

let current: Locale | null = null;
const listeners = new Set<() => void>();

/** The current language (read once from storage, then kept in memory). */
export function getLocale(): Locale {
  if (current === null) current = coerceLocale(readStored<unknown>(STORAGE_KEY, DEFAULT_LOCALE));
  return current;
}

/** Changes the language, persists it and notifies every subscriber (components re-render). */
export function setLocale(locale: Locale | string): void {
  const next = coerceLocale(locale);
  writeStored(STORAGE_KEY, next);
  if (next === getLocale()) return;
  current = next;
  for (const listener of listeners) listener();
}

export function subscribeLocale(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** `<html lang>` (screen readers, hyphenation, the browser's translate offer). */
export function applyDocumentLang(locale: Locale): void {
  if (typeof document !== 'undefined') document.documentElement.lang = locale;
}

/** The current language; the component re-renders when it changes. */
export function useLocale(): Locale {
  return useSyncExternalStore(subscribeLocale, getLocale, () => DEFAULT_LOCALE);
}

/** Tests only: forget the in-memory value so the next read comes from storage again. */
export function resetLocaleForTests(): void {
  current = null;
}
