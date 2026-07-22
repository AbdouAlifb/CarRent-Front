import React from 'react';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import ActivityCategoryStrip from '../ActivityCategoryStrip';
import { activityImageAlt } from '../activityImgUtils';
import {
  ACTIVITY_PRIVATE_ROBOTS,
  buildActivityDetailSeoMetadata,
  buildActivityGridSeoMetadata,
} from '../activitySeoMetadata';
import { activityDetailPath } from '../activityRouteUtils';
import { Activity } from '../types';

const activity: Activity = {
  _id: 'activity-1',
  publicId: 'Kx7rN2vQ9mLp4YZa',
  agencyId: 'agency-1',
  title: 'Balade en chameau au coucher du soleil',
  descriptionShort: 'Une expérience authentique dans la palmeraie de Marrakech.',
  city: 'Marrakech',
  citySlug: 'marrakech',
  slug: 'balade-en-chameau-au-coucher-du-soleil',
  categoryId: {
    _id: 'nature/adventure',
    name: 'Nature & aventure',
    image: '/uploads/categories/adventure.webp',
  },
  images: [{ url: '/uploads/activities/camel.webp', alt: 'Caravane dans la palmeraie', order: 0 }],
  durationMinutes: 120,
  bookingType: 'shared',
  pricingModel: 'per_person',
  basePricePerPerson: 350,
  status: 'active',
};

describe('activities SEO foundation', () => {
  test('builds stable city metadata and preserves a clean canonical URL', () => {
    const metadata = buildActivityGridSeoMetadata({ city: 'Marrakech', count: 12 });

    expect(metadata.title).toBe('Activités à Marrakech — Expériences locales au Maroc | Cardnd');
    expect(metadata.canonical).toBe('https://cardnd.com/activities?city=Marrakech');
    expect(metadata.description.length).toBeLessThanOrEqual(160);
  });

  test('builds detail metadata from catalog fields with one permanent canonical target', () => {
    expect(buildActivityDetailSeoMetadata(activity)).toEqual({
      title: 'Balade en chameau au coucher du soleil à Marrakech — Nature & aventure | Cardnd',
      description: 'Une expérience authentique dans la palmeraie de Marrakech.',
      canonical: 'https://cardnd.com/activities/marrakech/balade-en-chameau-au-coucher-du-soleil/Kx7rN2vQ9mLp4YZa',
    });
  });

  test('builds descriptive routes while preserving a legacy fallback during migration', () => {
    expect(activityDetailPath(activity)).toBe(
      '/activities/marrakech/balade-en-chameau-au-coucher-du-soleil/Kx7rN2vQ9mLp4YZa'
    );
    expect(activityDetailPath({ ...activity, publicId: undefined })).toBe('/activities/details/activity-1');
  });

  test('keeps checkout and confirmation pages out of search results', () => {
    expect(ACTIVITY_PRIVATE_ROBOTS).toBe('noindex, nofollow');
  });

  test('uses authored image alt text, then a useful legacy fallback', () => {
    expect(activityImageAlt(activity, activity.images?.[0])).toBe('Caravane dans la palmeraie');
    expect(activityImageAlt(activity, { alt: '   ' })).toBe('Balade en chameau au coucher du soleil — Marrakech');
    expect(activityImageAlt({ title: 'Surf à Agadir', city: 'Agadir' })).toBe('Surf à Agadir');
  });

  test('renders category navigation as a crawlable link', () => {
    render(
      <MemoryRouter>
        <ActivityCategoryStrip activities={[activity]} />
      </MemoryRouter>
    );

    expect(screen.getByRole('link', { name: 'Nature & aventure' }).getAttribute('href'))
      .toBe('/activities?categoryId=nature%2Fadventure');
  });
});
