import clsx from 'clsx';
import { useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Button, IconButton, OptionCard, Segmented, Toggle } from '@/design-system';
import { useBodyScrollLock } from '@/lib/hooks/useBodyScrollLock';
import { useEscape } from '@/lib/hooks/useEscape';
import { useFocusTrap } from '@/lib/hooks/useFocusTrap';
import { useMediaQuery } from '@/lib/hooks/useMediaQuery';
import type { VehicleFilters } from '@/services/domain';
import { SORT_OPTIONS } from './resultsParams';
import styles from './ResultsFilters.module.css';

/** Same breakpoint as `--md`: below it the panel becomes a bottom sheet. */
const SHEET_QUERY = '(max-width: 899px)';

const TRANSMISSIONS = [
  { value: 'all', label: 'Les deux' },
  { value: 'Automatique', label: 'Automatique' },
  { value: 'Manuelle', label: 'Manuelle' },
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
      aria-label="Filtres"
      role={isSheet ? 'dialog' : undefined}
      aria-modal={sheetOpen || undefined}
      tabIndex={-1}
    >
      <span className={styles.grab} />
      <div className={clsx('l-spread', styles.head)}>
        <b className="t-display">Filtres</b>
        <IconButton icon="close" label="Fermer les filtres" iconSize={18} strokeWidth={2.2} onClick={onClose} />
      </div>
      <div>
        <h4>Boîte de vitesses</h4>
        <Segmented
          label="Boîte de vitesses"
          options={TRANSMISSIONS}
          value={filters.transmission}
          onChange={(transmission) => onChange({ transmission })}
        />
      </div>
      <div className="l-spread">
        <div>
          <h4 className={styles.flush}>Livraison gratuite</h4>
          <span className="t-small t-muted">L'agence vous apporte le véhicule</span>
        </div>
        <Toggle
          label="Livraison gratuite"
          checked={filters.freeDelivery}
          onChange={(freeDelivery) => onChange({ freeDelivery })}
        />
      </div>
      <div>
        <h4 id={sortId}>Trier par</h4>
        <div className={styles.sorts} role="radiogroup" aria-labelledby={sortId}>
          {SORT_OPTIONS.map((o) => (
            <OptionCard
              key={o.value}
              size="sm"
              selected={filters.sort === o.value}
              onClick={() => onChange({ sort: o.value })}
            >
              {o.label}
            </OptionCard>
          ))}
        </div>
      </div>
      <div className="l-rule" />
      <div className="l-spread">
        <button type="button" className={styles.link} onClick={onReset}>
          Effacer tout
        </button>
        <span className="t-small t-muted">{countLabel}</span>
      </div>
      <Button block className={styles.go} onClick={onClose}>
        {countLabel ? `Afficher ${countLabel}` : 'Afficher les résultats'}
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
          aria-label="Fermer les filtres"
          tabIndex={-1}
          onClick={onClose}
        />
      )}
      {panel}
    </>,
    document.body,
  );
}
