/*
 * Subjects of the contact form: the legacy form's list (`contact.tsx` SUBJECT_OPTIONS), verbatim. The chosen
 * label is what the support inbox receives as the subject («[URGENT] » first when the box is ticked).
 */
export const CONTACT_SUBJECTS = [
  'Problème de réservation',
  'Problème de paiement',
  'Annulation ou modification de réservation',
  'Disponibilité & tarification',
  'Assurance / Dégâts / Caution',
  'Vérification d’agence / Confiance',
  'Support technique (app / connexion)',
  'Devenir agence partenaire',
  'Partenariat / Presse',
  'Autre',
] as const;
