/**
 * P12 foundation: catalogues, plurals, interpolation, rich text, the language store and its persistence.
 */
import { render, screen } from '@testing-library/react';
import { act, createElement, Fragment } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { readStored, writeStored } from '@/services/storage';
import { defineNamespace, getT, liveT, messageMap, translate, translation, zodMessage } from './core';
import { coerceLocale, getLocale, resetLocaleForTests, setLocale, setPageLocale } from './locale';
import { ns, useT } from './index';

const fr = {
  hello: 'Bonjour {name}',
  days: { one: '{count} jour', other: '{count} jours' },
  reviews: { zero: 'Aucun avis', one: '{count} avis', other: '{count} avis' },
  terms: 'Lisez les <link>conditions</link> de {brand}.',
  plain: 'Fermer',
} as const;
const en = translation<typeof fr>()({
  hello: 'Hello {name}',
  days: { one: '{count} day', other: '{count} days' },
  reviews: { zero: 'No reviews', one: '{count} review', other: '{count} reviews' },
  terms: 'Read the <link>terms</link> of {brand}.',
  plain: 'Close',
});
const sample = defineNamespace('sample', fr, en);

afterEach(() => {
  setLocale('fr');
  window.localStorage.clear();
  resetLocaleForTests();
});

describe('messages', () => {
  it('interpolates in each language', () => {
    expect(getT(sample, 'fr')('hello', { name: 'Ali' })).toBe('Bonjour Ali');
    expect(getT(sample, 'en')('hello', { name: 'Ali' })).toBe('Hello Ali');
    expect(getT(sample, 'en')('plain')).toBe('Close');
  });

  it('follows each language’s plural rules: French 0 and 1 are singular, English only 1', () => {
    const tf = getT(sample, 'fr');
    const te = getT(sample, 'en');
    expect([0, 1, 2].map((count) => tf('days', { count }))).toEqual(['0 jour', '1 jour', '2 jours']);
    expect([0, 1, 2].map((count) => te('days', { count }))).toEqual(['0 days', '1 day', '2 days']);
    expect(tf('reviews', { count: 0 })).toBe('Aucun avis');
    expect(te('reviews', { count: 0 })).toBe('No reviews');
    expect(te('reviews', { count: 3 })).toBe('3 reviews');
  });

  it('renders rich messages: tags take a function, placeholders take nodes', () => {
    const node = getT(sample, 'en').rich('terms', {
      link: (chunks) => createElement('a', { href: '/terms' }, chunks),
      brand: createElement('b', null, 'Cardnd'),
    });
    render(createElement(Fragment, null, node));
    expect(screen.getByRole('link', { name: 'terms' })).toHaveAttribute('href', '/terms');
    expect(document.body).toHaveTextContent('Read the terms of Cardnd.');
  });

  it('reads the current language in non-React code (translate, liveT, messageMap, zodMessage)', () => {
    const tx = liveT(sample);
    const map = messageMap(sample, { CLOSE: 'plain' });
    const zod = zodMessage(sample, 'plain');
    expect([translate(sample, 'plain'), tx('plain'), map.CLOSE, zod.error()]).toEqual(Array(4).fill('Fermer'));
    setLocale('en');
    expect([translate(sample, 'plain'), tx('plain'), map.CLOSE, zod.error()]).toEqual(Array(4).fill('Close'));
    expect('CLOSE' in map && Object.keys(map)).toEqual(['CLOSE']);
  });

  it('keeps every shared English catalogue complete (same keys as French)', () => {
    for (const n of Object.values(ns)) {
      expect(Object.keys(n.catalogues.en).sort(), n.name).toEqual(Object.keys(n.catalogues.fr).sort());
    }
  });
});

describe('language store', () => {
  it('is French by default; a stored `ar` or anything unknown reads as French', () => {
    expect(getLocale()).toBe('fr');
    expect(coerceLocale('ar')).toBe('fr');
    expect(coerceLocale('de')).toBe('fr');
    expect(coerceLocale(null)).toBe('fr');
    writeStored('lang', 'ar');
    resetLocaleForTests();
    expect(getLocale()).toBe('fr');
    writeStored('lang', 'en');
    resetLocaleForTests();
    expect(getLocale()).toBe('en');
  });

  it('persists the choice under the existing `lang` key (localStorage `cardnd.lang`)', () => {
    setLocale('en');
    expect(window.localStorage.getItem('cardnd.lang')).toBe('"en"');
    expect(readStored('lang', 'fr')).toBe('en');
  });

  it('re-renders components when the language changes', () => {
    function Probe() {
      const t = useT(ns.common);
      return createElement('span', null, t('close'));
    }
    render(createElement(Probe));
    expect(screen.getByText('Fermer')).toBeInTheDocument();
    act(() => setLocale('en'));
    expect(screen.getByText('Close')).toBeInTheDocument();
  });

  it('a page language applies to that page view only and is never stored (Decision 112)', () => {
    setLocale('fr');
    setPageLocale('en');
    expect(getLocale()).toBe('en');
    expect(window.localStorage.getItem('cardnd.lang')).toBe('"fr"');
    setPageLocale(null);
    expect(getLocale()).toBe('fr');
    // Choosing English on that page stores it and keeps the page English.
    setPageLocale('en');
    setLocale('en');
    expect(getLocale()).toBe('en');
    setPageLocale(null);
    expect(getLocale()).toBe('en');
    // Choosing French there stores it and ends the page language.
    setPageLocale('en');
    setLocale('fr');
    expect(getLocale()).toBe('fr');
    expect(window.localStorage.getItem('cardnd.lang')).toBe('"fr"');
  });
});
