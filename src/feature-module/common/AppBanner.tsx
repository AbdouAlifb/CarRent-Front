import React, { useState, useEffect } from "react";
import "../../style/stylesheet/AppBanner.css";

const AppBanner: React.FC = () => {
  const [showBanner, setShowBanner] = useState(false);
  const [platform, setPlatform] = useState<"ios" | "android" | null>(null);

  useEffect(() => {
    // Detect mobile OS
    const detectMobileOS = () => {
      const ua = navigator.userAgent.toLowerCase();
      
      if (/iphone|ipad|ipod/.test(ua)) {
        return "ios";
      } else if (/android/.test(ua)) {
        return "android";
      }
      return null;
    };

    //if banner was previously dismissed
    const dismissed = localStorage.getItem("appBannerDismissed");
    const dismissedTime = dismissed ? parseInt(dismissed) : 0;
    const oneDayInMs = 1 * 60 * 60 * 1000;
    
    const os = detectMobileOS();
    
    //if mobile AND (never dismissed OR dismissed >1h ago) show banner 
    if (os && (!dismissed || Date.now() - dismissedTime > oneDayInMs)) {
      setPlatform(os);
      setShowBanner(true);
    }
  }, []);

  const handleDismiss = () => {
    localStorage.setItem("appBannerDismissed", Date.now().toString());
    setShowBanner(false);
  };

  const handleOpenApp = () => {
    if (!platform) return;
    
    const appUrl = platform === "ios" 
      ? "https://apps.apple.com/ma/app/cardnd/id6754260216"
      : "https://play.google.com/store/apps/details?id=com.openlluna.cardnd";
    
    window.location.href = appUrl;
  };

  if (!showBanner || !platform) return null;

  return (
    <div className="app-banner">
      <button 
        className="app-banner-close" 
        onClick={handleDismiss}
        aria-label="Close banner"
      >
        <i className="fa fa-times" />
      </button>
      
      <div className="app-banner-content">
        <div className="app-banner-icon">
          <img 
            src="/assets/img/logo-smalln.png" 
            alt="Cardnd" 
            className="app-banner-logo"
          />
        </div>
        
        <div className="app-banner-text">
          <h3 className="app-banner-title">Get the app</h3>
          <p className="app-banner-subtitle">
            The fastest, easiest way to Cardnd
          </p>
        </div>
        
        <button 
          className="app-banner-button" 
          onClick={handleOpenApp}
        >
          Use app
        </button>
      </div>
    </div>
  );
};

export default AppBanner;