import React from 'react';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import EditProfileModal from '../EditProfileModal';

jest.mock('../../../../core/context/LanguageContext', () => ({
  useLanguage: () => ({
    translations: {
      Profile: {
        ProfileModal: {
          title: 'Modifier le profil',
          picture: 'Photo de profil',
          upload: 'Cliquez pour télécharger',
          upload2: 'PNG, JPG, WEBP ou HEIC jusqu\'à 10 Mo',
          date: 'Date de naissance',
          phone: 'Numéro de téléphone',
          cancel: 'Annuler',
          save: 'Enregistrer',
          saving: 'Sauvegarde...',
          error: 'Impossible de mettre à jour le profil',
        },
      },
    },
  }),
}));

const CLIENT: any = {
  _id: 'c1',
  clientId: 'c1',
  clientname: 'Amina',
  email: 'a@example.com',
  phoneNumber: '+212612345678',
  profilePicture: 'profile-1.jpg',
  createdAt: '2024-01-01T00:00:00.000Z',
};

/** Réponse de /me pendant l'amorçage, puis réponse du POST. */
const mockFetch = (updateResponse: any) => {
  const calls: Array<{ url: string; init?: any }> = [];
  (global as any).fetch = jest.fn((url: string, init?: any) => {
    calls.push({ url, init });
    if (String(url).includes('/api/client/auth/me')) {
      return Promise.resolve({ ok: true, json: async () => CLIENT });
    }
    return Promise.resolve(updateResponse);
  });
  return calls;
};

const okUpdate = {
  ok: true,
  json: async () => ({ message: 'ok', client: { ...CLIENT } }),
};

const renderModal = (onUpdate = jest.fn()) => {
  render(
    <EditProfileModal isOpen client={CLIENT} onClose={jest.fn()} onUpdate={onUpdate} />
  );
  return onUpdate;
};

const phoneInput = () => screen.getByPlaceholderText('+212 XXXXXXXXX') as HTMLInputElement;
const save = () => screen.getByRole('button', { name: 'Enregistrer' });
const postBody = (calls: any[]): FormData =>
  calls.find((c) => c.url.includes('/profile/update')).init.body;

beforeEach(() => {
  localStorage.setItem('jwt_token', 'token');
  jest.clearAllMocks();
});

describe('téléphone', () => {
  /**
   * La régression verrouillée : l'ancien formateur tronquait à 9 caractères après avoir
   * seulement retiré un éventuel « 212 ». Un national à 10 chiffres — « 0612345678 », la
   * forme que tout le monde tape — devenait « 061234567 » et était enregistré tel quel.
   */
  it('enregistre un national à 10 chiffres en entier', async () => {
    const calls = mockFetch(okUpdate);
    renderModal();
    await waitFor(() => expect(phoneInput().value).toBe('+212 612345678'));

    fireEvent.change(phoneInput(), { target: { value: '0700112233' } });
    expect(phoneInput().value).toBe('+212 700112233');

    fireEvent.click(save());

    await waitFor(() => expect(calls.some((c) => c.url.includes('/profile/update'))).toBe(true));
    expect(postBody(calls).get('phoneNumber')).toBe('+212700112233');
  });

  it('permet d\'effacer le numéro (une valeur vide est bien envoyée)', async () => {
    const calls = mockFetch(okUpdate);
    renderModal();
    await waitFor(() => expect(phoneInput().value).toBe('+212 612345678'));

    fireEvent.change(phoneInput(), { target: { value: '' } });
    fireEvent.click(save());

    await waitFor(() => expect(calls.some((c) => c.url.includes('/profile/update'))).toBe(true));
    expect(postBody(calls).get('phoneNumber')).toBe('');
  });

  it('refuse un numéro incomplet sans appeler l\'API', async () => {
    const calls = mockFetch(okUpdate);
    renderModal();
    await waitFor(() => expect(phoneInput().value).toBe('+212 612345678'));

    fireEvent.change(phoneInput(), { target: { value: '0612' } });
    fireEvent.click(save());

    expect(await screen.findByText(/Numéro de téléphone invalide/i)).toBeInTheDocument();
    expect(calls.some((c) => c.url.includes('/profile/update'))).toBe(false);
  });

  /**
   * Une session Google ne contient ni téléphone ni date de naissance. Si la modale renvoyait
   * systématiquement ses champs, un client venu changer sa photo effacerait son propre numéro.
   */
  it('n\'envoie pas les champs non modifiés', async () => {
    const calls = mockFetch(okUpdate);
    renderModal();
    await waitFor(() => expect(phoneInput().value).toBe('+212 612345678'));

    fireEvent.click(save());

    await waitFor(() => expect(calls.some((c) => c.url.includes('/profile/update'))).toBe(true));
    const body = postBody(calls);
    expect(body.get('phoneNumber')).toBeNull();
    expect(body.get('dateOfBirth')).toBeNull();
  });
});

describe('nom et présentation', () => {
  const nameInput = () => screen.getByLabelText('Nom complet') as HTMLInputElement;
  const bioInput = () => screen.getByLabelText('À propos de moi') as HTMLTextAreaElement;

  it('envoie le nom et la bio modifiés, normalisés', async () => {
    const calls = mockFetch(okUpdate);
    renderModal();
    await waitFor(() => expect(nameInput().value).toBe('Amina'));

    fireEvent.change(nameInput(), { target: { value: '  Amina   Benali ' } });
    fireEvent.change(bioInput(), { target: { value: '  Je voyage souvent.  ' } });
    fireEvent.click(save());

    await waitFor(() => expect(calls.some((c) => c.url.includes('/profile/update'))).toBe(true));
    const body = postBody(calls);
    expect(body.get('clientname')).toBe('Amina Benali');
    expect(body.get('bio')).toBe('Je voyage souvent.');
  });

  it('refuse un nom vide sans appeler l\'API', async () => {
    const calls = mockFetch(okUpdate);
    renderModal();
    await waitFor(() => expect(nameInput().value).toBe('Amina'));

    fireEvent.change(nameInput(), { target: { value: '  ' } });
    fireEvent.click(save());

    expect(await screen.findByText(/Le nom doit contenir/i)).toBeInTheDocument();
    expect(calls.some((c) => c.url.includes('/profile/update'))).toBe(false);
  });

  it('borne la présentation à 500 caractères dès la saisie', async () => {
    mockFetch(okUpdate);
    renderModal();
    await waitFor(() => expect(nameInput().value).toBe('Amina'));

    fireEvent.change(bioInput(), { target: { value: 'a'.repeat(600) } });

    expect(bioInput().value).toHaveLength(500);
  });

  it('n\'envoie ni le nom ni la bio quand ils n\'ont pas changé', async () => {
    const calls = mockFetch(okUpdate);
    renderModal();
    await waitFor(() => expect(nameInput().value).toBe('Amina'));

    fireEvent.change(phoneInput(), { target: { value: '0700112233' } });
    fireEvent.click(save());

    await waitFor(() => expect(calls.some((c) => c.url.includes('/profile/update'))).toBe(true));
    const body = postBody(calls);
    expect(body.get('clientname')).toBeNull();
    expect(body.get('bio')).toBeNull();
  });
});

describe('erreurs serveur', () => {
  /**
   * L'API n'a pas de gestionnaire d'erreurs global : un rejet multer ou un 502 de proxy
   * répond en HTML. `response.json()` plantait alors sur « Unexpected token '<' », affiché
   * tel quel à l'utilisateur.
   */
  it('affiche un message lisible quand la réponse n\'est pas du JSON', async () => {
    mockFetch({
      ok: false,
      json: async () => { throw new SyntaxError("Unexpected token '<'"); },
    });
    renderModal();
    await waitFor(() => expect(phoneInput().value).toBe('+212 612345678'));

    fireEvent.change(phoneInput(), { target: { value: '0700112233' } });
    fireEvent.click(save());

    expect(
      await screen.findByText('Impossible de mettre à jour le profil')
    ).toBeInTheDocument();
    expect(screen.queryByText(/Unexpected token/)).not.toBeInTheDocument();
  });

  it('affiche le message JSON de l\'API (photo trop lourde)', async () => {
    mockFetch({
      ok: false,
      json: async () => ({ message: "L'image est trop volumineuse (maximum 10 Mo).", code: 'IMAGE_TOO_LARGE' }),
    });
    renderModal();
    await waitFor(() => expect(phoneInput().value).toBe('+212 612345678'));

    fireEvent.change(phoneInput(), { target: { value: '0700112233' } });
    fireEvent.click(save());

    expect(await screen.findByText(/trop volumineuse/i)).toBeInTheDocument();
  });
});

describe('amorçage', () => {
  it('se resynchronise sur /me plutôt que de faire confiance à la session locale', async () => {
    const calls: any[] = [];
    (global as any).fetch = jest.fn((url: string, init?: any) => {
      calls.push({ url, init });
      if (String(url).includes('/api/client/auth/me')) {
        return Promise.resolve({
          ok: true,
          json: async () => ({ ...CLIENT, phoneNumber: '+212655555555' }),
        });
      }
      return Promise.resolve(okUpdate);
    });

    // La session locale (Google) ne connaît pas le numéro : il doit venir de /me.
    render(
      <EditProfileModal
        isOpen
        client={{ ...CLIENT, phoneNumber: undefined }}
        onClose={jest.fn()}
        onUpdate={jest.fn()}
      />
    );

    await waitFor(() => expect(phoneInput().value).toBe('+212 655555555'));
  });

  it('reste utilisable si /me échoue', async () => {
    (global as any).fetch = jest.fn(() => Promise.reject(new Error('offline')));

    renderModal();

    await waitFor(() => expect(phoneInput().value).toBe('+212 612345678'));
  });
});
