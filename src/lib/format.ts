import { differenceInCalendarDays, format, isSameMonth, parseISO } from 'date-fns';
import { fr } from 'date-fns/locale';
import type { Currency } from '@/services/domain';

/** Indicative display rates from MAD. The real rates come from the platform config in phase 4. */
export const DEFAULT_RATES: Record<Currency, number> = { MAD: 1, EUR: 0.092, USD: 0.1 };

/** Thousands are grouped with a narrow no-break space and the unit follows a no-break space, so «1 196 MAD» never wraps. */
const NNBSP = '\u202F';
const NBSP = '\u00A0';
const groupThousands = (n: number) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, NNBSP);

/** «1 196 MAD», «110 €», «120 $». Amounts are stored in MAD. */
export function formatMoney(
  amountMad: number,
  currency: Currency = 'MAD',
  rates: Record<Currency, number> = DEFAULT_RATES,
): string {
  const v = amountMad * (rates[currency] ?? 1);
  if (currency === 'EUR') return `${groupThousands(v)}${NBSP}€`;
  if (currency === 'USD') return `${groupThousands(v)}${NBSP}$`;
  return `${groupThousands(v)}${NBSP}MAD`;
}

/** «ven. 13 nov.» */
export function formatDayShort(iso: string): string {
  return format(parseISO(iso), 'EEE d MMM', { locale: fr });
}

/** «13 nov.» */
export function formatDayMonth(iso: string): string {
  return format(parseISO(iso), 'd MMM', { locale: fr });
}

/** «vendredi 13 novembre» */
export function formatDayLong(iso: string): string {
  return format(parseISO(iso), 'EEEE d MMMM', { locale: fr });
}

/** «13 → 17 nov.» or «30 oct. → 2 nov.»; «13 nov. → ?» while the end is missing. */
export function formatRange(start: string, end: string | null): string {
  const s = parseISO(start);
  if (!end) return `${format(s, 'd MMM', { locale: fr })} → ?`;
  const e = parseISO(end);
  if (isSameMonth(s, e)) return `${format(s, 'd')} → ${format(e, 'd MMM', { locale: fr })}`;
  return `${format(s, 'd MMM', { locale: fr })} → ${format(e, 'd MMM', { locale: fr })}`;
}

/** «1 jour», «4 jours» */
export const formatDays = (n: number): string => `${n} ${n > 1 ? 'jours' : 'jour'}`;

/** Calendar nights between two ISO dates. */
export const nightsBetween = (start: string, end: string): number =>
  differenceInCalendarDays(parseISO(end), parseISO(start));
