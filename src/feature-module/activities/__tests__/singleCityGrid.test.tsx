import React from 'react';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import ActivityCard from '../ActivityCard';
import { Activity } from '../types';

/**
 * At launch the catalogue is Marrakech only. A single horizontal scroller of small
 * cards reads as a slice of a bigger catalogue that does not exist yet, so one city
 * renders as a wrapped grid of large cards instead. The switch is DERIVED from the
 * grouped rows — the day a second city publishes, the page returns to scrollers with
 * no flag to unset. These tests pin that rule and the card change that goes with it.
 */

const CurrencyMock = { fmtPrice: (n: number) => `${n} €` };
jest.mock('../../../core/context/CurrencyContext', () => ({
  useCurrency: () => CurrencyMock,
}));

const make = (over: Partial<Activity> = {}): Activity => ({
  _id: 'a1',
  publicId: 'Kx7rN2vQ9mLp4YZa',
  agencyId: 'agency-1',
  title: 'Vallée de l’Ourika',
  descriptionShort: 'Journée dans le Haut Atlas.',
  city: 'Marrakech',
  citySlug: 'marrakech',
  region: 'Marrakech-Safi',
  slug: 'vallee-de-lourika',
  images: [{ url: '/static/experiences/ourika-setti-fatma-riviere-lg.jpg', alt: 'Ourika', order: 0 }],
  durationMinutes: 480,
  bookingType: 'shared',
  pricingModel: 'per_person',
  basePricePerPerson: 140,
  // The card renders the SERVER's from-price now (B12.4) — it no longer scans the
  // activity for a price of its own, so the fixture carries what the API sends.
  fromPriceMinor: 14000,
  status: 'active',
  ...over,
} as Activity);

const renderCard = (props: Partial<React.ComponentProps<typeof ActivityCard>> = {}) =>
  render(
    <MemoryRouter>
      <ActivityCard activity={make()} {...props} />
    </MemoryRouter>
  );

describe('single-city grid — the card', () => {
  test('the city line shows by default (several cities on screen)', () => {
    renderCard();
    expect(screen.getByText('Marrakech, Marrakech-Safi')).toBeInTheDocument();
  });

  test('showCity={false} drops it — repeating one city on every card is noise', () => {
    renderCard({ showCity: false });
    expect(screen.queryByText('Marrakech, Marrakech-Safi')).not.toBeInTheDocument();
  });

  test('hiding the city keeps the title, price and link intact', () => {
    renderCard({ showCity: false, size: 'large' });
    expect(screen.getByText('Vallée de l’Ourika')).toBeInTheDocument();
    expect(screen.getByText(/140 €/)).toBeInTheDocument();
    expect(screen.getByRole('link')).toHaveAttribute(
      'href',
      expect.stringContaining('/activities/marrakech/vallee-de-lourika/')
    );
  });
});

describe('single-city grid — the branch condition', () => {
  const source = require('fs').readFileSync(
    require('path').join(process.cwd(), 'src', 'feature-module', 'activities', 'ActivityGrid.tsx'),
    'utf8'
  );

  test('the grid is chosen by counting city rows, not by a feature flag', () => {
    expect(source).toMatch(/soleCityRow\s*=\s*cityRows\.length === 1 \? cityRows\[0\] : null/);
    expect(source).not.toMatch(/REACT_APP_[A-Z_]*SINGLE_CITY/);
  });

  test('two or more cities still render the per-city scrollers', () => {
    expect(source).toMatch(/cityRows\.map\(\(\{ city, items \}\) => \(\s*<CityActivityRow/);
  });

  test('the single-city cards are large and drop their city line', () => {
    const branch = source.slice(
      source.indexOf('activity-page__city-grid'),
      source.indexOf('</section>')
    );
    expect(branch).toMatch(/size="large"/);
    expect(branch).toMatch(/showCity=\{false\}/);
  });
});

describe('single-city grid — the CSS', () => {
  const css = require('fs').readFileSync(
    require('path').join(process.cwd(), 'src', 'feature-module', 'activities', 'activities.css'),
    'utf8'
  );
  const stripComments = (v: string) => v.replace(/\/\*[\s\S]*?\*\//g, '');
  const rule = stripComments(css.slice(
    css.indexOf('.activity-page__city-grid {'),
    css.indexOf('@media (max-width: 768px)', css.indexOf('.activity-page__city-grid {'))
  ));

  test('an incomplete last row leaves empty tracks, never stretched cards', () => {
    expect(rule).toMatch(/auto-fill/);
    expect(rule).not.toMatch(/auto-fit/);
  });

  test('phones get two cards per row, not one tall column', () => {
    const mobile = css.slice(css.indexOf('@media (max-width: 768px)', css.indexOf('.activity-page__city-block')));
    expect(mobile).toMatch(/\.activity-page__city-grid\s*\{[^}]*repeat\(2, minmax\(0, 1fr\)\)/);
  });
});
