/*
 * Support contact details. The real WhatsApp number and support address are not in the data layer yet:
 * they are to be provided by Cardnd (promotion candidate: PlatformConfig). While they are null, the
 * Assistance page shows a clearly marked placeholder instead of a link.
 */
export const SUPPORT = {
  /** WhatsApp number in international format, digits only (e.g. «2126…»). */
  whatsapp: null as string | null,
  /** Support e-mail address. */
  email: null as string | null,
};

export const whatsappUrl = (digits: string) => `https://wa.me/${digits}`;
export const mailUrl = (address: string) => `mailto:${address}`;

/** Subjects of the contact form. */
export const CONTACT_SUBJECTS = [
  'Une réservation en cours',
  'Paiement ou remboursement',
  'Annulation ou modification',
  'Mon compte',
  'Devenir partenaire',
  'Autre demande',
] as const;
