import clsx from 'clsx';
import { useState, type CSSProperties } from 'react';
import { useNavigate } from 'react-router';
import { resultsUrl } from '@/app/paths';
import { useMoney } from '@/app/state/preferences';
import { useVehicleSearch } from '@/app/state/vehicleSearch';
import { Icon, Segmented, Skeleton } from '@/design-system';
import type { CategorySummary, VehicleKind } from '@/services/domain';
import { useVehicleCategories } from '@/services/queries';
import { KIND_OPTIONS } from '../labels';
import { SectionError } from '../SectionError';
import styles from './CategoryTiles.module.css';

/** Tile tints are presentational: one soft colour per category, by position for unknown ones. */
const TILE_BG: Record<string, string> = {
  Économique: '#EDF3E3',
  'SUV / 4×4': '#F2F5F1',
  'Van / MPV': '#F4F0E7',
  Sport: '#EAF1EC',
  Luxe: '#EDEFF5',
  'SUV Luxe': '#F3F1EF',
};
const TILE_FALLBACK = ['#EDF3E3', '#F2F5F1', '#F4F0E7', '#EAF1EC', '#EDEFF5', '#F3F1EF'];

interface Tile {
  category: string;
  label: string;
  fromPrice: number;
  image: string;
}

/** Bikes have only a few categories: an «all bikes» tile leads the row, as in the mockup. */
function toTiles(kind: VehicleKind, cats: CategorySummary[]): Tile[] {
  const tiles = cats.map((c) => ({ category: c.category, label: c.category, fromPrice: c.fromPrice, image: c.image }));
  if (kind === 'car' || cats.length === 0) return tiles;
  const cheapest = cats.reduce((a, b) => (b.fromPrice < a.fromPrice ? b : a));
  return [
    { category: 'Toutes', label: 'Toutes les motos', fromPrice: cheapest.fromPrice, image: cheapest.image },
    ...tiles,
  ];
}

/** «Trouvez le bon véhicule.»: category tiles for cars or bikes; a tile opens the results filtered on it. */
export function CategoryTiles({ headingClassName }: { headingClassName?: string }) {
  const navigate = useNavigate();
  const money = useMoney();
  const { search } = useVehicleSearch();
  const [kind, setKind] = useState<VehicleKind>(search.kind);
  const { data, isPending, isError, refetch } = useVehicleCategories(kind, search.city);
  const tiles = data ? toTiles(kind, data) : [];

  return (
    <section className="l-wrap l-section">
      <div className="l-section-head">
        <div>
          <span className="t-eyebrow">Catégories</span>
          <h2 className={clsx('t-display t-h2', headingClassName)}>
            Trouvez le bon <span className="t-serif">véhicule.</span>
          </h2>
        </div>
        <Segmented
          className={styles.seg}
          label="Type de véhicule"
          options={KIND_OPTIONS}
          value={kind}
          onChange={setKind}
        />
      </div>
      {isError ? (
        <SectionError title="Impossible de charger les catégories" onRetry={() => void refetch()} />
      ) : (
        <div className={styles.tiles}>
          {isPending &&
            Array.from({ length: kind === 'car' ? 6 : 3 }, (_, i) => (
              <div key={i} className={styles.tileSk}>
                <Skeleton height="100%" radius={26} />
              </div>
            ))}
          {tiles.map((t, i) => (
            <button
              key={t.category}
              type="button"
              className={clsx(styles.tile, 'm-lift')}
              style={{ '--tile-bg': TILE_BG[t.category] ?? TILE_FALLBACK[i % TILE_FALLBACK.length] } as CSSProperties}
              onClick={() => navigate(resultsUrl({ ...search, kind }, t.category))}
            >
              <span className={styles.arr}>
                <Icon name="arrowRight" size={16} strokeWidth={2.2} />
              </span>
              <span className={styles.tl}>
                <b className="t-display">{t.label}</b>
                <span>dès {money(t.fromPrice)} / jour</span>
              </span>
              <span className={styles.tv}>
                <img className="m-lift-car" src={t.image} alt="" />
              </span>
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
