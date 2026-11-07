/**
 * Prerendered pages (T-20261107-seo-plan): what the build renders equals the browser's first render, so
 * `hydrateRoot` keeps the HTML without a recoverable error; the visitor's own values come right after.
 */
import { addDays, format } from 'date-fns';
import { act, useEffect, type ReactNode } from 'react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Seo } from '@/components/seo/Seo';
import { setPageLocale, useLocale } from '@/i18n';
import { resetLocaleForTests } from '@/i18n/locale';
import { prerenderToday, today } from '@/lib/clock';
import { useHydrated } from '@/lib/hooks/useHydrated';
import { useVehicleSearch, VehicleSearchProvider } from './state/vehicleSearch';

const iso = (d: Date) => format(d, 'yyyy-MM-dd');

/** Renders `node` as the build does, then hydrates it; returns the container and React's recoverable errors. */
async function prerenderThenHydrate(node: () => ReactNode) {
  const container = document.createElement('div');
  container.innerHTML = renderToString(node());
  document.body.appendChild(container);
  const html = container.innerHTML;
  const errors: unknown[] = [];
  await act(async () => {
    hydrateRoot(container, node(), { onRecoverableError: (e) => void errors.push(e) });
  });
  return { container, html, errors };
}

beforeEach(() => {
  localStorage.clear();
  resetLocaleForTests();
});
afterEach(() => {
  document.body.innerHTML = '';
  document.head.querySelectorAll('title, meta, link').forEach((el) => el.remove());
});

describe('useHydrated', () => {
  function Probe() {
    return <p>{useHydrated() ? 'client' : 'server'}</p>;
  }
  it('is false at build time and while hydrating, then true', async () => {
    const { html, container, errors } = await prerenderThenHydrate(() => <Probe />);
    expect(html).toContain('server');
    expect(errors).toEqual([]);
    expect(container.textContent).toBe('client');
  });
});

describe('vehicle search on a prerendered page', () => {
  function Probe() {
    const { search } = useVehicleSearch();
    return (
      <p>
        {search.city}|{search.start}|{search.end}
      </p>
    );
  }
  const stored = {
    city: 'Rabat',
    kind: 'car',
    start: iso(addDays(today(), 3)),
    end: iso(addDays(today(), 6)),
    pickupTime: '09:00',
    returnTime: '09:00',
    delivery: false,
  };

  it('renders the build day default, hydrates without error, then shows and keeps the stored search', async () => {
    localStorage.setItem('cardnd.vehicleSearch', JSON.stringify(stored));
    const buildStart = iso(addDays(prerenderToday(), 21));
    const { html, container, errors } = await prerenderThenHydrate(() => (
      <VehicleSearchProvider>
        <Probe />
      </VehicleSearchProvider>
    ));
    expect(html.replace(/<!-- -->/g, '')).toContain(`Marrakech|${buildStart}|`);
    expect(errors).toEqual([]);
    expect(container.textContent).toBe(`Rabat|${stored.start}|${stored.end}`);
    expect(JSON.parse(localStorage.getItem('cardnd.vehicleSearch') ?? 'null')).toEqual(stored);
  });

  it('applies a page’s update on mount on top of the stored search', async () => {
    localStorage.setItem('cardnd.vehicleSearch', JSON.stringify(stored));
    function City() {
      const { update } = useVehicleSearch();
      useEffect(() => update({ city: 'Agadir' }), [update]);
      return null;
    }
    const { container, errors } = await prerenderThenHydrate(() => (
      <VehicleSearchProvider>
        <City />
        <Probe />
      </VehicleSearchProvider>
    ));
    expect(errors).toEqual([]);
    expect(container.textContent).toBe(`Agadir|${stored.start}|${stored.end}`);
  });
});

describe('page language', () => {
  function Probe() {
    return <p>{useLocale()}</p>;
  }
  it('is the page’s own language at build time (an /en/… page), not French', () => {
    setPageLocale('en', { silent: true });
    expect(renderToString(<Probe />)).toContain('en');
    setPageLocale(null, { silent: true });
    expect(renderToString(<Probe />)).toContain('fr');
  });
});

describe('<Seo> on a prerendered page', () => {
  it('renders nothing at build time, then its own head tags in place of the static ones', async () => {
    const stat = document.createElement('title');
    stat.setAttribute('data-static-head', '');
    stat.textContent = 'Static';
    document.head.appendChild(stat);
    const { html, errors } = await prerenderThenHydrate(() => (
      <Seo title="Location" path="/location-voiture/marrakech" jsonLd={{ '@type': 'Thing' }} />
    ));
    expect(html).toBe('');
    expect(errors).toEqual([]);
    expect(document.head.querySelector('[data-static-head]')).toBeNull();
    expect(document.title).toBe('Location · Cardnd');
    expect(document.head.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe(
      'https://cardnd.com/location-voiture/marrakech',
    );
  });
});
