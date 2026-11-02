import type { LegalDocument, TocEntry } from '../data/types';

/** The legacy contents, or one entry per numbered section. */
export function tocOf(doc: LegalDocument): TocEntry[] {
  if (doc.toc) return doc.toc;
  return doc.parts.flatMap((p) =>
    p.sections.flatMap((s) => (s.id && s.title ? [{ id: s.id, num: s.num, label: s.title }] : [])),
  );
}

/**
 * Ids followed by the scroll spy. A document whose own entries follow it in the contents (terms, document A)
 * is only a group label; a document without entries (document C, the annex) is followed itself.
 */
export function spiedIds(toc: readonly TocEntry[]): string[] {
  return toc.filter((e, i) => !(e.part && toc[i + 1] && !toc[i + 1]?.part)).map((e) => e.id);
}

/** Every anchor a document renders (parts and sections), to check the contents against. */
export function anchorsOf(doc: LegalDocument): string[] {
  return doc.parts.flatMap((p) => [...(p.id ? [p.id] : []), ...p.sections.flatMap((s) => (s.id ? [s.id] : []))]);
}
