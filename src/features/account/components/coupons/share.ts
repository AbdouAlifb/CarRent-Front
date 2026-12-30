/**
 * Sharing a referral code (« Mes coupons »): the system share sheet when the browser has one, else WhatsApp
 * (the channel Moroccan clients use), and the code copied to the clipboard.
 */
import type { ClientCoupon } from '@/services/domain';

/** The message a friend receives (current language, from the page's catalogue). */
export const shareText = (template: (p: { code: string; amount: number; url: string }) => string, c: ClientCoupon) =>
  template({ code: c.code, amount: c.amountMad, url: c.shareUrl });

export const whatsappUrl = (text: string) => `https://wa.me/?text=${encodeURIComponent(text)}`;

/** 'shared' (system sheet), 'whatsapp' (opened in a new tab), or 'cancelled' (the sheet was closed). */
export async function shareCoupon(text: string, url: string): Promise<'shared' | 'whatsapp' | 'cancelled'> {
  const nav = typeof navigator !== 'undefined' ? navigator : undefined;
  if (nav?.share) {
    try {
      await nav.share({ text, url });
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

/** Order on the page: usable codes first, then used, expired, void; newest first inside a group. */
const RANK: Record<ClientCoupon['state'], number> = { available: 0, used: 1, expired: 2, void: 3 };
export const sortCoupons = (list: ClientCoupon[]) =>
  [...list].sort((a, b) => RANK[a.state] - RANK[b.state] || b.issuedAt.localeCompare(a.issuedAt));
