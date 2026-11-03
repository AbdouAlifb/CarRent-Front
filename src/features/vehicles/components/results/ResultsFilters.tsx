import clsx from 'clsx';
import { useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Button, IconButton, OptionCard, Segmented, Toggle } from '@/design-system';
import { ns, useT } from '@/i18n';
import { useBodyScrollLock } from '@/lib/hooks/useBodyScrollLock';
import { useEscape } from '@/lib/hooks/useEscape';
import { useFocusTrap } from '@/lib/hooks/useFocusTrap';
import { useMediaQuery } from '@/lib/hooks/useMediaQuery';
import type { VehicleFilters } from '@/services/domain';
import { messages } from '../../i18n';
import { SORT_OPTIONS } from './resultsParams';
import styles from './ResultsFilters.module.css';

/** Same breakpoint as `--md`: below it the panel becomes a bottom sheet. */
const SHEET_QUERY = '(max-width: 899px)';

/** Transmission filter: the values stay French (state and URLs, Decision 98), the labels are translated. */
const TRANSMISSIONS = [
  { value: 'all', label: 'filters.both' },
  { value: 'Automatique', label: 'transmission.automatic' }, // i18n-ignore: filter value
  { value: 'Manuelle', label: 'transmission.manual' }, // i18n-ignore: filter value
] as const;

interface Props {
  filters: VehicleFilters;
  onChange: (patch: Partial<VehicleFilters>) => void;
  onReset: () => void;
  /** «14 modèles», or null while loading. */
  countLabel: string | null;
  /** Mobile sheet state. */
  open: boolean;
  onClose: () => void;
}

/**
 * Filter panel (`.flt`): sticky beside the grid on desktop, a bottom sheet with a grab handle,
 * a close button and «Afficher …» below 900 px (focus trap, Esc, scroll lock while open).
 * The sheet is portalled to <body>: the page wrapper's entrance animation would otherwise
 * become the containing block of the fixed sheet and keep it off-screen.
 */
export function ResultsFilters({ filters, onChange, onReset, countLabel, open, onClose }: Props) {
  const t = useT(messages);
  const tl = useT(ns.labels);
  const tk = useT(ns.components);
  const transmissions = TRANSMISSIONS.map((o) => ({
    value: o.value,
    label: o.label === 'filters.both' ? t(o.label) : tl(o.label),
  }));
  const ref = useRef<HTMLElement>(null);
  const sortId = useId();
  const isSheet = useMediaQuery(SHEET_QUERY);
  const sheetOpen = isSheet && open;
  useFocusTrap(ref, sheetOpen);
  useBodyScrollLock(sheetOpen);
  useEscape(sheetOpen, onClose);

  const panel = (
    <aside
      ref={ref}
      className={clsx(styles.flt, open && styles.show)}
      aria-label={t('results.filters')}
      role={isSheet ? 'dialog' : undefined}
      aria-modal={sheetOpen || undefined}
      tabIndex={-1}
    >
      <span className={styles.grab} />
      <div className={clsx('l-spread', styles.head)}>
        <b className="t-display">{t('results.filters')}</b>
        <IconButton icon="close" label={t('filters.close')} iconSize={18} strokeWidth={2.2} onClick={onClose} />
      </div>
      <div>
        <h4>{t('filters.gearbox')}</h4>
        <Segmented
          className={styles.gearbox}
          label={t('filters.gearbox')}
          options={transmissions}
          value={filters.transmission}
          onChange={(transmission) => onChange({ transmission })}
        />
      </div>
      <div className="l-spread">
        <div>
          <h4 className={styles.flush}>{tk('vehicle.freeDelivery')}</h4>
          <span className="t-small t-muted">{t('deliveryHint')}</span>
        </div>
        <Toggle
          label={tk('vehicle.freeDelivery')}
          checked={filters.freeDelivery}
          onChange={(freeDelivery) => onChange({ freeDelivery })}
        />
      </div>
      <div>
        <h4 id={sortId}>{t('filters.sort')}</h4>
        <div className={styles.sorts} role="radiogroup" aria-labelledby={sortId}>
          {SORT_OPTIONS.map((o) => (
            <OptionCard
              key={o.value}
              size="sm"
              selected={filters.sort === o.value}
              onClick={() => onChange({ sort: o.value })}
            >
              {t(o.label)}
            </OptionCard>
          ))}
        </div>
      </div>
      <div className="l-rule" />
      <div className="l-spread">
        <button type="button" className={styles.link} onClick={onReset}>
          {t('filters.clear')}
        </button>
        <span className="t-small t-muted">{countLabel}</span>
      </div>
      <Button block className={styles.go} onClick={onClose}>
        {countLabel ? t('filters.show', { models: countLabel }) : t('filters.showResults')}
      </Button>
    </aside>
  );
  if (!isSheet) return panel;
  return createPortal(
    <>
      {open && (
        <button
          type="button"
          className={styles.scrim}
          aria-label={t('filters.close')}
          tabIndex={-1}
          onClick={onClose}
        />
      )}
      {panel}
    </>,
    document.body,
  );
}
