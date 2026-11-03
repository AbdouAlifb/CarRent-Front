import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { api } from '@/services';
import { ApiError } from '@/services/api';
import { ContactForm } from './ContactForm';

function renderForm() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  render(
    <QueryClientProvider client={qc}>
      <ContactForm />
    </QueryClientProvider>,
  );
}

async function fill(user: ReturnType<typeof userEvent.setup>) {
  const name = screen.getByLabelText('Nom *');
  const email = screen.getByLabelText('E-mail *');
  // The demo session may prefill name and e-mail.
  await user.clear(name);
  await user.type(name, 'Salma Idrissi');
  await user.clear(email);
  await user.type(email, 'salma@example.com');
  await user.type(screen.getByLabelText('Téléphone'), '+212 600 000 000');
  await user.selectOptions(screen.getByLabelText('Sujet *'), 'Problème de paiement');
  await user.type(screen.getByLabelText('Message *'), 'Ma carte a été refusée au paiement.');
}

describe('ContactForm (P14)', () => {
  afterEach(() => vi.restoreAllMocks());

  it('validates in French before sending', async () => {
    const send = vi.spyOn(api.contact, 'send');
    const user = userEvent.setup();
    renderForm();
    await user.clear(screen.getByLabelText('Nom *'));
    await user.click(screen.getByRole('button', { name: /Envoyer le message/ }));
    expect(await screen.findByText('Indiquez votre nom.')).toBeInTheDocument();
    expect(screen.getByText('Choisissez un sujet.')).toBeInTheDocument();
    expect(send).not.toHaveBeenCalled();
  });

  it('sends the message with the urgent flag, then shows the sent state', async () => {
    const send = vi.spyOn(api.contact, 'send').mockResolvedValue(undefined);
    const user = userEvent.setup();
    renderForm();
    await fill(user);
    await user.click(screen.getByText('Ceci est un sujet urgent nécessitant une attention immédiate'));
    await user.click(screen.getByRole('button', { name: /Envoyer le message/ }));
    expect(await screen.findByRole('heading', { name: 'Message reçu' })).toBeInTheDocument();
    expect(send).toHaveBeenCalledWith({
      name: 'Salma Idrissi',
      email: 'salma@example.com',
      phone: '+212 600 000 000',
      subject: 'Problème de paiement',
      message: 'Ma carte a été refusée au paiement.',
      urgent: true,
    });
    await user.click(screen.getByRole('button', { name: 'Écrire un autre message' }));
    expect(screen.getByLabelText('Nom *')).toHaveValue('Salma Idrissi');
    expect(screen.getByLabelText('Message *')).toHaveValue('');
  });

  it('shows a server error inline and keeps the text', async () => {
    vi.spyOn(api.contact, 'send').mockRejectedValue(
      new ApiError('Échec de l’envoi du message. Réessayez dans un instant.', 'unavailable'),
    );
    const user = userEvent.setup();
    renderForm();
    await fill(user);
    await user.click(screen.getByRole('button', { name: /Envoyer le message/ }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Échec de l’envoi du message.');
    expect(screen.getByLabelText('Message *')).toHaveValue('Ma carte a été refusée au paiement.');
  });
});
