const envPixelId = process.env.REACT_APP_META_PIXEL_ID as string | undefined;
const runtimePixelId =
  typeof window !== 'undefined'
    ? (window as any)._env?.REACT_APP_META_PIXEL_ID
    : undefined;

export const META_PIXEL_ID = envPixelId || runtimePixelId;

// Only fire pixel on real production domains
const ALLOWED_PIXEL_HOSTS = ['cardnd.com', 'www.cardnd.com'];

function isMetaPixelEnabled() {
  if (typeof window === 'undefined') return false;
  if (!META_PIXEL_ID) return false;

  const host = window.location.hostname;
  return ALLOWED_PIXEL_HOSTS.includes(host);
}

declare global {
  interface Window {
    fbq?: any;
    _fbq?: any;
  }
}

export function loadMetaPixel() {
  // Block localhost / Azure previews / any non-prod host
  if (!isMetaPixelEnabled()) return;

  if (window.fbq) return;
  (function (f: any, b: any, e: any, v: any, n?: any, t?: any, s?: any) {
    if (f.fbq) return;
    n = f.fbq = (...args: any[]) => {
      if (n!.callMethod) {
        n!.callMethod(...args);
      } else {
        n!.queue.push(args);
      }
    };
    if (!f._fbq) f._fbq = n;
    n!.push = n;
    n!.loaded = !0;
    n!.version = '2.0';
    n!.queue = [];
    t = b.createElement(e);
    t.async = !0;
    t.src = v;
    s = b.getElementsByTagName(e)[0];
    s.parentNode!.insertBefore(t, s);
  })(window, document, 'script', 'https://connect.facebook.net/en_US/fbevents.js');

  window.fbq('init', META_PIXEL_ID);
}


export function trackPageView() {
  if (!isMetaPixelEnabled() || !window.fbq) return;
  window.fbq('track', 'PageView');
}

export function trackStd(
  name: string,
  params: Record<string, any> = {},
  eventId?: string
) {
  if (!isMetaPixelEnabled() || !window.fbq) return;
  const opts = eventId ? { eventID: eventId } : undefined;
  window.fbq('track', name, params, opts);
}

export function trackCustom(
  name: string,
  params: Record<string, any> = {},
  eventId?: string
) {
  if (!isMetaPixelEnabled() || !window.fbq) return;
  const opts = eventId ? { eventID: eventId } : undefined;
  window.fbq('trackCustom', name, params, opts);
}


// Helpers to forward cookies for CAPI match quality
export function readCookie(name: string) {
  const m = document.cookie.match(new RegExp('(^| )' + name + '=([^;]+)'));
  return m ? decodeURIComponent(m[2]) : '';
}

export function ensureFbpAndFbcFromLanding() {
  if (!isMetaPixelEnabled()) return;

  const params = new URLSearchParams(location.search);
  const fbclid = params.get('fbclid');
  if (fbclid) {
    document.cookie = `_fbc=fb.1.${Date.now()}.${fbclid}; Path=/; Max-Age=63072000`;
  }
  if (!document.cookie.includes('_fbp=')) {
    const rand =
      crypto?.randomUUID?.().replace(/-/g, '') ||
      Math.random().toString(36).slice(2);
    document.cookie = `_fbp=fb.1.${Date.now()}.${rand}; Path=/; Max-Age=63072000`;
  }
}


export function trackAgencyLead(params: {
  city?: string;
  agency_name?: string;
  manager_name?: string;
  email?: string; // DON'T send raw PII if you don't already hash on server
  phone?: string; // same note
} = {}, eventId?: string) {
  // Standard event so Meta understands it's a Lead
  trackStd('Lead', {
    lead_type: 'agency',
    source: 'become_partner_modal',
    ...params,
  }, eventId);
}