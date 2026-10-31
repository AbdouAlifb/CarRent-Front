import clsx from 'clsx';
import { addDays, parseISO } from 'date-fns';
import { useCallback, useMemo, useState } from 'react';
import { useShell } from '@/app/shell/ShellContext';
import { useOverlays } from '@/app/state/overlays';
import { VehicleCard } from '@/components/cards/VehicleCard';
import { Button, Chip, ChipGroup, EmptyState, Icon, IconButton, Segmented, Skeleton, useToast } from '@/design-system';
import { toISODate } from '@/lib/clock';
import { formatDays, formatRange } from '@/lib/format';
import { billableDays } from '@/lib/rental';
import type { VehicleFilters, VehicleKind } from '@/services/domain';
import { usePlatformConfig, useVehicleCategories, useVehicleSearchResults } from '@/services/queries';
import { cityShort, KIND_OPTIONS, kindLabel, modelsLabel } from '../components/labels';
import { LongStayHint } from '../components/results/LongStayHint';
import { ResultsFilters } from '../components/results/ResultsFilters';
import { activeFilterCount, DEFAULT_FILTERS, RESULT_CATEGORIES } from '../components/results/resultsParams';
import { useResultsParams } from '../components/results/useResultsParams';
import styles from './ResultsPage.module.css';

/** Long-stay discount thresholds of the platform (weekly, then monthly rate). */
const WEEK = 7;

/** Results (screens 03, 04): search summary, category chips, filters panel or sheet, long-stay hint and the vehicle grid. */
export default function ResultsPage() {
  const { search, filters, apply } = useResultsParams();
  const [filtersOpen, setFiltersOpen] = useState(false);
  const overlays = useOverlays();
  const toast = useToast();
  const results = useVehicleSearchResults(search, filters);
  const categories = useVehicleCategories(search.kind, search.city);
  const config = usePlatformConfig();

  const days = billableDays(search.start, search.end, search.pickupTime, search.returnTime);
  const city = cityShort(search.city);
  const list = results.data;
  const countLabel = list ? modelsLabel(list.length) : null;
  const filterCount = activeFilterCount(filters);
  const filtered = filterCount > 0 || filters.category !== DEFAULT_FILTERS.category;
  const showLongStay = !!list?.length && days < WEEK && (config.data?.longStay.weeklyPct ?? 0) > 0;

  const openFilters = useCallback(() => setFiltersOpen(true), []);
  const closeFilters = useCallback(() => setFiltersOpen(false), []);
  const actions = useMemo(
    () => (
      <IconButton
        icon="filter"
        label="Filtres"
        strokeWidth={2}
        badge={filterCount}
        badgeTone="primary"
        size={42}
        aria-haspopup="dialog"
        onClick={openFilters}
      />
    ),
    [filterCount, openFilters],
  );
  useShell({ actions });

  const setFilters = (patch: Partial<VehicleFilters>) => apply({ filters: patch });
  const setKind = (kind: VehicleKind) =>
    apply({ search: { kind }, filters: { category: 'Toutes', transmission: 'all' } });
  const toSevenDays = () => {
    const end = toISODate(addDays(parseISO(search.start), WEEK));
    apply({ search: { end } });
    toast.show(`Dates mises à jour : ${formatRange(search.start, end)}`);
  };
  const counts = new Map(categories.data?.map((c) => [c.category, c.count]));
  const total = categories.data?.reduce((sum, c) => sum + c.count, 0);

  return (
    <div className="l-wrap m-page">
      <div className={styles.head}>
        <div>
          <span className="t-eyebrow">
            {kindLabel(search.kind)} · {formatRange(search.start, search.end)} · {search.pickupTime}
          </span>
          <h1 className={clsx('t-display t-h2', styles.title)}>
            {countLabel ?? <Skeleton className={styles.countSk} width="4.6em" height="0.9em" radius={12} />}{' '}
            <span className="t-serif">à {city}</span>
          </h1>
          <p className={clsx('t-lead', styles.lead)}>
            Prix total pour {formatDays(days)}, affiché avant de réserver · agence vérifiée attribuée à la confirmation
          </p>
        </div>
        <Segmented
          className={styles.seg}
          label="Type de véhicule"
          options={KIND_OPTIONS}
          value={search.kind}
          onChange={setKind}
        />
      </div>

      <div className={styles.bar}>
        <ChipGroup className={styles.chips} role="group" aria-label="Catégories">
          {RESULT_CATEGORIES[search.kind].map((c) => (
            <Chip
              key={c}
              selected={filters.category === c}
              count={c === 'Toutes' ? total : counts.get(c)}
              onClick={() => setFilters({ category: c })}
            >
              {c}
            </Chip>
          ))}
        </ChipGroup>
        <Chip
          className={styles.fltBtn}
          aria-pressed={undefined}
          aria-haspopup="dialog"
          count={filterCount || undefined}
          onClick={openFilters}
        >
          <Icon name="filter" size={17} strokeWidth={2} />
          Filtres
        </Chip>
      </div>

      <div className={styles.res}>
        <ResultsFilters
          filters={filters}
          onChange={setFilters}
          onReset={() => setFilters(DEFAULT_FILTERS)}
          countLabel={countLabel}
          open={filtersOpen}
          onClose={closeFilters}
        />
        <div className={styles.main}>
          {showLongStay && <LongStayHint onSevenDays={toSevenDays} />}
          {results.isError ? (
            <EmptyState
              icon="alert"
              title="Impossible de charger les véhicules"
              actions={
                <Button size="sm" onClick={() => void results.refetch()}>
                  Réessayer
                </Button>
              }
            >
              Vérifiez votre connexion, puis réessayez.
            </EmptyState>
          ) : list?.length === 0 ? (
            <EmptyState
              icon="search"
              title="Aucun modèle ne correspond"
              actions={
                <>
                  {filtered && (
                    <Button size="sm" onClick={() => setFilters(DEFAULT_FILTERS)}>
                      Réinitialiser les filtres
                    </Button>
                  )}
                  <Button
                    size="sm"
                    variant={filtered ? 'ghost' : 'primary'}
                    onClick={() => overlays.open('vehicleSearch')}
                  >
                    Changer de dates ou de ville
                  </Button>
                </>
              }
            >
              {filtered
                ? 'Élargissez vos filtres, ou changez de dates ou de ville.'
                : `Aucun véhicule n'est disponible à ${city} sur ces dates. Essayez d'autres dates ou une autre ville.`}
            </EmptyState>
          ) : (
            <div className={styles.vgrid} aria-busy={!list}>
              {list
                ? list.map((v) => <VehicleCard key={v.id} vehicle={v} />)
                : Array.from({ length: 6 }, (_, i) => (
                    <div key={i} className={styles.cardSk}>
                      <Skeleton height="100%" radius={26} />
                    </div>
                  ))}
            </div>
          )}
          <div className={styles.note}>
            <span className={styles.noteIc}>
              <Icon name="shieldCheck" size={22} strokeWidth={1.9} />
            </span>
            <div>
              <b>Vous réservez un modèle, pas une agence au hasard.</b>
              <p className="t-small">
                Cardnd transmet votre demande aux agences vérifiées de {city}. La première qui confirme vous remet le
                véhicule, et votre carte n'est débitée qu'à ce moment-là.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
