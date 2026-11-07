import { format, parseISO } from 'date-fns';

/**
 * The app's notion of "today". `VITE_FIXED_TODAY=2026-10-23` pins it (visual tests, demos),
 * so the mock dates match the mockup screenshots.
 */
const FIXED = import.meta.env.VITE_FIXED_TODAY as string | undefined;

const noon = (iso: string): Date => {
  const d = parseISO(iso);
  d.setHours(12, 0, 0, 0);
  return d;
};

export function today(): Date {
  if (FIXED) return noon(FIXED);
  return new Date();
}

/**
 * The "today" of a prerendered page: the day of the build (or the pinned day). The build renders with it
 * (`src/entry-server.tsx`) and the browser hydrates with it, then switches to `today()`: both renders show the
 * same dates, whatever the visitor's day and time zone.
 */
export function prerenderToday(): Date {
  return noon(FIXED ?? import.meta.env.CARDND_BUILD_DAY);
}

export const toISODate = (d: Date): string => format(d, 'yyyy-MM-dd');
export const fromISODate = (iso: string): Date => parseISO(iso);
