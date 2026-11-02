import type { MouseEvent } from 'react';

/**
 * In-page anchor click: smooth scroll (instant with reduced motion) to the section, focus its heading
 * for keyboard and screen-reader users, and put the fragment in the URL without a router navigation
 * (the router's history state is kept). Returns false when the target is missing (default link behaviour).
 */
export function scrollToSection(e: MouseEvent<HTMLElement>, id: string): boolean {
  const target = document.getElementById(id);
  if (!target) return false;
  e.preventDefault();
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  target.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
  target.querySelector<HTMLElement>('h2, h3')?.focus({ preventScroll: true });
  window.history.replaceState(window.history.state, '', `#${id}`);
  return true;
}
