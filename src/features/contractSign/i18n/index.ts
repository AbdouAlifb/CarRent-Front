import { ar } from './ar';
import { en } from './en';
import { fr, type SignKey } from './fr';

/** This page's own languages: the site's French and English, plus Arabic for the renter. */
export type SignLang = 'fr' | 'en' | 'ar';
export const SIGN_LANGS: readonly SignLang[] = ['fr', 'ar', 'en'];
/** Each language in its own language (the switch shows these). */
export const SIGN_LANG_NAMES: Record<SignLang, string> = { fr: 'Français', ar: 'العربية', en: 'English' };

const CATALOGUES: Record<SignLang, Record<SignKey, string>> = { fr, en, ar };

export type SignT = (key: SignKey, vars?: Record<string, string | number>) => string;

/**
 * `t('code.wrong', { count: 3 })` in `lang`; a missing variable leaves its braces (a test catches it). In Arabic each
 * value is wrapped in a first-strong isolate (U+2068 … U+2069): « 2026-9501 » or « 05/12/2026 » keep their order
 * inside a right-to-left sentence.
 */
export function signT(lang: SignLang): SignT {
  const catalogue = CATALOGUES[lang] ?? fr;
  const wrap = (v: string) => (lang === 'ar' ? `\u2068${v}\u2069` : v);
  return (key, vars) =>
    (catalogue[key] ?? fr[key]).replace(/\{(\w+)\}/g, (all, name: string) => (vars && name in vars ? wrap(String(vars[name])) : all));
}

export type { SignKey };
