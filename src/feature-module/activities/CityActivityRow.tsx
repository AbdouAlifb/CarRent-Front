import React, { useRef, useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import ActivityCard from './ActivityCard';
import { Activity } from './types';
import './cityActivityRow.css';

interface Props {
  city: string;
  activities: Activity[];
  wishlistIds?: string[];
  onWishlistClick?: (id: string, e: React.MouseEvent) => void;
}

const CityActivityRow: React.FC<Props> = ({ city, activities, wishlistIds = [], onWishlistClick }) => {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [showLeft, setShowLeft] = useState(false);
  const [showRight, setShowRight] = useState(true);
  const [isMobile, setIsMobile] = useState(false);

  const checkScroll = () => {
    if (!scrollRef.current) return;
    const { scrollLeft, scrollWidth, clientWidth } = scrollRef.current;
    setShowLeft(scrollLeft > 0);
    setShowRight(scrollLeft < scrollWidth - clientWidth - 10);
  };

  const scroll = (dir: 'left' | 'right') => {
    scrollRef.current?.scrollBy({ left: dir === 'left' ? -400 : 400, behavior: 'smooth' });
    setTimeout(checkScroll, 300);
  };

  useEffect(() => {
    const onResize = () => {
      const mobile = window.innerWidth <= 768;
      setIsMobile(mobile);
      if (!mobile) checkScroll();
    };
    onResize();
    checkScroll();
    const ref = scrollRef.current;
    ref?.addEventListener('scroll', checkScroll);
    window.addEventListener('resize', onResize);
    return () => {
      ref?.removeEventListener('scroll', checkScroll);
      window.removeEventListener('resize', onResize);
    };
  }, [activities]);

  if (!activities.length) return null;

  return (
    <div className="act-city-section">
      <div className="act-city-container">
        <Link to={`/activities?city=${encodeURIComponent(city)}`} className="act-city-title-link">
          <h2 className="act-city-title">
            Expériences à {city} <span><i className="fas fa-chevron-right" /></span>
          </h2>
        </Link>

        <div className="act-city-wrapper">
          {!isMobile && (
            <button
              className="act-scroll-arrow act-scroll-arrow--left"
              onClick={() => scroll('left')}
              aria-label="Précédent"
              disabled={!showLeft}
            >
              <i className="fas fa-chevron-left" />
            </button>
          )}

          <div className="act-city-scroll" ref={scrollRef}>
            {activities.map(a => (
              <div key={a._id} className="act-city-item">
                <ActivityCard
                  activity={a}
                  isWishlisted={wishlistIds.includes(a._id)}
                  onWishlistClick={onWishlistClick}
                />
              </div>
            ))}
          </div>

          {!isMobile && (
            <button
              className="act-scroll-arrow act-scroll-arrow--right"
              onClick={() => scroll('right')}
              aria-label="Suivant"
              disabled={!showRight}
            >
              <i className="fas fa-chevron-right" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default CityActivityRow;
