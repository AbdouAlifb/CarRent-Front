import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { paths } from '@/app/paths';
import { APP_STORE_URL } from '@/app/shell/promos/promoRules';
import { getT } from '@/i18n';
import { staticHeads } from '@/prerender/heads';
import { track } from '@/services/analytics';
import { EXTRAS, FEATURES, OPTION_MONTHLY, PLANS, SOFTWARE_FAQ } from '../content';
import { messages } from '../i18n';
import { partnerSeo, softwareFaq, softwareSeo } from '../seo';
import SoftwarePage from './SoftwarePage';

vi.mock('@/services/analytics', async (orig) => ({
  ...(await orig<object>()),
  track: vi.fn(),
}));

function renderPage() {
  render(
    <MemoryRouter initialEntries={[paths.agencySoftware]}>
      <SoftwarePage />
    </MemoryRouter>,
  );
}

type Node = Record<string, unknown>;
const byType = (list: object[], type: string) => list.find((o) => (o as Node)['@type'] === type) as Node | undefined;

describe('SoftwarePage (Decision 126: agency software page for search engines)', () => {
  afterEach(() => vi.clearAllMocks());

  it('has one h1 with the searched words', () => {
    renderPage();
    const h1 = screen.getAllByRole('heading', { level: 1 });
    expect(h1).toHaveLength(1);
    expect(h1[0]).toHaveTextContent('Logiciel de gestion pour agence de location.');
  });

  it('shows every live feature with its app screen, and the extras', () => {
    renderPage();
    const t = getT(messages, 'fr');
    for (const f of FEATURES) {
      const card = screen.getByRole('heading', { level: 3, name: t(`soft.feature.${f.id}.title`) }).closest('li');
      if (!card) throw new Error(f.id);
      const img = within(card).getByRole('img');
      expect(img).toHaveAttribute('src', f.image);
      expect(img.getAttribute('alt')).not.toBe('');
      expect(img).toHaveAttribute('loading', 'lazy');
    }
    for (const x of EXTRAS) expect(screen.getByRole('heading', { name: t(`soft.extra.${x.id}.title`) })).toBeInTheDocument();
  });

  it('never advertises a feature that is off in production', () => {
    renderPage();
    const text = document.body.textContent ?? '';
    for (const off of [/factur/i, /amende/i, /signature à distance/i, /scan/i, /import/i, /rôle/i, /dans le monde/i])
      expect(text).not.toMatch(off);
  });

  it('shows the prices (MAD, no tax line), the option, the trial terms and who can sign up', () => {
    renderPage();
    const pricing = screen.getByRole('heading', { name: /Des tarifs simples/ }).closest('section');
    if (!pricing) throw new Error('pricing');
    for (const p of PLANS) expect(within(pricing).getByText(`${p.monthly} MAD`)).toBeInTheDocument();
    expect(within(pricing).getByText(new RegExp(`${OPTION_MONTHLY} MAD de plus par mois`))).toBeInTheDocument();
    // 2026-12-20: 15-day trial; a saved card is charged at the trial end, cancel before = nothing taken.
    expect(within(pricing).getByText(/15 jours gratuits/)).toBeInTheDocument();
    expect(within(pricing).getByText(/Vous enregistrez une carte à l’inscription \(0 MAD\).*Résiliez avant et rien n’est prélevé/)).toBeInTheDocument();
    expect(pricing.textContent).not.toMatch(/TTC|TVA/);
    expect(within(pricing).getByText(/ICE et votre registre de commerce/)).toBeInTheDocument();
  });

  it('links to the sign-up guide and both stores; a badge click is a Lead of this page', async () => {
    const user = userEvent.setup();
    renderPage();
    expect(screen.getByRole('link', { name: /Voir le guide d’inscription/ })).toHaveAttribute('href', paths.partner);
    const apple = screen.getAllByRole('link', { name: 'Télécharger Cardnd dans l’App Store' });
    expect(apple).toHaveLength(2);
    const [hero] = apple;
    if (!hero) throw new Error('hero badge');
    expect(hero).toHaveAttribute('href', APP_STORE_URL);
    hero.addEventListener('click', (e) => e.preventDefault());
    await user.click(hero);
    expect(track).toHaveBeenCalledWith('Lead', {
      lead_type: 'agency',
      source: 'agency_software_hero',
      content_name: 'appStore',
    });
  });

  it('shows the FAQ it marks up', () => {
    renderPage();
    const items = softwareFaq(getT(messages, 'fr'));
    expect(items).toHaveLength(SOFTWARE_FAQ.length);
    for (const it of items) expect(screen.getByRole('button', { name: it.q })).toBeInTheDocument();
  });
});

describe('agency pages: heads and structured data', () => {
  it('software page: title, description without prices, SoftwareApplication offers = the plans shown, no rating', () => {
    const h = softwareSeo();
    expect(h.path).toBe('/logiciel-location-voiture');
    expect(h.title).toMatch(/^Logiciel de gestion pour agence de location/);
    expect(h.description).not.toMatch(/MAD|\d{3}/);
    expect(h.description.length).toBeLessThanOrEqual(170);
    const app = byType(h.jsonLd, 'SoftwareApplication');
    expect(app).toMatchObject({ applicationCategory: 'BusinessApplication', operatingSystem: 'iOS, Android' });
    const prices = (app?.offers as Node[]).map((o) => Number(o.price));
    expect(prices).toEqual([...PLANS.map((p) => p.monthly), ...PLANS.map((p) => p.monthly + OPTION_MONTHLY)]);
    for (const o of app?.offers as Node[]) expect(o.priceCurrency).toBe('MAD');
    expect(JSON.stringify(h.jsonLd)).not.toMatch(/aggregateRating|review/i);
    const faq = byType(h.jsonLd, 'FAQPage');
    expect((faq?.mainEntity as unknown[]).length).toBe(SOFTWARE_FAQ.length);
    expect(byType(h.jsonLd, 'BreadcrumbList')).toBeDefined();
  });

  it('/join-us: the price answer names the real prices (the app shows none), FAQPage marked up', () => {
    const h = partnerSeo();
    const faq = byType(h.jsonLd, 'FAQPage');
    const text = JSON.stringify(faq);
    expect(text).not.toMatch(/affichés dans l’application/);
    for (const p of PLANS) expect(text).toContain(`${p.monthly} MAD par mois`);
    expect(text).not.toMatch(/TTC|30 premiers jours/);
  });

  it('both agency pages are prerendered with their JSON-LD', () => {
    const heads = staticHeads();
    for (const path of [paths.partner, paths.agencySoftware]) {
      const h = heads.find((x) => x.path === path);
      expect(h?.title).toMatch(/ · Cardnd$/);
      expect(h?.jsonLd?.length).toBeGreaterThan(0);
    }
  });
});
