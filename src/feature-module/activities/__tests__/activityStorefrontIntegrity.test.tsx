/**
 * Storefront gaps closed on 2026-08-30.
 *
 *   • the detail page showed an empty "Avis" heading while the payload had carried
 *     `seededReviews[]`, `badges[]`, `pickupIncluded` and the structured content since
 *     the supplier-form waves — the mobile app rendered them, the web did not;
 *   • every surface printed "Annulation gratuite jusqu'à 24h avant" regardless of the
 *     activity's real policy, including on the Stripe payment modal;
 *   • the checkout never asked for a pickup address, so a pickup-only option could be
 *     paid for with nowhere to collect the client.
 */
import React from 'react';
import { render, screen } from '@testing-library/react';

import {
  ActivityBadges, ActivityBenefits, ActivityHighlights, ActivityVisitedPlaces,
  ActivityOnSiteFees, ActivityRestrictionsBlock, ActivityReviews,
} from '../ActivityContentSections';
import ActivityPickupPicker from '../ActivityPickupPicker';
import { cancelPolicyShort, cancelPolicyFull } from '../activityPolicy';
import { Activity } from '../types';

const base = {
  _id: 'a1', agencyId: 'ag1', title: 'Désert 4x4', city: 'Marrakech',
  durationMinutes: 240, bookingType: 'shared', pricingModel: 'per_person', status: 'active',
} as unknown as Activity;

const L = { isEn: false, t: {} };

// ─────────────────────────────────────────────────────────────────────────────
describe('the detail page renders what the payload carries', () => {
  test('reviews are listed, not just headed', () => {
    render(<ActivityReviews {...L} activity={{
      ...base,
      displayRating: { avg: 4.6, total: 27 },
      seededReviews: [
        { authorName: 'Claire D.', authorCountry: 'France', rating: 5, comment: 'Inoubliable.', date: '2026-05-02' },
        { authorName: 'Omar B.', rating: 4, comment: 'Très bon guide.' },
      ],
    }} />);

    expect(screen.getByText('Claire D.')).toBeInTheDocument();
    expect(screen.getByText('Inoubliable.')).toBeInTheDocument();
    expect(screen.getByText('Omar B.')).toBeInTheDocument();
    expect(screen.getByText('4.6')).toBeInTheDocument();
  });

  test('the blended displayRating wins over the raw ratingStats', () => {
    render(<ActivityReviews {...L} activity={{
      ...base,
      ratingStats: { avg: 3.0, total: 2 },
      displayRating: { avg: 4.8, total: 31 },
    }} />);
    expect(screen.getByText('4.8')).toBeInTheDocument();
    expect(screen.queryByText('3.0')).not.toBeInTheDocument();
  });

  test('nothing renders when there is nothing to say', () => {
    const { container } = render(<ActivityReviews {...L} activity={base} />);
    expect(container).toBeEmptyDOMElement();

    for (const Block of [ActivityBadges, ActivityBenefits, ActivityHighlights,
      ActivityVisitedPlaces, ActivityOnSiteFees, ActivityRestrictionsBlock]) {
      const { container: c } = render(<Block {...L} activity={base} />);
      expect(c).toBeEmptyDOMElement();
    }
  });

  test('badges and at-a-glance benefits are shown', () => {
    render(<ActivityBadges {...L} activity={{ ...base, badges: ['top_sale'] }} />);
    expect(screen.getByText(/Meilleure vente/)).toBeInTheDocument();

    render(<ActivityBenefits {...L} activity={{
      ...base, pickupIncluded: true, privateAvailable: true, languages: ['Français', 'Anglais'],
    }} />);
    expect(screen.getByText('Prise en charge incluse')).toBeInTheDocument();
    expect(screen.getByText('Formule privée disponible')).toBeInTheDocument();
    expect(screen.getByText('Animée en Français, Anglais')).toBeInTheDocument();
  });

  test('highlights and visited places are shown', () => {
    render(<ActivityHighlights {...L} activity={{ ...base, highlights: ['Coucher de soleil sur les dunes'] }} />);
    expect(screen.getByText('Coucher de soleil sur les dunes')).toBeInTheDocument();

    render(<ActivityVisitedPlaces {...L} activity={{
      ...base, visitedPlaces: [{ id: 'agafay', label: 'Désert d’Agafay' }],
    }} />);
    expect(screen.getByText('Désert d’Agafay')).toBeInTheDocument();
  });

  test('on-site fees are shown BEFORE payment, with their amount', () => {
    render(<ActivityOnSiteFees {...L} activity={{
      ...base,
      onSiteFees: [{ label: 'Entrée du site', amountMinor: 7000, currency: 'MAD', mandatory: true }],
    }} />);
    expect(screen.getByText('Entrée du site')).toBeInTheDocument();
    expect(screen.getByText('obligatoire')).toBeInTheDocument();
    expect(screen.getByText(/70/)).toBeInTheDocument();
  });

  test('restrictions are grouped and legible', () => {
    render(<ActivityRestrictionsBlock {...L} activity={{
      ...base,
      restrictions: {
        notSuitableFor: ['Femmes enceintes'],
        notAllowed: ['Drones'],
        mandatoryItems: ['Pièce d’identité'],
        petPolicy: 'not_allowed',
      },
    }} />);
    expect(screen.getByText('Femmes enceintes')).toBeInTheDocument();
    expect(screen.getByText('Drones')).toBeInTheDocument();
    expect(screen.getByText('Pièce d’identité')).toBeInTheDocument();
    expect(screen.getByText('Animaux non acceptés')).toBeInTheDocument();
  });
});

// ─────────────────────────────────────────────────────────────────────────────
describe('the cancellation promise matches the activity', () => {
  test('each policy gets its OWN wording, in both languages', () => {
    expect(cancelPolicyShort('flexible', false)).toMatch(/24h/);
    expect(cancelPolicyShort('moderate', false)).toMatch(/48h/);
    // The bug: `strict` used to promise free cancellation up to 24h. It promises
    // nothing of the sort — the client loses everything inside seven days.
    expect(cancelPolicyShort('strict', false)).toMatch(/7 jours/);
    expect(cancelPolicyShort('strict', false)).not.toMatch(/gratuite/);
    expect(cancelPolicyShort('strict', true)).toMatch(/Non-refundable/);
    expect(cancelPolicyFull('moderate', false)).toMatch(/50%/);
  });

  test('an unknown policy prints nothing rather than a wrong promise', () => {
    expect(cancelPolicyShort(undefined, false)).toBeNull();
    expect(cancelPolicyShort('whatever', false)).toBeNull();
  });
});

// ─────────────────────────────────────────────────────────────────────────────
describe('the checkout asks where to collect the client', () => {
  const fmtPrice = (n: number) => `${n} MAD`;

  test('the supplier’s pickup points are offered, with their surcharge', () => {
    const onChange = jest.fn();
    render(
      <ActivityPickupPicker
        isEn={false}
        fmtPrice={fmtPrice}
        value={null}
        onChange={onChange}
        pickup={{
          coverage: 'place_list',
          places: [
            { _id: 'p1', name: 'Hôtel Mamounia', address: 'Av. Bab Jdid', surchargeMinor: 5000 },
            { _id: 'p2', name: 'Gare de Marrakech', surchargeMinor: 0 },
          ],
        }}
      />
    );

    expect(screen.getByText('Hôtel Mamounia')).toBeInTheDocument();
    expect(screen.getByText('+ 50 MAD')).toBeInTheDocument();
    // A free point says so rather than showing "+ 0 MAD".
    expect(screen.getByText('Inclus')).toBeInTheDocument();

    screen.getByText('Hôtel Mamounia').click();
    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({ placeId: 'p1', address: 'Av. Bab Jdid' })
    );
  });

  test('coverage the storefront cannot answer says so instead of faking a field', () => {
    // radius/area need the client's address geocoded, and no geocoder is wired in yet.
    // Explaining that is right; silently booking with no pickup address is what broke.
    render(
      <ActivityPickupPicker
        isEn={false}
        fmtPrice={fmtPrice}
        value={null}
        onChange={jest.fn()}
        pickup={{ coverage: 'radius', radiusMeters: 8000 }}
      />
    );
    expect(screen.getByText(/contactez-nous/i)).toBeInTheDocument();
    expect(screen.queryByRole('radio')).not.toBeInTheDocument();
  });
});
