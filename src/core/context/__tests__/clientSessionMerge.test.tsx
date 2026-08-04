import React from 'react';
import { render, screen, waitFor, act } from '@testing-library/react';
import axios from 'axios';
import { AuthProvider, useAuth } from '../AuthContext';

// `axiosInstance` (importé indirectement via authService) appelle `axios.create()` au
// chargement du module : le mock doit donc fournir une instance avec ses intercepteurs.
jest.mock('axios', () => {
  const instance = {
    interceptors: {
      request: { use: jest.fn() },
      response: { use: jest.fn() },
    },
    defaults: { headers: { common: {} } },
    get: jest.fn(),
    post: jest.fn(),
  };
  return {
    __esModule: true,
    default: {
      create: jest.fn(() => instance),
      get: jest.fn(),
      post: jest.fn(),
      defaults: { headers: { common: {} } },
    },
  };
});

const mockedAxios = axios as jest.Mocked<typeof axios>;

const tokenWithExp = (expSeconds: number) =>
  `x.${btoa(JSON.stringify({ clientId: 'c1', exp: expSeconds }))}.y`;
const nowSec = () => Math.floor(Date.now() / 1000);

/**
 * Session écrite par /login : la clé d'identité s'appelle `clientId`. Plusieurs pages en
 * dépendent strictement (userbookings.tsx : `if (client && client.clientId)`).
 */
const SESSION = {
  clientId: 'c1',
  clientname: 'Amina',
  email: 'a@example.com',
  phoneNumber: '+212612345678',
  profilePicture: 'profile-1.jpg',
  partnerStatus: 'approved',
};

let api: any;
const Probe = () => {
  api = useAuth();
  const c: any = api.client;
  return (
    <div>
      <span data-testid="clientId">{c?.clientId ?? ''}</span>
      <span data-testid="phone">{c?.phoneNumber ?? ''}</span>
      <span data-testid="picture">{c?.profilePicture ?? ''}</span>
      <span data-testid="partner">{c?.partnerStatus ?? ''}</span>
    </div>
  );
};

const boot = () => {
  localStorage.setItem('jwt_token', tokenWithExp(nowSec() + 3600));
  localStorage.setItem('auth_client', JSON.stringify(SESSION));
  return render(
    <AuthProvider>
      <Probe />
    </AuthProvider>
  );
};

beforeEach(() => {
  localStorage.clear();
  jest.clearAllMocks();
});

describe('updateClient — fusion et non remplacement', () => {
  /**
   * La régression verrouillée : `POST /profile/update` renvoyait le document Mongo brut, qui
   * porte `_id` et non `clientId`. `updateClient` remplaçait la session par cette réponse, donc
   * une simple sauvegarde de profil supprimait `clientId` du localStorage — et l'historique des
   * réservations cessait de se charger jusqu'à la reconnexion.
   */
  it('conserve clientId quand la réponse ne porte que _id', async () => {
    boot();
    await waitFor(() => expect(screen.getByTestId('clientId')).toHaveTextContent('c1'));

    act(() => {
      api.updateClient({ _id: 'c1', clientname: 'Amina', phoneNumber: '+212700000000' } as any);
    });

    await waitFor(() =>
      expect(screen.getByTestId('phone')).toHaveTextContent('+212700000000')
    );
    expect(screen.getByTestId('clientId')).toHaveTextContent('c1');
    expect(JSON.parse(localStorage.getItem('auth_client') as string).clientId).toBe('c1');
  });

  it('conserve les champs absents de la réponse (partnerStatus, photo)', async () => {
    boot();
    await waitFor(() => expect(screen.getByTestId('clientId')).toHaveTextContent('c1'));

    act(() => {
      api.updateClient({ clientId: 'c1', phoneNumber: '+212700000000' } as any);
    });

    await waitFor(() =>
      expect(screen.getByTestId('phone')).toHaveTextContent('+212700000000')
    );
    expect(screen.getByTestId('partner')).toHaveTextContent('approved');
    expect(screen.getByTestId('picture')).toHaveTextContent('profile-1.jpg');
  });
});

describe('refreshClientData — /me est la source de vérité', () => {
  it('recharge le profil depuis /me et le persiste', async () => {
    mockedAxios.get.mockResolvedValue({
      status: 200,
      data: {
        clientId: 'c1',
        _id: 'c1',
        clientname: 'Amina B.',
        email: 'a@example.com',
        phoneNumber: '+212655555555',
        profilePicture: 'profile-2.jpg',
      },
    } as any);

    boot();
    await waitFor(() => expect(screen.getByTestId('clientId')).toHaveTextContent('c1'));

    await act(async () => {
      await api.refreshClientData();
    });

    expect(mockedAxios.get).toHaveBeenCalledWith(
      expect.stringContaining('/api/client/auth/me'),
      expect.anything()
    );
    expect(screen.getByTestId('phone')).toHaveTextContent('+212655555555');
    expect(screen.getByTestId('picture')).toHaveTextContent('profile-2.jpg');
    // Champ absent de /me : il ne doit pas disparaître de la session.
    expect(screen.getByTestId('partner')).toHaveTextContent('approved');
  });

  it('ne casse pas la session quand /me échoue', async () => {
    mockedAxios.get.mockRejectedValue(new Error('network down'));

    boot();
    await waitFor(() => expect(screen.getByTestId('clientId')).toHaveTextContent('c1'));

    await act(async () => {
      await api.refreshClientData();
    });

    expect(screen.getByTestId('clientId')).toHaveTextContent('c1');
    expect(screen.getByTestId('phone')).toHaveTextContent('+212612345678');
  });
});
