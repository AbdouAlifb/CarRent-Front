import React from 'react';
import SearchNav from '../common/searchNav';
import '../../style/stylesheet/heroBanner.css';
import ImageWithBasePath from "../../core/data/img/ImageWithBasePath";
import { useScrollBanner } from '../../hooks/useScrollBanner';

interface HeroBannerProps {
  bannerImage?: string;
  overlayOpacity?: number;
  searchSlot?: React.ReactNode;
  alt?: string;
}

const HeroBanner: React.FC<HeroBannerProps> = ({
  bannerImage = "assets/banner/banner-hero-3.jpeg",
  overlayOpacity = 0.3,
  searchSlot,
  alt = "Rent a car in Morocco",
}) => {
  useScrollBanner(420); // 420px = banner height, triggers search move at 70%

  return (
    <div className="hero-banner-section">
      <ImageWithBasePath
        src={bannerImage}
        className="hero-banner-image"
        alt={alt}
      />
      <div
        className="hero-banner-overlay"
        style={{ opacity: overlayOpacity }}
      />

      {/* Search Bar Overlay */}
      <div className="hero-banner-search">
        {searchSlot ?? <SearchNav />}
      </div>
    </div>
  );
};

export default HeroBanner;