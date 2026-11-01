import clsx from 'clsx';
import { useEffect } from 'react';
import { useParams } from 'react-router';
import { paths } from '@/app/paths';
import { ExperienceCard } from '@/components/cards/ExperienceCard';
import { Seo } from '@/components/seo/Seo';
import { useExperienceSearch } from '@/app/state/experienceSearch';
import { DEFAULT_EXPERIENCE_FILTERS } from '@/app/state/defaults';
import { useOverlays } from '@/app/state/overlays';
import { Button, Chip, ChipGroup, EmptyState, Icon, Skeleton } from '@/design-system';
import { useExperienceCategories, useExperiences } from '@/services/queries';
import { CarsCrossLink } from '../components/CarsCrossLink';
import { ExperienceCardSkeleton } from '../components/ExperienceCardSkeleton';
import { ExperiencesHero } from '../components/ExperiencesHero';
import { experienceSummarySub, experienceSummaryTitle } from '../search/labels';
import { listSeo } from '../seo';
import styles from './ExperiencesPage.module.css';

/** «Excursions & Désert» → «excursions-desert». */
const slugify = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

/** Experiences home (screen 14): hero, search summary, category chips, grid, cars cross-link. */
export default function ExperiencesPage() {
  const { categorySlug } = useParams();
  const { filters, update, clear, searched } = useExperienceSearch();
  const { open } = useOverlays();
  const experiences = useExperiences(filters);
  const { data: categories } = useExperienceCategories(filters.city);

  // `/activities/:categorySlug` pre-selects the category once the categories are known.
  const slugCategory = categorySlug
    ? categories?.find((c) => slugify(c.label) === slugify(decodeURIComponent(categorySlug)))?.label
    : undefined;
  useEffect(() => {
    if (slugCategory) update({ category: slugCategory });
  }, [slugCategory, update]);

  const openSearch = () => open('experienceSearch');
  const list = experiences.data;
  const total = (categories ?? []).reduce((n, c) => n + c.count, 0);
  const filtered =
    filters.date !== DEFAULT_EXPERIENCE_FILTERS.date ||
    filters.category !== DEFAULT_EXPERIENCE_FILTERS.category ||
    filters.duration !== DEFAULT_EXPERIENCE_FILTERS.duration;
  const showSummary = searched || filtered;
  // Indexable: one canonical per list (`/activities`, or the category path); the search state is not part of it.
  const seo = listSeo(filters.city, slugCategory ?? null, list);
  const canonical = categorySlug ? `${paths.experiences}/${encodeURIComponent(categorySlug)}` : paths.experiences;

  return (
    <div className="m-page">
      <Seo title={seo.title} description={seo.description} path={canonical} jsonLd={seo.jsonLd} />
      <ExperiencesHero />

      <section className="l-wrap l-section" id="exp-grid">
        <div className="l-section-head">
          <div>
            {list ? (
              <span className="t-eyebrow">
                {list.length} {list.length > 1 ? 'expériences' : 'expérience'} au départ de {filters.city}
              </span>
            ) : (
              <Skeleton width={300} height={15} radius={6} />
            )}
            <h2 className={clsx('t-display t-h2', styles.title)}>
              Choisissez votre <span className="t-serif">aventure.</span>
            </h2>
          </div>
          <Button variant="ghost" size="sm" onClick={openSearch}>
            <Icon name="filter" size={16} strokeWidth={2} />
            Rechercher et filtrer
          </Button>
        </div>

        {showSummary && (
          <div className={styles.summary}>
            <Icon name="search" size={16} strokeWidth={2.2} />
            <span>
              <b>{experienceSummaryTitle(filters)}</b> · {experienceSummarySub(filters)}
            </span>
            <button type="button" className={styles.link} onClick={openSearch}>
              Modifier
            </button>
            <button type="button" className={styles.clear} aria-label="Effacer la recherche" onClick={clear}>
              <Icon name="close" size={14} strokeWidth={2.4} />
            </button>
          </div>
        )}

        {experiences.isError && !list ? (
          <EmptyState
            icon="alert"
            title="Impossible de charger les expériences"
            className={styles.empty}
            actions={
              <Button size="sm" onClick={() => void experiences.refetch()}>
                Réessayer
              </Button>
            }
          >
            Vérifiez votre connexion, puis réessayez.
          </EmptyState>
        ) : (
          <>
            {list && list.length === 0 && (
              <EmptyState
                icon="search"
                title="Aucune expérience ne correspond"
                className={styles.empty}
                actions={
                  <Button size="sm" onClick={clear}>
                    Effacer les filtres
                  </Button>
                }
              >
                Essayez une autre durée ou une autre catégorie.
              </EmptyState>
            )}

            {!categories && (
              <ChipGroup className={styles.chips} aria-hidden="true">
                {[92, 190, 180, 166, 200].map((w, i) => (
                  <Skeleton key={i} width={w} height={42} radius={999} />
                ))}
              </ChipGroup>
            )}
            {categories && categories.length > 0 && (
              <ChipGroup role="group" aria-label="Catégories" className={styles.chips}>
                <Chip
                  selected={filters.category === 'Toutes'}
                  count={total}
                  onClick={() => update({ category: 'Toutes' })}
                >
                  Toutes
                </Chip>
                {categories.map((c) => (
                  <Chip
                    key={c.label}
                    selected={filters.category === c.label}
                    count={c.count}
                    onClick={() => update({ category: c.label })}
                  >
                    {c.label}
                  </Chip>
                ))}
              </ChipGroup>
            )}

            <div className={styles.grid} aria-busy={!list || undefined}>
              {list
                ? list.map((e) => <ExperienceCard key={e.id} experience={e} />)
                : Array.from({ length: 8 }, (_, i) => <ExperienceCardSkeleton key={i} />)}
            </div>
          </>
        )}

        <CarsCrossLink city={filters.city} />
      </section>
    </div>
  );
}
