// src/analytics/useMetaPixel.ts
import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { loadMetaPixel, trackPageView, ensureFbpAndFbcFromLanding } from './metaPixel';

export default function useMetaPixel() {
  const loc = useLocation();

  // load once
  useEffect(() => {
    loadMetaPixel();
    ensureFbpAndFbcFromLanding();
  }, []);

  // SPA route PV (skip admin areas)
  useEffect(() => {
    const p = loc.pathname;
    if (p.startsWith('/admin') || p.startsWith('/agency')) return;
    trackPageView();
  }, [loc.pathname, loc.search]);
}
