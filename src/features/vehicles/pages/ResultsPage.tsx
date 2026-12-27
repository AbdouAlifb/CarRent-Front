import clsx from 'clsx';
import { addDays, parseISO } from 'date-fns';
import { useCallback, useMemo, useState } from 'react';
import { useShell } from '@/app/shell/ShellContext';
import { useOverlays } from '@/app/state/overlays';
import { useFormat } from '@/app/state/preferences';
import { VehicleCard } from '@/components/cards/VehicleCard';
import { Seo } from '@/components/seo/Seo';
import { Button, Chip, ChipGroup, EmptyState, Icon, IconButton, Segmented, Skeleton, useToast } from '@/design-system';
import { ns, useT } from '@/i18n';
import { toISODate } from '@/lib/clock';
import { billableDays } from '@/lib/rental';
import { ALL_CATEGORIES, type VehicleFilters, type VehicleKind } from '@/services/domain';
import { usePlatformConfig, useVehicleResultsPages } from '@/services/queries';
import { cityShort, kindLabel, useKindOptions } from '../components/labels';
import { LongStayHint } from '../components/results/LongStayHint';
import { ResultsFilters } from '../components/results/ResultsFilters';
import { resultsCountLabel, resultsSeo } from '../components/results/resultsSeo';
import { activeFilterCount, DEFAULT_FILTERS } from '../components/results/resultsParams';
import { useResultsParams } from '../components/results/useResultsParams';
import { messages } from '../i18n';
import { useBookingOpenUntil } from '../useBookingWindow';
import { beyondWindow, shortDay } from '@/lib/bookingWindow';
import styles from './ResultsPage.module.css';

/** Long-stay discount thresholds of the platform (weekly, then monthly rate). */
const WEEK = 7;

/**
 * Results (screens 03, 04): search summary, category chips, filters panel or sheet, long-stay hint and the vehicle
 * grid, loaded page by page from the API («Voir plus», P15).
 */
export default function ResultsPage() {
  const { search, filters, apply, categoryNames, categorySlug, categories } = useResultsParams();
  const [filtersOpen, setFiltersOpen] = useState(false);
  const overlays = useOverlays();
  const toast = useToast();
  const results = useVehicleResultsPages(search, filters);
  const config = usePlatformConfig();
  const t = useT(messages);
  const tc = useT(ns.common);
  const f = useFormat();
  const kindOptions = useKindOptions();

  const days = billableDays(search.start, search.end, search.pickupTime, search.returnTime);
  const city = cityShort(search.city);
  const list = useMemo(() => results.data?.pages.flatMap((p) => p.items), [results.data]);
  // API-VEH-5: a platform blackout on these dates (the search answers `blackout: true` and no vehicle).
  const blackout = results.data?.pages[0]?.blackout === true;
  // Booking window (2026-12-27): the server returns no vehicle for a pickup past the last bookable day.
  const openUntil = useBookingOpenUntil();
  const tooFar = beyondWindow(search.start, openUntil);
  const countLabel = list ? resultsCountLabel(list.length, !!results.hasNextPage, t) : null;
  const seo = resultsSeo({
    search,
    category: filters.category,
    slug: categorySlug,
    list,
    more: !!results.hasNextPage,
    t,
  });
  const chips = categoryNames.includes(filters.category) ? categoryNames : [...categoryNames, filters.category];
  const filterCount = activeFilterCount(filters);
  const filtered = filterCount > 0 || filters.category !== DEFAULT_FILTERS.category;
  const showLongStay = !!list?.length && days < WEEK && (config.data?.longStay.weeklyPct ?? 0) > 0;

  const openFilters = useCallback(() => setFiltersOpen(true), []);
  const closeFilters = useCallback(() => setFiltersOpen(false), []);
  const actions = useMemo(
    () => (
      <IconButton
        icon="filter"
        label={t('results.filters')}
        strokeWidth={2}
        badge={filterCount}
        badgeTone="primary"
        size={42}
        aria-haspopup="dialog"
        onClick={openFilters}
      />
    ),
    [filterCount, openFilters, t],
  );
  useShell({ actions });

  const setFilters = (patch: Partial<VehicleFilters>) => apply({ filters: patch });
  const setKind = (kind: VehicleKind) =>
    apply({ search: { kind }, filters: { category: ALL_CATEGORIES, transmission: 'all' } });
  const toSevenDays = () => {
    const end = toISODate(addDays(parseISO(search.start), WEEK));
    apply({ search: { end } });
    toast.show(t('results.datesUpdated', { dates: f.range(search.start, end) }));
  };
  const counts = new Map(categories.data?.map((c) => [c.category, c.count]));
  const total = categories.data?.reduce((sum, c) => sum + c.count, 0);

  return (
    <div className="l-wrap m-page">
      <Seo title={seo.title} description={seo.description} path={seo.path} jsonLd={seo.jsonLd} />
      <div className={styles.head}>
        <div>
          <span className="t-eyebrow">
            {kindLabel(search.kind, tc)} · {f.range(search.start, search.end)} · {search.pickupTime}
          </span>
          <h1 className={clsx('t-display t-h2', styles.title)}>
            {t.rich('results.title', {
              models: countLabel ?? <Skeleton className={styles.countSk} width="4.6em" height="0.9em" radius={12} />,
              city,
              serif: (c) => <span className="t-serif">{c}</span>,
            })}
          </h1>
          <p className={clsx('t-lead', styles.lead)}>{t.rich('results.lead', { days: f.days(days) })}</p>
        </div>
        <Segmented
          className={styles.seg}
          label={t('kind.label')}
          options={kindOptions}
          value={search.kind}
          onChange={setKind}
        />
      </div>

      <div className={styles.bar}>
        <ChipGroup className={styles.chips} role="group" aria-label={t('categories')}>
          {chips.map((c) => (
            <Chip
              key={c}
              selected={filters.category === c}
              count={c === ALL_CATEGORIES ? total : counts.get(c)}
              onClick={() => setFilters({ category: c })}
            >
              {c === ALL_CATEGORIES ? tc('allCategories') : c}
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
          {t('results.filters')}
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
          {results.isError && !results.isFetchNextPageError ? (
            <EmptyState
              icon="alert"
              title={t('error.vehicles')}
              actions={
                <Button size="sm" onClick={() => void results.refetch()}>
                  {tc('retry')}
                </Button>
              }
            >
              {t('checkConnection')}
            </EmptyState>
          ) : blackout && list?.length === 0 ? (
            <EmptyState
              icon="calendar"
              title={t('alt.blackoutTitle')}
              actions={
                <Button size="sm" onClick={() => overlays.open('vehicleSearch')}>
                  {t('alt.changeDates')}
                </Button>
              }
            >
              {t.rich('alt.blackout', { city })}
            </EmptyState>
          ) : tooFar && list?.length === 0 ? (
            <EmptyState
              icon="calendar"
              title={t('window.openUntil', { date: shortDay(openUntil) })}
              actions={
                <Button size="sm" onClick={() => overlays.open('vehicleSearch')}>
                  {t('alt.changeDates')}
                </Button>
              }
            >
              {t('window.searchBeyond', { date: shortDay(openUntil) })}
            </EmptyState>
          ) : list?.length === 0 ? (
            <EmptyState
              icon="search"
              title={t('results.empty.title')}
              actions={
                <>
                  {filtered && (
                    <Button size="sm" onClick={() => setFilters(DEFAULT_FILTERS)}>
                      {t('results.empty.reset')}
                    </Button>
                  )}
                  <Button
                    size="sm"
                    variant={filtered ? 'ghost' : 'primary'}
                    onClick={() => overlays.open('vehicleSearch')}
                  >
                    {t('results.empty.change')}
                  </Button>
                </>
              }
            >
              {filtered ? t('results.empty.filtered') : t('results.empty.text', { city })}
            </EmptyState>
          ) : (
            <>
              <div className={styles.vgrid} aria-busy={!list || results.isFetchingNextPage}>
                {list
                  ? list.map((v) => <VehicleCard key={v.id} vehicle={v} />)
                  : Array.from({ length: 6 }, (_, i) => (
                      <div key={i} className={styles.cardSk}>
                        <Skeleton height="100%" radius={26} />
                      </div>
                    ))}
              </div>
              {results.hasNextPage && (
                <div className={styles.more}>
                  <Button
                    variant="ghost"
                    loading={results.isFetchingNextPage}
                    onClick={() => void results.fetchNextPage()}
                  >
                    {t('results.more')}
                  </Button>
                </div>
              )}
              {results.isFetchNextPageError && (
                <p className={styles.moreError} role="alert">
                  {t('results.moreError')}
                </p>
              )}
            </>
          )}
          <div className={styles.note}>
            <span className={styles.noteIc}>
              <Icon name="shieldCheck" size={22} strokeWidth={1.9} />
            </span>
            <div>
              <b>{t('results.note.title')}</b>
              <p className="t-small">{t.rich('results.note.text', { city })}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
