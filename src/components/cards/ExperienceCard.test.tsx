import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { PreferencesProvider } from '@/app/state/preferences';
import { ToastProvider } from '@/design-system';
import { setLocale } from '@/i18n';
import type { ExperienceSummary } from '@/services/domain';
import { ExperienceCard } from './ExperienceCard';

const summary = (over: Partial<ExperienceSummary> = {}): ExperienceSummary => ({
  id: 'x1',
  title: 'Balade à dos de dromadaire',
  category: 'Nature',
  city: 'Essaouira',
  image: '',
  imageAlt: '',
  duration: '2 h',
  durationMinutes: 120,
  groupLabel: 'Jusqu’à 8 pers.',
  fromPrice: 400,
  priceUnit: 'person',
  ...over,
});

function renderCard(e: ExperienceSummary) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={qc}>
      <PreferencesProvider>
        <ToastProvider>
          <MemoryRouter>
            <ExperienceCard experience={e} />
          </MemoryRouter>
        </ToastProvider>
      </PreferencesProvider>
    </QueryClientProvider>,
  );
}

const S = '[\\s\\u00a0\\u202f]';

describe('ExperienceCard (API-ACT-1)', () => {
  afterEach(() => setLocale('fr'));

  it('shows the clients’ rating when there is one', () => {
    renderCard(summary({ rating: { average: 4.5, count: 2 } }));
    expect(screen.getByText('4,5 (2)')).toBeInTheDocument();
    expect(
      screen.getByRole('button', {
        name: new RegExp(`^Balade à dos de dromadaire, dès 400${S}MAD / pers\\., noté 4,5 sur 5 \\(2 avis\\)$`),
      }),
    ).toBeInTheDocument();
  });

  it('no rating → nothing (no invented score); the name stays «title, dès price unit»', () => {
    renderCard(summary());
    expect(screen.queryByText(/\(\d+\)$/)).toBeNull();
    expect(screen.getByRole('button', { name: new RegExp(`^Balade à dos de dromadaire, dès 400${S}MAD / pers\\.$`) })).toBeInTheDocument();
  });

  it('an unpriced activity shows no price, never 0', () => {
    renderCard(summary({ fromPrice: null, compareAt: 500 }));
    expect(screen.queryByText('dès', { exact: false })).toBeNull();
    expect(screen.queryByText(/0\sMAD/)).toBeNull();
    expect(screen.getByRole('button', { name: 'Balade à dos de dromadaire' })).toBeInTheDocument();
  });

  it('English: «rated 4.5 out of 5 (1 review)»', () => {
    setLocale('en');
    renderCard(summary({ rating: { average: 4.5, count: 1 } }));
    expect(screen.getByText('4.5 (1)')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /^Balade à dos de dromadaire, from 400\sMAD \/ person, rated 4\.5 out of 5 \(1 review\)$/ }),
    ).toBeInTheDocument();
  });
});
