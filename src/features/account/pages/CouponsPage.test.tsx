import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { PreferencesProvider } from '@/app/state/preferences';
import { ToastProvider } from '@/design-system';
import { setLocale } from '@/i18n';
import type { ClientCoupon, MyCoupons } from '@/services/domain';
import CouponsPage from './CouponsPage';

const state: { mine: MyCoupons | undefined } = { mine: undefined };

vi.mock('@/services/queries', async (orig) => ({
  ...(await orig<object>()),
  useSession: () => ({ data: { id: 'c1' }, isPending: false }),
  useMyCoupons: () => ({ data: state.mine, isPending: false, isError: false, refetch: vi.fn() }),
}));

const base = (over: Partial<MyCoupons> = {}): MyCoupons => ({
  enabled: true,
  amountMad: 50,
  minRentalSubtotalMad: 400,
  minOnlineChargeMad: 20,
  welcome: { eligible: false, amountMad: 50, code: 'CDN-BIENVENUE' },
  coupons: [],
  ...over,
});
const coupon = (over: Partial<ClientCoupon>): ClientCoupon => ({
  id: over.code ?? 'x',
  kind: 'share',
  code: 'CDN-K7M4PQ',
  amountMad: 50,
  expiresAt: '2027-06-30T10:00:00.000Z',
  issuedAt: '2026-12-30T10:00:00.000Z',
  state: 'active',
  friendsCount: 0,
  shareable: true,
  shareUrl: 'https://cardnd.com/?coupon=CDN-K7M4PQ',
  ...over,
});

function renderPage(mine: MyCoupons) {
  state.mine = mine;
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <PreferencesProvider>
          <ToastProvider>
            <CouponsPage />
          </ToastProvider>
        </PreferencesProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const card = (kind: string) => {
  const el = document.querySelector(`[data-coupon="${kind}"]`);
  if (!(el instanceof HTMLElement)) throw new Error(`no ${kind} card`);
  return within(el);
};

describe('CouponsPage (v1.1)', () => {
  afterEach(() => setLocale('fr'));

  it('a new client sees the welcome offer, applied automatically', () => {
    renderPage(base({ welcome: { eligible: true, amountMad: 50, code: 'CDN-BIENVENUE' } }));
    const w = card('welcome');
    expect(w.getByText('Offre de bienvenue · 50 MAD')).toBeInTheDocument();
    expect(w.getByText('Appliquée automatiquement à votre première réservation, dès 400 MAD.')).toBeInTheDocument();
  });

  it('reward cards: amount, code, state chip, validity, auto-use note', () => {
    renderPage(
      base({
        coupons: [
          coupon({ id: 'r1', kind: 'reward', code: 'CDN-R8W2ZX', state: 'available', shareable: false, shareUrl: null }),
          coupon({ id: 'r2', kind: 'reward', code: 'CDN-USED00', state: 'used', shareable: false, shareUrl: null }),
        ],
      }),
    );
    const cards = document.querySelectorAll('[data-coupon="reward"]');
    expect(cards).toHaveLength(2);
    const live = within(cards[0] as HTMLElement);
    expect(live.getByText('Coupon 50 MAD')).toBeInTheDocument();
    expect(live.getByText('CDN-R8W2ZX')).toBeInTheDocument();
    expect(live.getByText('Disponible')).toBeInTheDocument();
    expect(live.getByText('Valable jusqu’au 30/06/2027')).toBeInTheDocument();
    expect(live.getByText('Utilisé automatiquement à votre prochaine réservation.')).toBeInTheDocument();
    const used = within(cards[1] as HTMLElement);
    expect(used.getByText('Utilisé')).toBeInTheDocument();
    expect(used.queryByText('Utilisé automatiquement à votre prochaine réservation.')).toBeNull();
  });

  it('the share card: what friends get, friends count, share and copy', () => {
    const { unmount } = renderPage(base({ coupons: [coupon({ friendsCount: 0 })] }));
    let s = card('share');
    expect(s.getByText('Votre code à partager')).toBeInTheDocument();
    expect(s.getByText('CDN-K7M4PQ')).toBeInTheDocument();
    expect(
      s.getByText(
        'Vos amis ont 50 MAD sur leur première réservation. Vous recevez 50 MAD pour chaque ami qui réserve.',
      ),
    ).toBeInTheDocument();
    expect(s.queryByText(/a réservé|ont réservé/)).toBeNull();
    expect(s.getByRole('button', { name: /Partager/ })).toBeInTheDocument();
    expect(s.getByRole('button', { name: 'Copier le code' })).toBeInTheDocument();
    unmount();

    const { unmount: u2 } = renderPage(base({ coupons: [coupon({ friendsCount: 1 })] }));
    expect(card('share').getByText('1 ami a réservé')).toBeInTheDocument();
    u2();
    renderPage(base({ coupons: [coupon({ friendsCount: 3 })] }));
    s = card('share');
    expect(s.getByText('3 amis ont réservé')).toBeInTheDocument();
  });

  it('an expired share code: no share actions', () => {
    renderPage(base({ coupons: [coupon({ state: 'expired', shareable: false })] }));
    const s = card('share');
    expect(s.getByText('Expiré')).toBeInTheDocument();
    expect(s.queryByRole('button', { name: /Partager/ })).toBeNull();
  });

  it('order: welcome, reward to use, share code', () => {
    renderPage(
      base({
        welcome: { eligible: true, amountMad: 50, code: 'CDN-BIENVENUE' },
        coupons: [
          coupon({ id: 's' }),
          coupon({ id: 'r', kind: 'reward', code: 'CDN-R8W2ZX', state: 'available', shareable: false, shareUrl: null }),
        ],
      }),
    );
    const kinds = Array.from(document.querySelectorAll('[data-coupon]')).map((e) => e.getAttribute('data-coupon'));
    expect(kinds).toEqual(['welcome', 'reward', 'share']);
  });

  it('empty: the share code arrives after the first accepted booking', () => {
    renderPage(base());
    expect(
      screen.getByText('Votre code à partager arrive après votre première réservation acceptée.'),
    ).toBeInTheDocument();
  });

  it('in English', () => {
    setLocale('en');
    renderPage(base({ welcome: { eligible: true, amountMad: 50, code: 'CDN-BIENVENUE' } }));
    expect(card('welcome').getByText('Welcome offer · 50 MAD')).toBeInTheDocument();
  });
});
