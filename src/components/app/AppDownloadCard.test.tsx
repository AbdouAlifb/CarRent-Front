import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderToString } from 'react-dom/server';
import { APP_STORE_URL, PLAY_STORE_URL } from '@/app/shell/promos/promoRules';
import { homeJsonLd, mobileApplicationJsonLd } from '@/features/content/seo';
import { track, trackCustom } from '@/services/analytics';
import { AppDownloadCard } from './AppDownloadCard';

vi.mock('@/services/analytics', async (orig) => ({
  ...(await orig<object>()),
  track: vi.fn(),
  trackCustom: vi.fn(),
}));

describe('AppDownloadCard (client app card, 12 000 downloads)', () => {
  afterEach(() => vi.clearAllMocks());

  it('shows the figure and one short line, no rating', () => {
    render(<AppDownloadCard page="home" />);
    expect(screen.getByRole('heading', { level: 2, name: 'Plus de 12 000 téléchargements' })).toBeInTheDocument();
    expect(screen.getByText('Réservez voitures, motos et expériences depuis votre téléphone.')).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/avis|note|étoile|—/i);
  });

  it('links straight to both stores with French labels, in a new tab', () => {
    render(<AppDownloadCard page="home" />);
    const apple = screen.getByRole('link', { name: 'Télécharger Cardnd dans l’App Store' });
    const play = screen.getByRole('link', { name: 'Télécharger Cardnd sur Google Play' });
    expect(apple).toHaveAttribute('href', APP_STORE_URL);
    expect(play).toHaveAttribute('href', PLAY_STORE_URL);
    for (const a of [apple, play]) {
      expect(a).toHaveAttribute('target', '_blank');
      expect(a.getAttribute('rel')).toContain('noopener');
    }
  });

  it('is in the server-rendered HTML (what crawlers get), text and both links', () => {
    const html = renderToString(<AppDownloadCard page="home" />);
    expect(html).toContain('Plus de 12 000 téléchargements');
    expect(html).toContain(`href="${APP_STORE_URL}"`);
    expect(html).toContain(`href="${PLAY_STORE_URL.replace(/&/g, '&amp;')}"`);
  });

  it('a badge tap sends AppStoreClick, never the agency Lead', async () => {
    const user = userEvent.setup();
    render(<AppDownloadCard page="landing" />);
    const play = screen.getByRole('link', { name: 'Télécharger Cardnd sur Google Play' });
    play.addEventListener('click', (e) => e.preventDefault());
    await user.click(play);
    expect(trackCustom).toHaveBeenCalledWith('AppStoreClick', {
      audience: 'client',
      source: 'landing_card',
      content_name: 'googlePlay',
    });
    expect(track).not.toHaveBeenCalled();
  });
});

describe('home MobileApplication JSON-LD', () => {
  it('names both stores and both systems, free, without aggregateRating', () => {
    const app = mobileApplicationJsonLd() as Record<string, unknown>;
    expect(app['@type']).toBe('MobileApplication');
    expect(app.operatingSystem).toBe('iOS, Android');
    expect(app.downloadUrl).toEqual([APP_STORE_URL, PLAY_STORE_URL]);
    expect(app).not.toHaveProperty('aggregateRating');
    expect(app).not.toHaveProperty('review');
    expect(app.offers).toMatchObject({ price: '0', priceCurrency: 'MAD' });
  });

  it('is in the home data exactly once', () => {
    const types = homeJsonLd().map((o) => (o as { '@type': string })['@type']);
    expect(types).toEqual(['Organization', 'WebSite', 'MobileApplication']);
  });
});
