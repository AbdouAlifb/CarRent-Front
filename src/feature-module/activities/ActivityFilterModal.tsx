import React, { useEffect, useState } from 'react';
import axios from 'axios';
import BASE_URL from '../../config';
import { Activity, ActivityCategory } from './types';
import { ACTIVITY_CATEGORIES_VISIBLE } from '../../core/featureFlags';
import './activityFilterModal.css';

export interface LocalFilters {
  minPrice: number | null;
  maxPrice: number | null;
  durationBucket: '' | 'court' | 'moyen' | 'long' | 'journee';
  minRating: number | null;
  difficulty: '' | 'easy' | 'moderate' | 'challenging';
}

export const DEFAULT_FILTERS: LocalFilters = {
  minPrice: null,
  maxPrice: null,
  durationBucket: '',
  minRating: null,
  difficulty: '',
};

export const effectivePrice = (a: Activity): number =>
  a.pricingModel === 'per_person'
    ? (a.basePricePerPerson || 0)
    : (a.basePricePerGroup || 0);

const applyLocalFilters = (list: Activity[], filters: LocalFilters): Activity[] => {
  let out = [...list];
  if (filters.minPrice !== null) out = out.filter(a => effectivePrice(a) >= filters.minPrice!);
  if (filters.maxPrice !== null) out = out.filter(a => effectivePrice(a) <= filters.maxPrice!);
  if (filters.minRating !== null) out = out.filter(a => (a.ratingStats?.avg || 0) >= filters.minRating!);
  if (filters.difficulty) out = out.filter(a => a.difficulty === filters.difficulty);
  if (filters.durationBucket) {
    out = out.filter(a => {
      const d = a.durationMinutes;
      if (filters.durationBucket === 'court')   return d <= 60;
      if (filters.durationBucket === 'moyen')   return d > 60  && d <= 180;
      if (filters.durationBucket === 'long')    return d > 180 && d <= 360;
      if (filters.durationBucket === 'journee') return d > 360;
      return true;
    });
  }
  return out;
};

interface Props {
  isOpen: boolean;
  onClose: () => void;
  initialCategoryId: string;
  localFilters: LocalFilters;
  onApply: (categoryId: string, filters: LocalFilters) => void;
  activities: Activity[];
}

const DURATION_BUCKETS = [
  { key: 'court',   label: '< 1h' },
  { key: 'moyen',   label: '1 – 3h' },
  { key: 'long',    label: '3 – 6h' },
  { key: 'journee', label: '+ 6h' },
] as const;

const DIFFICULTY_OPTIONS = [
  { key: 'easy',        label: 'Facile' },
  { key: 'moderate',    label: 'Moyen' },
  { key: 'challenging', label: 'Difficile' },
] as const;

const RATING_OPTIONS = [
  { value: 4,   label: '4+ ★' },
  { value: 4.5, label: '4,5+ ★' },
];

const ActivityFilterModal: React.FC<Props> = ({
  isOpen, onClose, initialCategoryId, localFilters, onApply, activities,
}) => {
  const [categories, setCategories] = useState<ActivityCategory[]>([]);
  const [draftCategoryId, setDraftCategoryId] = useState(initialCategoryId);
  const [draft, setDraft] = useState<LocalFilters>({ ...localFilters });

  // Sync draft when modal opens
  useEffect(() => {
    if (isOpen) {
      setDraftCategoryId(initialCategoryId);
      setDraft({ ...localFilters });
    }
  }, [isOpen, initialCategoryId, localFilters]);

  // Fetch activity categories once
  useEffect(() => {
    if (!ACTIVITY_CATEGORIES_VISIBLE) return;  // no chips to render — skip the request
    axios.get(`${BASE_URL}/api/categories?type=activities`)
      .then(r => setCategories(Array.isArray(r.data) ? r.data : []))
      .catch(e => console.error('[ActivityFilterModal]', e));
  }, []);

  // Block body scroll when open
  useEffect(() => {
    if (isOpen) document.body.style.overflow = 'hidden';
    else document.body.style.overflow = '';
    return () => { document.body.style.overflow = ''; };
  }, [isOpen]);

  if (!isOpen) return null;

  const previewCount = applyLocalFilters(
    draftCategoryId
      ? activities.filter(a => {
          const id = typeof a.categoryId === 'string' ? a.categoryId : (a.categoryId as ActivityCategory)?._id;
          return id === draftCategoryId;
        })
      : activities,
    draft,
  ).length;

  const hasAnyDraft = !!draftCategoryId || draft.minPrice !== null || draft.maxPrice !== null ||
    !!draft.durationBucket || draft.minRating !== null || !!draft.difficulty;

  const handleClear = () => {
    setDraftCategoryId('');
    setDraft({ ...DEFAULT_FILTERS });
  };

  return (
    <div className="afm-overlay" onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="afm-modal" role="dialog" aria-modal="true" aria-label="Filtres">

        {/* Header */}
        <div className="afm-header">
          <h2>Filtres</h2>
          <button className="afm-close" onClick={onClose} aria-label="Fermer">
            <i className="fas fa-times" />
          </button>
        </div>

        {/* Body */}
        <div className="afm-body">

          {/* Categories */}
          {ACTIVITY_CATEGORIES_VISIBLE && categories.length > 0 && (
            <div className="afm-section">
              <p className="afm-section-title">Catégorie</p>
              <div className="afm-chips">
                {categories.map(c => (
                  <button
                    key={c._id}
                    className={`afm-chip${draftCategoryId === c._id ? ' active' : ''}`}
                    onClick={() => setDraftCategoryId(draftCategoryId === c._id ? '' : c._id)}
                  >
                    {c.name}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Price */}
          <div className="afm-section">
            <p className="afm-section-title">Prix (MAD)</p>
            <div className="afm-price-row">
              <div className="afm-price-field">
                <label>Minimum</label>
                <input
                  type="number"
                  className="afm-price-input"
                  min={0}
                  placeholder="0"
                  value={draft.minPrice ?? ''}
                  onChange={e => setDraft(d => ({ ...d, minPrice: e.target.value ? Number(e.target.value) : null }))}
                />
              </div>
              <span className="afm-price-sep">–</span>
              <div className="afm-price-field">
                <label>Maximum</label>
                <input
                  type="number"
                  className="afm-price-input"
                  min={0}
                  placeholder="Illimité"
                  value={draft.maxPrice ?? ''}
                  onChange={e => setDraft(d => ({ ...d, maxPrice: e.target.value ? Number(e.target.value) : null }))}
                />
              </div>
            </div>
          </div>

          {/* Duration */}
          <div className="afm-section">
            <p className="afm-section-title">Durée</p>
            <div className="afm-chips">
              {DURATION_BUCKETS.map(b => (
                <button
                  key={b.key}
                  className={`afm-chip${draft.durationBucket === b.key ? ' active' : ''}`}
                  onClick={() => setDraft(d => ({ ...d, durationBucket: d.durationBucket === b.key ? '' : b.key }))}
                >
                  {b.label}
                </button>
              ))}
            </div>
          </div>

          {/* Difficulty */}
          <div className="afm-section">
            <p className="afm-section-title">Niveau</p>
            <div className="afm-chips">
              {DIFFICULTY_OPTIONS.map(o => (
                <button
                  key={o.key}
                  className={`afm-chip${draft.difficulty === o.key ? ' active' : ''}`}
                  onClick={() => setDraft(d => ({ ...d, difficulty: d.difficulty === o.key ? '' : o.key }))}
                >
                  {o.label}
                </button>
              ))}
            </div>
          </div>

          {/* Rating */}
          <div className="afm-section">
            <p className="afm-section-title">Note minimum</p>
            <div className="afm-chips">
              {RATING_OPTIONS.map(o => (
                <button
                  key={o.value}
                  className={`afm-chip${draft.minRating === o.value ? ' active' : ''}`}
                  onClick={() => setDraft(d => ({ ...d, minRating: d.minRating === o.value ? null : o.value }))}
                >
                  {o.label}
                </button>
              ))}
            </div>
          </div>

        </div>

        {/* Footer */}
        <div className="afm-footer">
          <button className="afm-clear" onClick={handleClear} disabled={!hasAnyDraft}>
            Effacer tout
          </button>
          <button className="afm-apply" onClick={() => onApply(draftCategoryId, draft)}>
            Voir {previewCount} résultat{previewCount !== 1 ? 's' : ''}
          </button>
        </div>

      </div>
    </div>
  );
};

export { applyLocalFilters };
export default ActivityFilterModal;
