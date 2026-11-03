import type { Thread } from '@/services/domain';
import type { AccountKey } from '../../i18n';

/**
 * Suggested first messages per kind of conversation (message keys). They are sent as the client's own words,
 * so they follow the interface language.
 */
export const QUICK_REPLIES: Record<Thread['kind'], AccountKey[]> = {
  support: ['quick.support.dates', 'quick.support.delivery', 'quick.support.invoice', 'quick.support.cancel'],
  agency: ['quick.agency.onTime', 'quick.agency.where', 'quick.agency.cash'],
};
