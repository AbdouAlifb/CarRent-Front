import React from 'react';
import SearchNav from '../common/searchNav';
import '../../style/stylesheet/heroBanner.css';
import ImageWithBasePath from "../../core/data/img/ImageWithBasePath";

interface HeroBannerProps {
  bannerImage?: string;
  title?: string;
  subtitle?: string;
  overlayOpacity?: number;
}

const HeroBanner: React.FC<HeroBannerProps> = ({ 
  overlayOpacity = 0.3 
}) => {

  return (
    <div className="hero-banner-section">
            <ImageWithBasePath
                src="assets/banner/banner-hero-3.jpeg"
                className="hero-banner-image" 
                alt="banner"
              />
        <div 
          className="hero-banner-overlay"
          style={{
            opacity: overlayOpacity
          }}
        />
        
        {/* Search Bar Overlay */}
        <div className="hero-banner-search">
          <SearchNav />
        </div>
      </div>
  );
};

export default HeroBanner;