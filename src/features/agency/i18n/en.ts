import { translation } from '@/i18n';
import type { fr } from './fr';

export const en = translation<typeof fr>()({
  loading: 'Loading the agency',
  'notFound.seoTitle': 'Agency not found',
  'notFound.title': 'This agency cannot be found',
  'notFound.text': 'The link may be out of date. Search for a vehicle in the city of your choice.',
  seoTitle: '{name} · rental in {city}',
  seoDescription:
    '{name}, a verified rental agency in {city}: its vehicles available on Cardnd, total price shown and secure payment.',
  verified: 'Verified agency',
  since: 'Partner since {date}',
  responsiveness: 'Responsiveness',
  rating: '{value} / 5',
  reviews: { one: '{count} customer review', other: '{count} customer reviews' },
  fleet: 'Their <serif>fleet</serif>',
  vehicles: { one: '{count} vehicle', other: '{count} vehicles' },
  empty: 'No vehicles online at the moment',
});
