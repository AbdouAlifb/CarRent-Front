import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Activity, ActivityCategory } from './types';
import { resolveActivityImg } from './activityImgUtils';
import './activityCategoryStrip.css';

const resolveImg = (path?: string) => resolveActivityImg(path) || null;

interface Props {
  activities: Activity[];
}

interface CatEntry {
  category: ActivityCategory;
  count: number;
}

const ActivityCategoryStrip: React.FC<Props> = ({ activities }) => {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [showLeft, setShowLeft] = useState(false);
  const [showRight, setShowRight] = useState(true);
  const [isMobile, setIsMobile] = useState(false);

  // Derive categories directly from populated activities — guarantees every shown
  // category has count ≥ 1 and clicking it will always return results from the API.
  const cats = useMemo<CatEntry[]>(() => {
    const map = new Map<string, CatEntry>();
    activities.forEach(a => {
      if (!a.categoryId || typeof a.categoryId !== 'object') return;
      const cat = a.categoryId as ActivityCategory;
      if (!cat._id) return;
      const existing = map.get(cat._id);
      if (existing) {
        existing.count += 1;
      } else {
        map.set(cat._id, { category: cat, count: 1 });
      }
    });
    return Array.from(map.values()).sort((a, b) => b.count - a.count);
  }, [activities]);

  const checkScroll = () => {
    if (!scrollRef.current) return;
    const { scrollLeft, scrollWidth, clientWidth } = scrollRef.current;
    setShowLeft(scrollLeft > 0);
    setShowRight(scrollLeft < scrollWidth - clientWidth - 10);
  };

  const scroll = (dir: 'left' | 'right') => {
    scrollRef.current?.scrollBy({ left: dir === 'left' ? -360 : 360, behavior: 'smooth' });
    setTimeout(checkScroll, 300);
  };

  useEffect(() => {
    const onResize = () => { setIsMobile(window.innerWidth <= 768); checkScroll(); };
    onResize();
    const ref = scrollRef.current;
    ref?.addEventListener('scroll', checkScroll);
    window.addEventListener('resize', onResize);
    return () => { ref?.removeEventListener('scroll', checkScroll); window.removeEventListener('resize', onResize); };
  }, [cats]);

  if (cats.length === 0) return null;

  return (
    <div className="act-cat-strip">
      <div className="act-cat-wrapper">
        {!isMobile && (
          <button className="act-cat-arrow act-cat-arrow--left" onClick={() => scroll('left')} aria-label="Précédent" disabled={!showLeft}>
            <i className="fas fa-chevron-left" />
          </button>
        )}

        <div className="act-cat-scroll" ref={scrollRef}>
          {cats.map(({ category, count }) => {
            const imageUrl = resolveImg(category.image);
            return (
              <Link
                key={category._id}
                className="act-cat-card"
                to={`/activities?categoryId=${encodeURIComponent(category._id)}`}
                aria-label={category.name}
              >
                <div className="act-cat-card__img-wrap">
                  {imageUrl ? (
                    <img src={imageUrl} alt={category.name} className="act-cat-card__img" loading="lazy" />
                  ) : (
                    <div className="act-cat-card__img-placeholder" />
                  )}
                </div>
                <p className="act-cat-card__name">{category.name}</p>
                <p className="act-cat-card__count">{count} disponible{count > 1 ? 's' : ''}</p>
              </Link>
            );
          })}
        </div>

        {!isMobile && (
          <button className="act-cat-arrow act-cat-arrow--right" onClick={() => scroll('right')} aria-label="Suivant" disabled={!showRight}>
            <i className="fas fa-chevron-right" />
          </button>
        )}
      </div>
    </div>
  );
};

export default ActivityCategoryStrip;
