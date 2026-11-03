/**
 * Content modules (P14): the language switch, the legacy anchors and contents of the legal pages, the PDF,
 * and the shape every locale must share.
 */
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { anchorsOf, spiedIds, tocOf } from '../components/legalToc';
import { tokenizeRich } from '../components/richTextTokens';
import { CONTENT_EN } from './en';
import { CONTENT_FR } from './fr';
import { contentLanguage, getContent, MISSING_EN } from './index';
import type { LegalBlock, LegalDocument } from './types';

const richStrings = (doc: LegalDocument): string[] => {
  const ofBlock = (b: LegalBlock): string[] => {
    switch (b.type) {
      case 'p':
      case 'intro':
      case 'callout':
      case 'pending':
        return [b.text];
      case 'list':
        return b.items;
      case 'table':
        return b.rows.flat();
      case 'example':
        return b.lines;
      case 'sub':
        return b.blocks.flatMap(ofBlock);
      case 'link':
        return [];
    }
  };
  return [...doc.parts.flatMap((p) => p.sections.flatMap((s) => s.blocks.flatMap(ofBlock))), doc.footnote ?? ''];
};

describe('getContent', () => {
  it('serves French, and English where the legacy site had it (terms fall back to French)', () => {
    expect(getContent('fr')).toBe(CONTENT_FR);
    const en = getContent('en');
    expect(en.privacy.title).toBe('Privacy Policy');
    expect(en.about.title).toBe('Your Trusted Marketplace for Car Rentals');
    expect(en.faq.groups[0]?.items[0]?.q).toBe('How to book a car in Morocco?');
    expect(en.terms).toBe(CONTENT_FR.terms);
    expect(MISSING_EN).toEqual(['terms']);
    // Arabic is not offered: French.
    expect(getContent('ar')).toBe(CONTENT_FR);
  });

  it('says which language each text is shown in (P12: the terms stay French in English)', () => {
    expect(contentLanguage('terms', 'en')).toBe('fr');
    expect(contentLanguage('privacy', 'en')).toBe('en');
    expect(contentLanguage('about', 'en')).toBe('en');
    expect(contentLanguage('terms', 'fr')).toBe('fr');
  });
});

describe('terms (Politiques Client B2C v1.3)', () => {
  const terms = CONTENT_FR.terms;
  it('keeps the legacy contents and anchors', () => {
    const toc = tocOf(terms);
    expect(toc.map((e) => e.id)).toEqual([
      'doc-a',
      ...Array.from({ length: 8 }, (_, i) => `art-${i + 1}`),
      'doc-b',
      ...Array.from({ length: 5 }, (_, i) => `art-${i + 9}`),
      'doc-c',
      'annexe-a',
    ]);
    const anchors = anchorsOf(terms);
    for (const e of toc) expect(anchors).toContain(e.id);
    // A document with its own entries is only a group label for the scroll spy.
    expect(spiedIds(toc)).not.toContain('doc-a');
    expect(spiedIds(toc)).toEqual(expect.arrayContaining(['art-1', 'art-13', 'doc-c', 'annexe-a']));
  });

  it('links the legacy PDF, present in public/assets', () => {
    expect(terms.pdf).toEqual({
      href: '/assets/cardnd-politiques-client-b2c.pdf',
      filename: 'CarDND-Politiques-Client-B2C.pdf',
      label: 'Télécharger le PDF',
    });
    expect(existsSync(resolve(process.cwd(), 'public/assets/cardnd-politiques-client-b2c.pdf'))).toBe(true);
  });

  it('carries the legacy wording (cancellation annex, support address)', () => {
    const text = richStrings(terms).join('\n');
    expect(text).toContain('1,5 × tarif journalier');
    expect(text).toContain('Remboursement : 1 750 − 525 = **1 225 MAD**.');
    expect(terms.footnote).toMatch(/\*\*support@cardnd\.com\*\*$/);
  });
});

describe('privacy', () => {
  it('has the same 15 sections and anchors in French and English, §7 emphasised', () => {
    const ids = (d: LegalDocument) => tocOf(d).map((e) => e.id);
    const expected = Array.from({ length: 15 }, (_, i) => `section-${i + 1}`);
    expect(ids(CONTENT_FR.privacy)).toEqual(expected);
    expect(ids(CONTENT_EN.privacy as LegalDocument)).toEqual(expected);
    const key = CONTENT_FR.privacy.parts[0]?.sections.find((s) => s.key);
    expect(key?.id).toBe('section-7');
    expect(CONTENT_FR.privacy.chip?.href).toBe('#section-7');
  });
});

describe('every locale', () => {
  const locales = { fr: CONTENT_FR, en: getContent('en') };
  it.each(Object.entries(locales))('%s: balanced bold markers in every legal string', (_, c) => {
    for (const doc of [c.terms, c.privacy]) {
      for (const s of richStrings(doc)) expect(s.split('**').length % 2, s).toBe(1);
    }
  });

  it('FAQ: unique ids, the same in both languages', () => {
    const ids = (c: typeof CONTENT_FR) => c.faq.groups.flatMap((g) => g.items.map((i) => i.id));
    expect(new Set(ids(CONTENT_FR)).size).toBe(ids(CONTENT_FR).length);
    expect(ids(locales.en)).toEqual(ids(CONTENT_FR));
    expect(ids(CONTENT_FR)).toHaveLength(18);
  });

  it('about: three steps without their «1. » prefix, three reasons, four features', () => {
    for (const c of Object.values(locales)) {
      expect(c.about.howItWorks.steps).toHaveLength(3);
      for (const s of c.about.howItWorks.steps) expect(s.title).not.toMatch(/^\d/);
      expect(c.about.whyChooseUs.reasons).toHaveLength(3);
      expect(c.about.features).toHaveLength(4);
    }
  });
});

describe('rich text', () => {
  it('links addresses and URLs, leaving sentence punctuation outside', () => {
    expect(tokenizeRich('écrivez à support@cardnd.com.')).toEqual([
      { kind: 'text', text: 'écrivez à ', bold: false },
      { kind: 'email', value: 'support@cardnd.com', bold: false },
      { kind: 'text', text: '.', bold: false },
    ]);
    expect(tokenizeRich('via https://stripe.com/privacy.')).toEqual([
      { kind: 'text', text: 'via ', bold: false },
      { kind: 'url', value: 'https://stripe.com/privacy', bold: false },
      { kind: 'text', text: '.', bold: false },
    ]);
  });
  it('reads **bold** spans, links inside them included', () => {
    expect(tokenizeRich('Contact : **privacy@cardnd.com** — 30 jours')).toEqual([
      { kind: 'text', text: 'Contact : ', bold: false },
      { kind: 'email', value: 'privacy@cardnd.com', bold: true },
      { kind: 'text', text: ' — 30 jours', bold: false },
    ]);
  });
});
