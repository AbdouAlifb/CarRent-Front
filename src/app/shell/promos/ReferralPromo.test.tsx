import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { setLocale } from '@/i18n';
import { ReferralPromo } from './ReferralPromo';
import type { ReferralVariant } from './promoRules';

const config = {
  enabled: true,
  welcomeEnabled: true,
  amountMad: 50,
  validityMonths: 6,
  minRentalSubtotalMad: 400,
  minOnlineChargeMad: 20,
};

function show(variant: ReferralVariant, onClose = vi.fn()) {
  render(
    <MemoryRouter initialEntries={['/']}>
      <Routes>
        <Route path="/" element={<ReferralPromo config={config} variant={variant} onClose={onClose} />} />
        <Route path="/user/coupons" element={<p>page coupons</p>} />
      </Routes>
    </MemoryRouter>,
  );
  return onClose;
}

describe('ReferralPromo (v1.1 variants)', () => {
  afterEach(() => setLocale('fr'));

  it('new client or visitor: 50 MAD off the first booking', async () => {
    const onClose = show({ kind: 'welcome', code: 'CDN-BIENVENUE' });
    expect(screen.getByRole('heading', { name: '50 MAD offerts sur votre première réservation' })).toBeInTheDocument();
    expect(
      screen.getByText('Réservez votre première location sur Cardnd : 50 MAD sont déduits automatiquement.'),
    ).toBeInTheDocument();
    expect(screen.getByText('Dès 400 MAD de location. Une offre par client.')).toBeInTheDocument();
    expect(screen.getByText('Bienvenue')).toBeInTheDocument();
    expect(screen.queryByText('CDN-BIENVENUE')).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Réserver' }));
    expect(onClose).toHaveBeenCalled();
    expect(screen.queryByText('page coupons')).toBeNull();
  });

  it('a friend’s link', () => {
    show({ kind: 'friend', code: 'CDN-K7M4PQ' });
    expect(screen.getByRole('heading', { name: 'Votre ami vous offre 50 MAD' })).toBeInTheDocument();
    expect(screen.getByText('Ils sont déduits automatiquement de votre première réservation.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Plus tard' })).toBeInTheDocument();
  });

  it('a client who booked: invite friends, « Voir mon code » opens Mes coupons', async () => {
    show({ kind: 'invite', code: 'CDN-K7M4PQ' });
    expect(screen.getByRole('heading', { name: 'Invitez vos amis' })).toBeInTheDocument();
    expect(
      screen.getByText('Vos amis ont 50 MAD sur leur première réservation, et vous recevez 50 MAD quand ils réservent.'),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Une offre par client/)).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Voir mon code' }));
    expect(await screen.findByText('page coupons')).toBeInTheDocument();
  });

  it('in English', () => {
    setLocale('en');
    show({ kind: 'welcome', code: 'CDN-BIENVENUE' });
    expect(screen.getByRole('heading', { name: '50 MAD off your first booking' })).toBeInTheDocument();
  });
});
