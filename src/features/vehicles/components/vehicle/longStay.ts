/**
 * Long-stay discount thresholds (platform rule: a weekly rate from 7 days, a monthly rate from 28).
 * The percentages come from the platform config and the quote; only the day thresholds live here.
 */
import { getT, type Translate } from '@/i18n';
import { formatDays } from '@/lib/format';
import { messages } from '../../i18n';

export const LONG_STAY_WEEK = 7;
export const LONG_STAY_MONTH = 28;

/**
 * PR-04, Decision 11: the meter shows only while the platform gives a long-stay discount, i.e. the config is known
 * and its weekly or monthly percentage is above 0 (a disabled config is mapped to 0/0).
 */
export const longStayOffered = (longStay: { weeklyPct: number; monthlyPct: number } | undefined): boolean =>
  !!longStay && (longStay.weeklyPct > 0 || longStay.monthlyPct > 0);

export interface LongStayMeter {
  label: string;
  /** 0–100 */
  pct: number;
  hint: string;
}

/** The meter in the language of `t` (default: the current one); the booking card passes its `useT`. */
export function longStayMeter(
  days: number,
  t: Translate<typeof messages.catalogues.fr> = getT(messages),
): LongStayMeter {
  const target = days < LONG_STAY_WEEK ? LONG_STAY_WEEK : LONG_STAY_MONTH;
  return {
    label: days >= LONG_STAY_MONTH ? t('meter.max', { days: LONG_STAY_MONTH }) : t('meter.progress', { days, target }),
    pct: Math.min(100, Math.round((days / target) * 100)),
    hint:
      days < LONG_STAY_WEEK
        ? t('meter.add', { days: formatDays(LONG_STAY_WEEK - days, t.locale) })
        : days < LONG_STAY_MONTH
          ? t('meter.applied', { days: LONG_STAY_MONTH })
          : t('meter.maxApplied'),
  };
}
