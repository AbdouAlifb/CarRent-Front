/**
 * Long-stay discount thresholds (platform rule: a weekly rate from 7 days, a monthly rate from 28).
 * The percentages come from the platform config and the quote; only the day thresholds live here.
 */
export const LONG_STAY_WEEK = 7;
export const LONG_STAY_MONTH = 28;

export interface LongStayMeter {
  label: string;
  /** 0–100 */
  pct: number;
  hint: string;
}

const plural = (n: number) => `${n} ${n > 1 ? 'jours' : 'jour'}`;

export function longStayMeter(days: number): LongStayMeter {
  const target = days < LONG_STAY_WEEK ? LONG_STAY_WEEK : LONG_STAY_MONTH;
  return {
    label: days >= LONG_STAY_MONTH ? `${LONG_STAY_MONTH} jours et plus` : `${days} / ${target} jours`,
    pct: Math.min(100, Math.round((days / target) * 100)),
    hint:
      days < LONG_STAY_WEEK
        ? `Ajoutez ${plural(LONG_STAY_WEEK - days)} : la remise s’applique automatiquement.`
        : days < LONG_STAY_MONTH
          ? `Remise appliquée. Dès ${LONG_STAY_MONTH} jours, la remise augmente encore.`
          : 'Remise maximale appliquée.',
  };
}
