/**
 * CK-02 / AU-02 in the shell: when the http layer ends an expired session, the interface is signed out at once
 * (session query reset, account data dropped) and the user lands on the sign-in page with
 * `?session=expired&redirect=<path+query>`; nothing happens on the auth pages themselves.
 */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider, useLocation } from 'react-router';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { qk } from '@/services/queries';
import { expireSession, signOut } from '@/services/http/session';
import { SessionExpiry } from './SessionExpiry';
import { sessionExpiredUrl } from './paths';

function Where() {
  const l = useLocation();
  return <p data-testid="where">{l.pathname + l.search}</p>;
}

function setup(start: string) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  qc.setQueryData(qk.session, { id: 'c1', name: 'Client Test' });
  qc.setQueryData(qk.trips, [{ id: 't1' }]);
  qc.setQueryData(qk.carts, [{ id: 'k1' }]);
  const shell = (
    <>
      <SessionExpiry />
      <Where />
    </>
  );
  const router = createMemoryRouter(
    [
      { path: '/pages/booking-detail/:id', element: shell },
      { path: '/user/reservationsHistory', element: shell },
      { path: '/authentication/login', element: shell },
    ],
    { initialEntries: [start] },
  );
  render(
    <QueryClientProvider client={qc}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return { qc, router };
}

describe('SessionExpiry', () => {
  beforeEach(() => signOut());
  afterEach(() => signOut());

  it('signs the interface out and opens the sign-in page, back to the checkout with its search', async () => {
    const checkout = '/pages/booking-detail/c1?city=Marrakech&type=car&startDate=2026-12-13&returnDate=2026-12-17';
    const { qc, router } = setup(checkout);
    expect(screen.getByTestId('where').textContent).toBe(checkout);
    await act(async () => expireSession());
    expect(qc.getQueryData(qk.session)).toBeNull();
    expect(qc.getQueryData(qk.trips)).toBeUndefined();
    expect(qc.getQueryData(qk.carts)).toBeUndefined();
    expect(router.state.location.pathname).toBe('/authentication/login');
    const params = new URLSearchParams(router.state.location.search);
    expect(params.get('session')).toBe('expired');
    expect(params.get('redirect')).toBe(checkout);
    expect(screen.getByTestId('where').textContent).toBe(sessionExpiredUrl(checkout));
  });

  it('a 401 on the trips page: back to the trips after signing in', async () => {
    const { router } = setup('/user/reservationsHistory');
    await act(async () => expireSession());
    expect(router.state.location.search).toBe('?session=expired&redirect=%2Fuser%2FreservationsHistory');
  });

  it('does nothing on an auth page (no reload loop on the sign-in form)', async () => {
    const { qc, router } = setup('/authentication/login?step=email');
    await act(async () => expireSession());
    expect(router.state.location.search).toBe('?step=email');
    expect(qc.getQueryData(qk.session)).toBeNull();
  });
});

describe('sessionExpiredUrl', () => {
  it('carries the path and query, never an auth page', () => {
    expect(sessionExpiredUrl('/user/user-wishlist')).toBe('/authentication/login?session=expired&redirect=%2Fuser%2Fuser-wishlist');
    expect(sessionExpiredUrl('/authentication/register?step=options')).toBe('/authentication/login?session=expired');
  });
});
