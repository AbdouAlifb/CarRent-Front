import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import BASE_URL from '../../config';
import './vehicleCrossSellRow.css';
import { useCurrency } from '../../core/context/CurrencyContext';

interface CrossSellVehicle {
  _id: string;
  vehicleType: 'car' | 'bike';
  name?: string;
  brand?: string | { name?: string };
  subBrand?: string;
  model?: string;
  pricePerDay: number;
  pricePerDayDiscounted?: number;
  images: string[];
  city: string;
  averageRating?: number;
}

interface Props {
  city?: string;
}

const getDisplayName = (v: CrossSellVehicle): string => {
  if (v.vehicleType === 'car') {
    const b = typeof v.brand === 'string' ? v.brand : '';
    return [b, v.subBrand].filter(Boolean).join(' ') || v.name || 'Véhicule';
  }
  const b = typeof v.brand === 'object' && v.brand ? v.brand.name : (v.brand as string) || '';
  return [b, v.model].filter(Boolean).join(' ') || 'Moto';
};

const getDetailLink = (v: CrossSellVehicle): string => {
  if (v.vehicleType === 'car') return `/listings/listing-details/${v._id}`;
  return `/listings/listing-grid?city=${encodeURIComponent(v.city)}`;
};

const VehicleCrossSellRow: React.FC<Props> = ({ city }) => {
  const { fmtPrice } = useCurrency();
  const [vehicles, setVehicles] = useState<CrossSellVehicle[]>([]);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [showLeft, setShowLeft] = useState(false);
  const [showRight, setShowRight] = useState(true);
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const params: Record<string, string> = { limit: '10' };
    if (city) params.city = city;
    axios
      .get(`${BASE_URL}/api/client/vehicles-cross-sell`, { params })
      .then(r => setVehicles(Array.isArray(r.data?.vehicles) ? r.data.vehicles : []))
      .catch(e => console.error('[VehicleCrossSellRow]', e));
  }, [city]);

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
  }, [vehicles]);

  if (vehicles.length === 0) return null;

  return (
    <div className="vcs-section">
      <div className="vcs-header">
        <h3 className="vcs-title">Besoin d&apos;un véhicule pour votre expérience ?</h3>
        <Link to="/" className="vcs-viewmore">Voir plus →</Link>
      </div>

      <div className="vcs-wrapper">
        {!isMobile && (
          <button className="vcs-arrow vcs-arrow--left" onClick={() => scroll('left')} disabled={!showLeft} aria-label="Précédent">
            <i className="fas fa-chevron-left" />
          </button>
        )}

        <div className="vcs-scroll" ref={scrollRef}>
          {vehicles.map(v => (
            <Link key={v._id} to={getDetailLink(v)} className="vcs-card">
              <div className="vcs-card__img-wrap">
                {v.images?.[0] ? (
                  <img src={`${BASE_URL}/api${v.images[0]}`} alt={getDisplayName(v)} className="vcs-card__img" loading="lazy" />
                ) : (
                  <div className="vcs-card__img-placeholder" />
                )}
              </div>
              <span className="vcs-card__type-badge">
                {v.vehicleType === 'car' ? 'Voiture' : 'Moto'}
              </span>
              <p className="vcs-card__name">{getDisplayName(v)}</p>
              <p className="vcs-card__city">{v.city}</p>
              <p className="vcs-card__price">
                {v.pricePerDayDiscounted && v.pricePerDayDiscounted < v.pricePerDay
                  ? <>
                      {fmtPrice(v.pricePerDayDiscounted)}<span className="vcs-card__price-original">{fmtPrice(v.pricePerDay)}</span>
                    </>
                  : fmtPrice(v.pricePerDay)
                }
                <span style={{ fontWeight: 400, fontSize: 11, color: '#64748b' }}> /jour</span>
              </p>
            </Link>
          ))}
        </div>

        {!isMobile && (
          <button className="vcs-arrow vcs-arrow--right" onClick={() => scroll('right')} disabled={!showRight} aria-label="Suivant">
            <i className="fas fa-chevron-right" />
          </button>
        )}
      </div>
    </div>
  );
};

export default VehicleCrossSellRow;
