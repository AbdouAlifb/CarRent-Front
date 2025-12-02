import { useEffect, useState } from 'react';

export const useScrollBanner = (bannerHeight = 420) => {
  const [isScrolled, setIsScrolled] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      const scrollThreshold = bannerHeight * 0.7;
      const scrolled = window.scrollY > scrollThreshold;
      
      if (scrolled !== isScrolled) {
        setIsScrolled(scrolled);
        
        const event = new CustomEvent('cardnd:search-shrink', { 
          detail: scrolled 
        });
        window.dispatchEvent(event);
      }
    };

    window.addEventListener('scroll', handleScroll);
    handleScroll();

    return () => {
      window.removeEventListener('scroll', handleScroll);
    };
  }, [bannerHeight, isScrolled]);

  return isScrolled;
};