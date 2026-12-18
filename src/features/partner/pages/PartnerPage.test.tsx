import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { APP_STORE_URL, PLAY_STORE_URL } from '@/app/shell/promos/promoRules';
import { track } from '@/services/analytics';
import { STEPS } from '../content';
import PartnerPage from './PartnerPage';

vi.mock('@/services/analytics', async (orig) => ({
  ...(await orig<object>()),
  track: vi.fn(),
}));

function renderPage() {
  render(
    <MemoryRouter initialEntries={['/join-us']}>
      <PartnerPage />
    </MemoryRouter>,
  );
}

describe('PartnerPage (Decision 125: agencies go to the app)', () => {
  afterEach(() => vi.clearAllMocks());

  it('has no application form any more', () => {
    renderPage();
    expect(screen.getByRole('heading', { level: 1, name: /Votre agence, dans votre poche/ })).toBeInTheDocument();
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Envoyer ma demande/ })).not.toBeInTheDocument();
  });

  it('links both stores, in the hero and in the closing band, in a new tab', () => {
    renderPage();
    const apple = screen.getAllByRole('link', { name: 'Télécharger Cardnd dans l’App Store' });
    const play = screen.getAllByRole('link', { name: 'Télécharger Cardnd sur Google Play' });
    expect(apple).toHaveLength(2);
    expect(play).toHaveLength(2);
    for (const a of apple) expect(a).toHaveAttribute('href', APP_STORE_URL);
    for (const a of play) expect(a).toHaveAttribute('href', PLAY_STORE_URL);
    for (const a of [...apple, ...play]) {
      expect(a).toHaveAttribute('target', '_blank');
      expect(a.getAttribute('rel')).toContain('noopener');
    }
  });

  it('sends a Meta Pixel Lead with the store and the place clicked', async () => {
    const user = userEvent.setup();
    renderPage();
    const [heroPlay] = screen.getAllByRole('link', { name: 'Télécharger Cardnd sur Google Play' });
    if (!heroPlay) throw new Error('hero badge');
    heroPlay.addEventListener('click', (e) => e.preventDefault());
    await user.click(heroPlay);
    expect(track).toHaveBeenCalledWith('Lead', {
      lead_type: 'agency',
      source: 'join_us_hero',
      content_name: 'googlePlay',
    });
  });

  it('shows the guide: every step numbered, with its app screenshot', () => {
    renderPage();
    const guide = screen.getByRole('heading', { name: /Devenez agence Cardnd/ }).closest('section');
    if (!guide) throw new Error('guide section');
    const items = within(guide).getAllByRole('listitem');
    expect(items).toHaveLength(STEPS.length);
    items.forEach((item, i) => {
      expect(within(item).getByText(`Étape ${i + 1}`)).toBeInTheDocument();
      const img = within(item).getByRole('img');
      expect(img).toHaveAttribute('src', STEPS[i]?.image);
      expect(img.getAttribute('alt')).not.toBe('');
      expect(img).toHaveAttribute('loading', 'lazy');
    });
    const [first] = items;
    if (!first) throw new Error('first step');
    expect(within(first).getByText(/Vous êtes une agence \?/)).toBeInTheDocument();
  });

  it('links to the software page (features and prices, Decision 126)', () => {
    renderPage();
    expect(screen.getByRole('link', { name: /Toutes les fonctionnalités et les tarifs/ })).toHaveAttribute(
      'href',
      '/logiciel-location-voiture',
    );
  });

  it('keeps a contact link for questions', () => {
    renderPage();
    expect(screen.getByRole('link', { name: 'Contactez-nous' })).toHaveAttribute('href', '/contact-us');
  });
});
