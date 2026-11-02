/*
 * Shapes of the long content (terms, privacy, about, FAQ). One module per locale (`fr/`, `en/`) fills them;
 * `getContent(locale)` (./index.ts) picks the module. Text is the legacy site's, verbatim.
 *
 * `RichText` strings: plain text in which `**…**` marks bold (the legacy `<strong>`), and e-mail addresses
 * and http(s) URLs become links when rendered (the legacy privacy page's Linkify rule).
 */
import type { Language } from '@/services/domain';

export type RichText = string;

/** One block of a legal section, in reading order. */
export type LegalBlock =
  | { type: 'p'; text: RichText }
  /** Introductory paragraph, set slightly larger (privacy §7). */
  | { type: 'intro'; text: RichText }
  | { type: 'list'; items: RichText[] }
  /** Highlighted note (legacy `.tc-callout`); `alert` adds the warning icon (privacy §7 outro). */
  | { type: 'callout'; text: RichText; alert?: boolean }
  /** Policy not written yet (legacy `.tc-coming-soon`). */
  | { type: 'pending'; text: RichText }
  | { type: 'table'; head: string[]; rows: RichText[][] }
  /** Worked example (legacy `.tc-example`): a label and lines. */
  | { type: 'example'; label: string; lines: RichText[] }
  /** External link (privacy: Stripe's policy). */
  | { type: 'link'; label: string; href: string }
  /** Sub-section (terms 3.1, privacy 7.1…). */
  | { type: 'sub'; title: string; blocks: LegalBlock[] };

export interface LegalSection {
  /** Anchor of the legacy page (`art-3`, `section-7`), kept so old links still land. */
  id?: string;
  /** Number shown before the title («3», «A1»). */
  num?: string;
  title?: string;
  /** Small grey heading (terms, document C). */
  minor?: boolean;
  /** Emphasised section (privacy §7, online payment). */
  key?: boolean;
  blocks: LegalBlock[];
}

/** A document inside the page (terms: A, B, C, annex). A part without a title has no header. */
export interface LegalPart {
  id?: string;
  badge?: string;
  title?: string;
  subtitle?: string;
  sections: LegalSection[];
}

/** Entry of the table of contents: an anchor and the legacy label (it can differ from the heading). */
export interface TocEntry {
  id: string;
  label: string;
  num?: string;
  /** A document (A, B, C, annex): shown as a group heading in the contents. */
  part?: boolean;
}

export interface LegalDocument {
  /** Hero badge («Document public · …»). */
  badge: string;
  /** The page's h1. */
  title: string;
  subtitle?: string;
  /** «Dernière mise à jour : …» */
  updated: string;
  audience?: string;
  tocTitle: string;
  /** The legacy contents; when absent, built from the numbered sections. */
  toc?: TocEntry[];
  parts: LegalPart[];
  /** Closing note under the document. */
  footnote?: RichText;
  /** Downloadable copy of the document. */
  pdf?: { href: string; filename: string; label: string };
  /** In-page shortcut shown with the meta line (privacy: secure payment → §7). */
  chip?: { label: string; href: string };
}

export interface FaqEntry {
  id: string;
  q: string;
  a: string;
}

export interface FaqGroup {
  id: string;
  title: string;
  items: FaqEntry[];
}

export interface FaqContent {
  /** Page lead (the legacy section description). */
  lead: string;
  groups: FaqGroup[];
}

export interface AboutContent {
  /** Eyebrow, h1 and lead of the page. */
  eyebrow: string;
  title: string;
  lead: string;
  tagline: string;
  body: string;
  features: string[];
  howItWorks: { title: string; steps: { title: string; text: string }[] };
  whyChooseUs: { title: string; reasons: { title: string; text: string }[] };
  /** Link card to the FAQ page (the legacy about page carried the FAQ itself). */
  faq: { title: string; text: string };
}

/** Everything the content pages read, for one language. */
export interface ContentModule {
  terms: LegalDocument;
  privacy: LegalDocument;
  about: AboutContent;
  faq: FaqContent;
}

export type ContentLocale = Language;
