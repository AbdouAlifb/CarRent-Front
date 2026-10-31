import type { Thread } from '@/services/domain';

/** Suggested first messages per kind of conversation. */
export const QUICK_REPLIES: Record<Thread['kind'], string[]> = {
  support: ['Modifier mes dates', 'Livraison à l’adresse', 'Recevoir ma facture', 'Annuler une réservation'],
  agency: ['Je serai à l’heure', 'Où vous trouver ?', 'Puis-je payer en espèces ?'],
};
