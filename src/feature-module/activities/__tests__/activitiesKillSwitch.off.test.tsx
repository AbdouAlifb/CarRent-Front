/**
 * Activities vertical kill switch — OFF (the pre-launch state).
 *
 * The vertical is fully built but not public yet: no /activities route may
 * resolve, and the header tab must be a dead "Bientôt" pill, not a link.
 * The ON state lives in activitiesKillSwitch.on.test.tsx — the flag is read at
 * module load, so each state needs its own module registry (i.e. its own file).
 */
jest.mock('../../../core/featureFlags', () => ({ ACTIVITIES_ENABLED: false }));

// The route table pulls in every page of the app (leaflet, slick, lightbox…),
// none of which this suite is about. Stub the leaves so the assertions are
// purely about which paths router.tsx registers.
jest.mock('../../router/router.link', () => {
  // createElement, not JSX: the factory is hoisted above the JSX runtime import.
  const { createElement } = require('react');
  const stub = (id: string) => createElement('div', { 'data-testid': id });
  return {
    __esModule: true,
    authenticationRoute: [],
    blogroutes: [],
    listingroutes: [],
    pageroutes: [],
    usermodule: [],
    publicRoutes: [{ path: '/', element: stub('home') }],
    activityroutes: [{ path: ':categorySlug?', element: stub('activity-grid') }],
    activityDetailRoute: { path: '/activities/details/:id', element: stub('activity-detail') },
    activityPublicDetailRoute: {
      path: '/activities/:citySlug/:activitySlug/:publicId',
      element: stub('activity-detail'),
    },
    activityCheckoutRoutes: [
      { path: '/activities/checkout/:id', element: stub('activity-checkout') },
      { path: '/activities/booking-success/:id?', element: stub('activity-success') },
    ],
  };
});
jest.mock('../../common/header', () => () => null);
jest.mock('../../common/header2', () => () => null);
jest.mock('../../common/HeaderActivities', () => () => null);
jest.mock('../../common/footer', () => () => null);
jest.mock('../../common/progressbar', () => () => null);
jest.mock('../../activities/ActivityMiniFooter', () => () => null);
jest.mock('../../user/ChatBubble', () => () => null);
jest.mock('../../user/wishlist/userwishlist', () => () => null);
jest.mock('../../booking/booking-detail', () => () => null);
jest.mock('../../booking/booking-success', () => () => null);
jest.mock('../../pages/termscondition/termscondition', () => () => null);

import React from 'react';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { LanguageProvider } from '../../../core/context/LanguageContext';
import CategoryToggle from '../../common/CategoryToggle';
import AllRoutes from '../../router/router';

const renderIn = (ui: React.ReactElement, path = '/') =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <LanguageProvider>{ui}</LanguageProvider>
    </MemoryRouter>
  );

const experiencesTab = () =>
  screen.getByText(/Expériences|Experiences/i).closest('[role="tab"]');

describe('flag parsing', () => {
  const original = process.env.REACT_APP_ACTIVITIES_ENABLED;
  afterEach(() => {
    if (original === undefined) delete process.env.REACT_APP_ACTIVITIES_ENABLED;
    else process.env.REACT_APP_ACTIVITIES_ENABLED = original;
  });

  const flagFor = (value?: string) => {
    if (value === undefined) delete process.env.REACT_APP_ACTIVITIES_ENABLED;
    else process.env.REACT_APP_ACTIVITIES_ENABLED = value;
    let flag = true;
    jest.isolateModules(() => {
      flag = jest.requireActual('../../../core/featureFlags').ACTIVITIES_ENABLED;
    });
    return flag;
  };

  test('activities are on by default and only the exact string "false" shuts them', () => {
    // Inverted at launch (2026-08-28): an unset variable means the vertical is
    // live, so no build-time env var is required. A typo cannot close it.
    expect(flagFor(undefined)).toBe(true);
    expect(flagFor('')).toBe(true);
    expect(flagFor('TRUE')).toBe(true);
    expect(flagFor('1')).toBe(true);
    expect(flagFor('true')).toBe(true);
    expect(flagFor('false')).toBe(false);
  });
});

describe('CategoryToggle with activities off', () => {
  test('the Expériences tab is a non-clickable "Bientôt" pill', () => {
    renderIn(<CategoryToggle />);
    const tab = experiencesTab();

    expect(tab).not.toBeNull();
    expect(tab!.tagName).toBe('DIV');
    expect(tab).toHaveAttribute('aria-disabled', 'true');
    expect(tab!.querySelector('a')).toBeNull();
    expect(screen.queryByText('NEW')).toBeNull();
    expect(screen.getByText(/Bientôt|Coming Soon/i)).toBeInTheDocument();
  });

  test('nothing in the toggle links to /activities', () => {
    const { container } = renderIn(<CategoryToggle />);
    expect(container.querySelector('a[href^="/activities"]')).toBeNull();
  });

  test('the Véhicules tab still links out normally', () => {
    renderIn(<CategoryToggle />);
    const vehicles = screen.getByText(/Véhicules|Vehicles/i).closest('[role="tab"]');
    expect(vehicles!.tagName).toBe('A');
  });
});

describe('routing with activities off', () => {
  test.each([
    '/activities',
    '/activities/nature-aventure',
    '/activities/details/activity-1',
    '/activities/marrakech/balade-en-chameau/Kx7rN2vQ9mLp4YZa',
    '/activities/checkout/activity-1',
    '/activities/booking-success/reservation-1',
  ])('%s renders no activities page', (path) => {
    renderIn(<AllRoutes />, path);

    expect(screen.queryByTestId('activity-grid')).toBeNull();
    expect(screen.queryByTestId('activity-detail')).toBeNull();
    expect(screen.queryByTestId('activity-checkout')).toBeNull();
    expect(screen.queryByTestId('activity-success')).toBeNull();
    // …because every one of them was redirected home.
    expect(screen.getByTestId('home')).toBeInTheDocument();
  });
});
