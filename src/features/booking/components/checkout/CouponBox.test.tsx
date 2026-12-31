import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { PreferencesProvider } from '@/app/state/preferences';
import { setLocale } from '@/i18n';
import type { BestCoupon, CouponCheck } from '@/services/domain';
import { CouponBox, type CouponBoxProps } from './CouponBox';

const welcome: BestCoupon = { code: 'CDN-BIENVENUE', amountMad: 50, role: 'welcome', expiresAt: '' };
const reward: BestCoupon = { code: 'CDN-R8W2ZX', amountMad: 50, role: 'reward', expiresAt: '' };

/** The page's side of the box: the field value and the applied coupon (what the booking would send). */
function Harness(p: Partial<CouponBoxProps> & { initial?: string; spy?: (c: CouponCheck | null) => void }) {
  const [value, setValue] = useState(p.initial ?? '');
  const [applied, setApplied] = useState<CouponCheck | null>(null);
  const [error, setError] = useState<string | null>(null);
  return (
    <CouponBox
      {...p}
      value={value}
      onChange={setValue}
      error={error ?? p.error}
      onError={setError}
      applied={applied}
      onApplied={(c) => {
        setApplied(c);
        p.spy?.(c);
      }}
    />
  );
}

function show(p: Partial<CouponBoxProps> & { initial?: string; spy?: (c: CouponCheck | null) => void }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <PreferencesProvider>
        <Harness {...p} />
      </PreferencesProvider>
    </QueryClientProvider>,
  );
}

const status = () => screen.getByRole('status');

describe('CouponBox: the /best code is applied by default (v1.1)', () => {
  afterEach(() => setLocale('fr'));

  it('applies the welcome offer, « Retirer » removes it, « Utiliser l’offre de bienvenue » puts it back', async () => {
    const spy = vi.fn();
    show({ offer: welcome, spy });
    expect(status()).toHaveTextContent('Offre de bienvenue');
    expect(status()).not.toHaveTextContent('CDN-BIENVENUE');
    expect(status()).toHaveTextContent(/−50/);
    expect(spy).toHaveBeenLastCalledWith(
      expect.objectContaining({ code: 'CDN-BIENVENUE', kind: 'referral', role: 'welcome', amountMad: 50 }),
    );

    await userEvent.click(screen.getByRole('button', { name: 'Retirer' }));
    expect(spy).toHaveBeenLastCalledWith(null);
    expect(screen.queryByRole('status')).toBeNull();
    const again = screen.getByRole('button', { name: /^Utiliser l’offre de bienvenue \(−50/ });
    // Manual entry stays available (partner codes).
    expect(screen.getByRole('button', { name: 'Ajouter un code promo' })).toBeInTheDocument();

    await userEvent.click(again);
    expect(status()).toHaveTextContent('Offre de bienvenue');
    expect(spy).toHaveBeenLastCalledWith(expect.objectContaining({ code: 'CDN-BIENVENUE' }));
  });

  it('a reward code reads « Coupon parrainage », and « Utiliser mon coupon » once removed', async () => {
    show({ offer: reward });
    expect(status()).toHaveTextContent('Coupon parrainage');
    await userEvent.click(screen.getByRole('button', { name: 'Retirer' }));
    expect(screen.getByRole('button', { name: /^Utiliser mon coupon \(−50/ })).toBeInTheDocument();
  });

  it('shows the server amount (vehicles: may be under 50), none while the quote has not confirmed it', () => {
    const { unmount } = show({ offer: welcome, appliedAmountMad: 30 });
    expect(status()).toHaveTextContent(/−30/);
    expect(status()).not.toHaveTextContent(/−50/);
    unmount();
    show({ offer: welcome, appliedAmountMad: null });
    expect(status()).toHaveTextContent('Offre de bienvenue');
    expect(status()).not.toHaveTextContent(/−\d/);
  });

  it('the re-add link uses the quoted amount when known', async () => {
    show({ offer: welcome, offerAmountMad: 30, appliedAmountMad: 30 });
    await userEvent.click(screen.getByRole('button', { name: 'Retirer' }));
    expect(screen.getByRole('button', { name: /^Utiliser l’offre de bienvenue \(−30/ })).toBeInTheDocument();
  });

  it('never replaces a code the client already typed', () => {
    const spy = vi.fn();
    show({ offer: welcome, initial: 'BIENVENUE10', spy });
    expect(spy).not.toHaveBeenCalled();
    expect(screen.queryByRole('status')).toBeNull();
    expect(screen.getByLabelText('Code promo')).toHaveValue('BIENVENUE10');
  });

  it('nothing applied without an offer', () => {
    show({ offer: null });
    expect(screen.queryByRole('status')).toBeNull();
    expect(screen.getByRole('button', { name: 'Ajouter un code promo' })).toBeInTheDocument();
  });

  it('in English', () => {
    setLocale('en');
    show({ offer: welcome });
    expect(status()).toHaveTextContent('Welcome offer');
    expect(screen.getByRole('button', { name: 'Remove' })).toBeInTheDocument();
  });
});
