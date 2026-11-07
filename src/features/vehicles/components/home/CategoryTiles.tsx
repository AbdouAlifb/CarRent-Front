import clsx from 'clsx';
import { useState, type CSSProperties } from 'react';
import { Link } from 'react-router';
import { resultsUrl } from '@/app/paths';
import { useMoney } from '@/app/state/preferences';
import { useVehicleSearch } from '@/app/state/vehicleSearch';
import { Icon, Segmented, Skeleton } from '@/design-system';
import { useT } from '@/i18n';
import { ALL_CATEGORIES, type CategorySummary, type VehicleKind } from '@/services/domain';
import { useVehicleCategories } from '@/services/queries';
import { messages } from '../../i18n';
import { useKindOptions } from '../labels';
import { SectionError } from '../SectionError';
import styles from './CategoryTiles.module.css';

/** Tile tints are presentational: one soft colour per category (server names), by position for unknown ones. */
// i18n-ignore-start: category names as the server stores them (keys, not labels)
const TILE_BG: Record<string, string> = {
  Économique: '#EDF3E3',
  'SUV / 4×4': '#F2F5F1',
  'Van / MPV': '#F4F0E7',
  Sport: '#EAF1EC',
  Luxe: '#EDEFF5',
  'SUV Luxe': '#F3F1EF',
};
// i18n-ignore-end
const TILE_FALLBACK = ['#EDF3E3', '#F2F5F1', '#F4F0E7', '#EAF1EC', '#EDEFF5', '#F3F1EF'];

interface Tile {
  category: string;
  label: string;
  fromPrice: number;
  image: string;
}

/** Bikes have only a few categories: an «all bikes» tile leads the row, as in the mockup. */
function toTiles(kind: VehicleKind, cats: CategorySummary[], allMotos: string): Tile[] {
  const tiles = cats.map((c) => ({ category: c.category, label: c.category, fromPrice: c.fromPrice, image: c.image }));
  if (kind === 'car' || cats.length === 0) return tiles;
  const cheapest = cats.reduce((a, b) => (b.fromPrice < a.fromPrice ? b : a));
  return [
    { category: ALL_CATEGORIES, label: allMotos, fromPrice: cheapest.fromPrice, image: cheapest.image },
    ...tiles,
  ];
}

/** «Trouvez le bon véhicule.»: category tiles for cars or bikes; a tile opens the results filtered on it. */
export function CategoryTiles({ headingClassName }: { headingClassName?: string }) {
  const money = useMoney();
  const t = useT(messages);
  const kindOptions = useKindOptions();
  const { search } = useVehicleSearch();
  const [kind, setKind] = useState<VehicleKind>(search.kind);
  const { data, isPending, isError, refetch } = useVehicleCategories(kind, search.city);
  const tiles = data ? toTiles(kind, data, t('categories.allMotos')) : [];

  return (
    <section className="l-wrap l-section">
      <div className="l-section-head">
        <div>
          <span className="t-eyebrow">{t('categories')}</span>
          <h2 className={clsx('t-display t-h2', headingClassName)}>
            {t.rich('categories.title', { serif: (c) => <span className="t-serif">{c}</span> })}
          </h2>
        </div>
        <Segmented
          className={styles.seg}
          label={t('kind.label')}
          options={kindOptions}
          value={kind}
          onChange={setKind}
        />
      </div>
      {isError ? (
        <SectionError title={t('categories.error')} onRetry={() => void refetch()} />
      ) : (
        <div className={styles.tiles}>
          {isPending &&
            Array.from({ length: kind === 'car' ? 6 : 3 }, (_, i) => (
              <div key={i} className={styles.tileSk}>
                <Skeleton height="100%" radius={26} />
              </div>
            ))}
          {tiles.map((tile, i) => (
            <Link
              key={tile.category}
              to={resultsUrl({ ...search, kind }, tile.category)}
              className={clsx(styles.tile, 'm-lift')}
              style={
                { '--tile-bg': TILE_BG[tile.category] ?? TILE_FALLBACK[i % TILE_FALLBACK.length] } as CSSProperties
              }
            >
              <span className={styles.arr}>
                <Icon name="arrowRight" size={16} strokeWidth={2.2} />
              </span>
              <span className={styles.tl}>
                <b className="t-display">{tile.label}</b>
                <span>{t.rich('categories.from', { price: money(tile.fromPrice) })}</span>
              </span>
              <span className={styles.tv}>
                {/* Lazy: below the hero, and no build-time preload competing with the hero image (LCP). */}
                <img className="m-lift-car" src={tile.image} alt="" loading="lazy" />
              </span>
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}
