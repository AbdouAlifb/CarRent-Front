/**
 * Sharing a referral code (« Mes coupons »): the system share sheet when the browser has one, else WhatsApp
 * (the channel Moroccan clients use), and the code copied to the clipboard.
 */
import type { ClientCoupon } from '@/services/domain';

/** The message a friend receives (current language, from the page's catalogue). */
export const shareText = (template: (p: { code: string; amount: number; url: string }) => string, c: ClientCoupon) =>
  template({ code: c.code, amount: c.amountMad, url: c.shareUrl ?? '' });

export const whatsappUrl = (text: string) => `https://wa.me/?text=${encodeURIComponent(text)}`;

/** 'shared' (system sheet), 'whatsapp' (opened in a new tab), or 'cancelled' (the sheet was closed). */
export async function shareCoupon(text: string, url: string | null): Promise<'shared' | 'whatsapp' | 'cancelled'> {
  const nav = typeof navigator !== 'undefined' ? navigator : undefined;
  if (nav?.share) {
    try {
      await nav.share(url ? { text, url } : { text });
      return 'shared';
    } catch (e) {
      if ((e as { name?: string })?.name === 'AbortError') return 'cancelled';
    }
  }
  window.open(whatsappUrl(text), '_blank', 'noopener,noreferrer');
  return 'whatsapp';
}

export async function copyCode(code: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(code);
    return true;
  } catch {
    return false;
  }
}

/**
 * Order on the page (v1.1): a reward to use, then the live share code, then what is spent or dead; newest first
 * inside a group.
 */
const rank = (c: ClientCoupon): number => {
  if (c.kind === 'reward' && c.state === 'available') return 0;
  if (c.kind === 'share' && c.state === 'active') return 1;
  return { active: 1, available: 0, used: 2, expired: 3, void: 4 }[c.state];
};
export const sortCoupons = (list: ClientCoupon[]) =>
  [...list].sort((a, b) => rank(a) - rank(b) || b.issuedAt.localeCompare(a.issuedAt));

/** A client coupon still to use or to send (drawn in full colour). */
export const isLive = (c: ClientCoupon) => c.state === 'active' || c.state === 'available';

/** A coupon date as dd/mm/yyyy (the owner's format for « Valable jusqu’au »), in Morocco time; '' when unreadable. */
export function couponDate(iso: string): string {
  const d = new Date(iso);
  if (!iso || Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'Africa/Casablanca' });
}
