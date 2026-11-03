/*
 * Subjects of the contact form: the legacy form's list (`contact.tsx` SUBJECT_OPTIONS). The French label is the
 * value the support inbox receives as the subject («[URGENT] » first when the box is ticked), in every language
 * (as the legacy site did); the option shows `subject.<id>` of the content catalogue.
 */
// i18n-ignore-start: subjects sent to the support inbox in French whatever the interface language
export const CONTACT_SUBJECTS = [
  { id: 'reservation', value: 'Problème de réservation' },
  { id: 'payment', value: 'Problème de paiement' },
  { id: 'change', value: 'Annulation ou modification de réservation' },
  { id: 'pricing', value: 'Disponibilité & tarification' },
  { id: 'insurance', value: 'Assurance / Dégâts / Caution' },
  { id: 'trust', value: 'Vérification d’agence / Confiance' },
  { id: 'tech', value: 'Support technique (app / connexion)' },
  { id: 'agency', value: 'Devenir agence partenaire' },
  { id: 'press', value: 'Partenariat / Presse' },
  { id: 'other', value: 'Autre' },
] as const;
// i18n-ignore-end
