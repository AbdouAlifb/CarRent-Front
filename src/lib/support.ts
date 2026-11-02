/*
 * Cardnd support contacts (Decision 27): the one source for the contact page, the vehicle confirmation,
 * the experience success page and the profile. Phone and WhatsApp are the legacy footer / success-page
 * number; the e-mail is contact@cardnd.com. Owner to confirm both at sign-off.
 */
import { ns, translate } from '@/i18n';

export const SUPPORT = {
  /** E.164, for `tel:`. */
  phone: '+212708282195',
  /** As the legacy success page wrote it. */
  phoneDisplay: '+212 708 282 195',
  /** WhatsApp number, digits only (`wa.me/<digits>`). */
  whatsapp: '212708282195',
  email: 'contact@cardnd.com',
} as const;

export const telUrl = (phone: string = SUPPORT.phone) => `tel:${phone}`;
export const mailUrl = (address: string = SUPPORT.email) => `mailto:${address}`;

/** `https://wa.me/<digits>`, with an optional pre-filled message (the legacy success page pre-filled one). */
export function whatsappUrl(text?: string, digits: string = SUPPORT.whatsapp): string {
  return `https://wa.me/${digits}${text ? `?text=${encodeURIComponent(text)}` : ''}`;
}

/** Pre-filled WhatsApp message of the legacy booking success page (`bookingSuccess.help.whatsappMessage`), current language. */
export const bookingHelpMessage = (reference: string) =>
  translate(ns.labels, 'support.whatsapp', { reference: reference || '—' });
