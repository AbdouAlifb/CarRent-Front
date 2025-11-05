// src/analytics/metaPixel.ts
export const META_PIXEL_ID =
  (process.env.REACT_APP_META_PIXEL_ID as string | undefined) ||
  (window as any)._env?.REACT_APP_META_PIXEL_ID;

declare global {
  interface Window {
    fbq?: any;
    _fbq?: any;
  }
}

export function loadMetaPixel() {
  if (window.fbq || !META_PIXEL_ID) return;
  (function (f: any, b: any, e: any, v: any, n?: any, t?: any, s?: any) {
    if (f.fbq) return;
    n = f.fbq = (...args: any[]) => {
      if (n.callMethod) {
        n.callMethod(...args);
      } else {
        n.queue.push(args);
      }
    };
    if (!f._fbq) f._fbq = n;
    n.push = n; n.loaded = !0; n.version = '2.0'; n.queue = [];
    t = b.createElement(e); t.async = !0; t.src = v;
    s = b.getElementsByTagName(e)[0]; s.parentNode!.insertBefore(t, s);
  })(window, document, 'script', 'https://connect.facebook.net/en_US/fbevents.js');

  window.fbq('init', META_PIXEL_ID);
}

export function trackPageView() {
  if (window.fbq) window.fbq('track', 'PageView');
}

export function trackStd(name: string, params: Record<string, any> = {}, eventId?: string) {
  if (!window.fbq) return;
  const opts = eventId ? { eventID: eventId } : undefined;
  window.fbq('track', name, params, opts);
}

export function trackCustom(name: string, params: Record<string, any> = {}, eventId?: string) {
  if (!window.fbq) return;
  const opts = eventId ? { eventID: eventId } : undefined;
  window.fbq('trackCustom', name, params, opts);
}

// Helpers to forward cookies for CAPI match quality
export function readCookie(name: string) {
  const m = document.cookie.match(new RegExp('(^| )' + name + '=([^;]+)'));
  return m ? decodeURIComponent(m[2]) : '';
}

export function ensureFbpAndFbcFromLanding() {
  const params = new URLSearchParams(location.search);
  const fbclid = params.get('fbclid');
  if (fbclid) {
    document.cookie = `_fbc=fb.1.${Date.now()}.${fbclid}; Path=/; Max-Age=63072000`;
  }
  if (!document.cookie.includes('_fbp=')) {
    const rand = crypto?.randomUUID?.().replace(/-/g, '') || Math.random().toString(36).slice(2);
    document.cookie = `_fbp=fb.1.${Date.now()}.${rand}; Path=/; Max-Age=63072000`;
  }
}
