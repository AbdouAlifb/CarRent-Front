import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import { AuthProvider, useAuth } from '../AuthContext';

const tokenWithExp = (expSeconds: number) =>
  `x.${btoa(JSON.stringify({ clientId: 'c1', exp: expSeconds }))}.y`;

const nowSec = () => Math.floor(Date.now() / 1000);
const CLIENT = { clientId: 'c1', clientname: 'Amina', email: 'a@example.com' };

const Probe = () => {
  const { isAuthenticated, client } = useAuth();
  return (
    <div>
      <span data-testid="auth">{String(isAuthenticated)}</span>
      <span data-testid="name">{(client as any)?.clientname ?? ''}</span>
    </div>
  );
};

const boot = () =>
  render(
    <AuthProvider>
      <Probe />
    </AuthProvider>
  );

describe('session restored on boot', () => {
  beforeEach(() => localStorage.clear());

  it('restores a live session', async () => {
    localStorage.setItem('jwt_token', tokenWithExp(nowSec() + 3600));
    localStorage.setItem('auth_client', JSON.stringify(CLIENT));

    boot();

    await waitFor(() => expect(screen.getByTestId('auth')).toHaveTextContent('true'));
    expect(screen.getByTestId('name')).toHaveTextContent('Amina');
  });

  it('drops an expired session instead of faking a logged-in UI', async () => {
    // The regression this guards: presence of a token was treated as proof of a live
    // session, so a user with a dead token booted "logged in" and only discovered it
    // when a request 401'd.
    localStorage.setItem('jwt_token', tokenWithExp(nowSec() - 60));
    localStorage.setItem('auth_client', JSON.stringify(CLIENT));

    boot();

    await waitFor(() => expect(screen.getByTestId('auth')).toHaveTextContent('false'));
    expect(localStorage.getItem('jwt_token')).toBeNull();
    expect(localStorage.getItem('auth_client')).toBeNull();
  });

  it('clears a half-written session (client stored, token gone)', async () => {
    localStorage.setItem('auth_client', JSON.stringify(CLIENT));

    boot();

    await waitFor(() => expect(screen.getByTestId('auth')).toHaveTextContent('false'));
    expect(localStorage.getItem('auth_client')).toBeNull();
  });

  it('leaves a guest alone', async () => {
    boot();

    await waitFor(() => expect(screen.getByTestId('auth')).toHaveTextContent('false'));
  });
});
