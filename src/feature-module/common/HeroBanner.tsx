import React from 'react';
import SearchNav from '../common/searchNav';
import '../../style/stylesheet/heroBanner.css';
import ImageWithBasePath from "../../core/data/img/ImageWithBasePath";
import { useScrollBanner } from '../../hooks/useScrollBanner';

interface HeroBannerProps {
  bannerImage?: string;
  overlayOpacity?: number;
}

const HeroBanner: React.FC<HeroBannerProps> = ({ 
  bannerImage = "assets/banner/banner-hero-3.jpeg",
  overlayOpacity = 0.3 
}) => {
  useScrollBanner(420); // 420px = banner height, triggers search move at 70%

  return (
    <div className="hero-banner-section">
      <ImageWithBasePath
        src={bannerImage}
        className="hero-banner-image" 
        alt="Rent a car in Morocco"
      />
      <div 
        className="hero-banner-overlay"
        style={{ opacity: overlayOpacity }}
      />
      
      {/* Search Bar Overlay */}
      <div className="hero-banner-search">
        <SearchNav />
      </div>
    </div>
  );
};

export default HeroBanner;