/*
 * Section outline of the legal pages. The final text comes from the current site later: until then
 * each section shows a marked placeholder and a one-line note of what it will cover.
 */
export interface LegalSection {
  id: string;
  title: string;
  /** What the section will contain (shown under the placeholder marker). */
  covers: string;
}

export const TERMS_SECTIONS: LegalSection[] = [
  {
    id: 'objet',
    title: 'Objet',
    covers: 'Objet des présentes conditions et leur acceptation lors de chaque réservation.',
  },
  {
    id: 'definitions',
    title: 'Définitions',
    covers: 'Cardnd, client, agence partenaire, demande de réservation, bon de réservation, expérience.',
  },
  {
    id: 'reservation',
    title: 'Réservation',
    covers: 'Demande de réservation, transmission aux agences vérifiées, confirmation et envoi du bon.',
  },
  {
    id: 'paiement',
    title: 'Paiement',
    covers: 'Pré-autorisation de la carte, débit à la confirmation, frais de service, devise de paiement.',
  },
  {
    id: 'annulation',
    title: 'Annulation et remboursement',
    covers: 'Échéancier de remboursement propre à chaque véhicule, modalités et délais de remboursement.',
  },
  {
    id: 'caution',
    title: 'Caution',
    covers: 'Caution gérée par l’agence à la prise en charge : montant, forme et restitution.',
  },
  {
    id: 'responsabilites',
    title: 'Responsabilités',
    covers: 'Rôles respectifs de Cardnd, des agences partenaires et du client.',
  },
  { id: 'donnees', title: 'Données personnelles', covers: 'Renvoi à la politique de confidentialité.' },
  { id: 'litiges', title: 'Litiges', covers: 'Réclamations, droit applicable et juridiction compétente.' },
];

export const PRIVACY_SECTIONS: LegalSection[] = [
  {
    id: 'responsable',
    title: 'Responsable du traitement',
    covers: 'Identité et coordonnées de la société qui traite vos données.',
  },
  {
    id: 'donnees-collectees',
    title: 'Données collectées',
    covers: 'Compte, réservations, paiement, échanges avec l’assistance, données de navigation.',
  },
  { id: 'finalites', title: 'Finalités', covers: 'Pourquoi ces données sont utilisées et sur quelle base.' },
  {
    id: 'conservation',
    title: 'Durées de conservation',
    covers: 'Combien de temps chaque catégorie de données est conservée.',
  },
  {
    id: 'droits',
    title: 'Vos droits',
    covers: 'Accès, rectification, opposition et suppression : comment exercer vos droits.',
  },
  { id: 'cookies', title: 'Cookies', covers: 'Cookies et traceurs utilisés, et comment les paramétrer.' },
  { id: 'contact', title: 'Contact', covers: 'Comment nous écrire au sujet de vos données personnelles.' },
];
