import React, { useId } from "react";
import { Link, useLocation } from "react-router-dom";
import { all_routes } from "../router/all_routes";
import { useLanguage } from "../../core/context/LanguageContext";
import { ACTIVITIES_ENABLED } from "../../core/featureFlags";

const CategoryToggle: React.FC = () => {
  const { translations } = useLanguage();
  const uid = useId().replace(/:/g, "");
  const location = useLocation();
  const isExperiences = ACTIVITIES_ENABLED && location.pathname.startsWith("/activities");
  const isVehicules = !isExperiences;

  // Activities not launched yet → the tab is shown as a disabled "Bientôt" pill
  // instead of a link. Flip REACT_APP_ACTIVITIES_ENABLED to restore it.
  const comingSoonLabel = translations?.nav?.comingSoon ?? "Bientôt";
  const ExperiencesTab: any = ACTIVITIES_ENABLED ? Link : "div";
  const experiencesTabProps: any = ACTIVITIES_ENABLED
    ? {
        to: all_routes.activities,
        role: "tab",
        "aria-selected": isExperiences,
        className: `cat-toggle__tab${isExperiences ? " cat-toggle__tab--active" : ""}`,
      }
    : {
        role: "tab",
        "aria-selected": false,
        "aria-disabled": true,
        title: comingSoonLabel,
        className: "cat-toggle__tab cat-toggle__tab--soon",
      };

  return (
    <>
      <style>{`
        /* ── Toggle wrapper ─────────────────────────────────────────── */
        .cat-toggle {
          display: inline-flex;
          align-items: flex-end;
          gap: 40px;
        }

        /* ── Single tab ─────────────────────────────────────────────── */
        .cat-toggle__tab {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 8px;
          text-decoration: none !important;
          cursor: pointer;
          color: inherit;
          padding-bottom: 0;
        }

        /* ── Icon + label row ───────────────────────────────────────── */
        .cat-toggle__row {
          display: flex;
          align-items: center;
          gap: 10px;
        }

        /* ═══════════════════════════════════════════════════════════
           CAR SVG
        ═══════════════════════════════════════════════════════════ */
        .cat-car-svg {
          width: 54px;
          height: 40px;
          overflow: visible;
          filter: drop-shadow(0 4px 10px rgba(0,0,0,0.18));
          animation: cat-car-drive 2.4s cubic-bezier(0.45,0.05,0.55,0.95) infinite;
          transform-origin: center bottom;
        }
        .cat-toggle__tab:hover .cat-car-svg {
          filter: drop-shadow(0 7px 16px rgba(0,0,0,0.28));
        }

        /* Road-bump drive: subtle bounce + micro-tilt */
        @keyframes cat-car-drive {
          0%   { transform: translateY(0px)  rotate(0deg);   }
          15%  { transform: translateY(-5px) rotate(-0.6deg);}
          30%  { transform: translateY(-2px) rotate(0.3deg); }
          50%  { transform: translateY(-6px) rotate(-0.4deg);}
          70%  { transform: translateY(-1px) rotate(0.5deg); }
          85%  { transform: translateY(-4px) rotate(-0.3deg);}
          100% { transform: translateY(0px)  rotate(0deg);   }
        }

        /* Wheels spin continuously, anchored at their translate origin */
        .cat-car-wheel-spin {
          animation: cat-wheel-spin 1.2s linear infinite;
          transform-origin: 0px 0px;
        }

        @keyframes cat-wheel-spin {
          from { transform: rotate(0deg);   }
          to   { transform: rotate(360deg); }
        }

        /* Headlight glow pulse */
        .cat-car-headlight {
          animation: cat-headlight-pulse 2.4s ease-in-out infinite;
        }
        @keyframes cat-headlight-pulse {
          0%, 100% { opacity: 0.75; }
          50%      { opacity: 1;    }
        }

        /* Speed-line swipe on hover */
        .cat-car-speed-lines {
          opacity: 0;
          transition: opacity 0.2s ease;
        }
        .cat-toggle__tab:hover .cat-car-speed-lines {
          opacity: 1;
        }

        /* ═══════════════════════════════════════════════════════════
           BALLOON SVG (unchanged from ActivitiesTeaser)
        ═══════════════════════════════════════════════════════════ */
        .cat-toggle__balloon-wrap {
          position: relative;
          display: flex;
          align-items: center;
          justify-content: center;
        }
        .cat-toggle__balloon {
          width: 50px;
          height: 50px;
          filter: drop-shadow(0 4px 10px rgba(0,0,0,0.18));
          animation: cat-float 4s cubic-bezier(0.45,0.05,0.55,0.95) infinite;
          transform-origin: center bottom;
        }
        .cat-toggle__tab:hover .cat-toggle__balloon {
          filter: drop-shadow(0 8px 18px rgba(0,0,0,0.28));
        }
        @keyframes cat-float {
          0%   { transform: translateY(0px)  rotate(0deg);    }
          25%  { transform: translateY(-7px) rotate(2deg);    }
          50%  { transform: translateY(-5px) rotate(-1.5deg); }
          75%  { transform: translateY(-8px) rotate(1deg);    }
          100% { transform: translateY(0px)  rotate(0deg);    }
        }

        /* ── NEW badge ──────────────────────────────────────────────── */
        .cat-toggle__new {
          position: absolute;
          top: -6px;
          right: -14px;
          background: #1e293b;
          color: #fff;
          font-size: 8.5px;
          font-weight: 800;
          letter-spacing: 0.14em;
          text-transform: uppercase;
          padding: 3px 8px 3px 7px;
          border-radius: 20px;
          white-space: nowrap;
          line-height: 1;
          box-shadow: 0 2px 10px rgba(0,0,0,0.30);
          animation: cat-badge-pop 3s ease-in-out infinite;
        }
        /* ── "Bientôt" state (activities not launched) ──────────────── */
        .cat-toggle__tab--soon {
          cursor: default;
          opacity: 0.55;
        }
        .cat-toggle__tab--soon .cat-toggle__balloon {
          animation: none;
          filter: grayscale(0.7) drop-shadow(0 3px 8px rgba(0,0,0,0.12));
        }
        .cat-toggle__tab--soon:hover .cat-toggle__balloon {
          filter: grayscale(0.7) drop-shadow(0 3px 8px rgba(0,0,0,0.12));
        }
        .cat-toggle__tab--soon:hover .cat-toggle__label { color: #717171; }
        .cat-toggle__new--soon {
          background: #9ca3af;
          animation: none;
          letter-spacing: 0.10em;
        }

        @keyframes cat-badge-pop {
          0%, 100% { transform: scale(1);    box-shadow: 0 2px 10px rgba(0,0,0,0.30); }
          45%      { transform: scale(1.08); box-shadow: 0 4px 16px rgba(0,0,0,0.40); }
        }

        /* ── Label ──────────────────────────────────────────────────── */
        .cat-toggle__label {
          font-size: 14px;
          font-weight: 600;
          color: #717171;
          white-space: nowrap;
          letter-spacing: -0.01em;
          transition: color 0.2s;
        }
        .cat-toggle__tab:hover .cat-toggle__label { color: #222; }
        .cat-toggle__tab--active .cat-toggle__label { color: #222; font-weight: 700; }

        /* ── Active underline ───────────────────────────────────────── */
        .cat-toggle__underline {
          height: 2px;
          width: 100%;
          background: #222;
          border-radius: 2px;
          transform: scaleX(0);
          transition: transform 0.25s ease;
        }
        .cat-toggle__tab--active .cat-toggle__underline { transform: scaleX(1); }

        /* ── Responsive: tablet ─────────────────────────────────────── */
        @media (max-width: 768px) {
          .cat-toggle { gap: 28px; }
          .cat-toggle__balloon { width: 40px; height: 40px; }
          .cat-car-svg { width: 44px; height: 33px; }
          .cat-toggle__label { font-size: 12.5px; }
        }

        /* ── Responsive: small phones ───────────────────────────────── */
        @media (max-width: 480px) {
          .cat-toggle { gap: 20px; }
          .cat-toggle__balloon { width: 34px; height: 34px; }
          .cat-car-svg { width: 36px; height: 27px; }
          .cat-toggle__label { font-size: 11.5px; }
          .cat-toggle__new { font-size: 7.5px; padding: 2px 6px; right: -10px; }
          .cat-toggle__row { gap: 7px; }
        }
      `}</style>

      <div className="cat-toggle" role="tablist" aria-label="Catégorie">

        {/* ── Véhicules tab ──────────────────────────────────────────── */}
        <Link
          to={all_routes.homeOne}
          role="tab"
          aria-selected={isVehicules}
          className={`cat-toggle__tab${isVehicules ? " cat-toggle__tab--active" : ""}`}
        >
          <div className="cat-toggle__row">
            {/* ── Animated Car SVG ──────────────────────────────────── */}
            <svg
              className="cat-car-svg"
              viewBox="0 0 72 46"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
            >
              <defs>
                {/* Body gradient — red metallic */}
                <linearGradient id={`${uid}-body`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%"   stopColor="#f87171" />
                  <stop offset="45%"  stopColor="#dc2626" />
                  <stop offset="100%" stopColor="#991b1b" />
                </linearGradient>
                {/* Cabin top (slightly darker) */}
                <linearGradient id={`${uid}-cabin`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%"   stopColor="#ef4444" />
                  <stop offset="100%" stopColor="#b91c1c" />
                </linearGradient>
                {/* Window tint */}
                <linearGradient id={`${uid}-win`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%"   stopColor="#bfdbfe" stopOpacity="0.9" />
                  <stop offset="100%" stopColor="#93c5fd" stopOpacity="0.6" />
                </linearGradient>
                {/* Headlight glow */}
                <radialGradient id={`${uid}-hl`} cx="50%" cy="50%" r="50%">
                  <stop offset="0%"   stopColor="#fef9c3" />
                  <stop offset="100%" stopColor="#fde047" stopOpacity="0.3" />
                </radialGradient>
                {/* Rim gradient */}
                <radialGradient id={`${uid}-rim`} cx="50%" cy="50%" r="50%">
                  <stop offset="0%"   stopColor="#e5e7eb" />
                  <stop offset="100%" stopColor="#9ca3af" />
                </radialGradient>
              </defs>

              {/* ── Ground shadow ──────────────────────────────── */}
              <ellipse cx="36" cy="46" rx="30" ry="3" fill="rgba(0,0,0,0.10)" />

              {/* ── Speed lines (appear on hover) ──────────────── */}
              <g className="cat-car-speed-lines">
                <line x1="0" y1="22" x2="8"  y2="22" stroke="#dc2626" strokeWidth="1.5" strokeLinecap="round" opacity="0.5" />
                <line x1="0" y1="27" x2="5"  y2="27" stroke="#dc2626" strokeWidth="1"   strokeLinecap="round" opacity="0.35" />
                <line x1="0" y1="17" x2="6"  y2="17" stroke="#dc2626" strokeWidth="1"   strokeLinecap="round" opacity="0.3" />
              </g>

              {/* ── Car body (sedan silhouette) ────────────────── */}
              {/* Underbody / main chassis */}
              <rect x="8" y="26" width="56" height="13" rx="4" fill={`url(#${uid}-body)`} />

              {/* Rear bumper */}
              <rect x="6"  y="28" width="5" height="9"  rx="2.5" fill="#b91c1c" />
              {/* Front bumper */}
              <rect x="61" y="28" width="5" height="9"  rx="2.5" fill="#b91c1c" />

              {/* Cabin roof shape (trapezoid) */}
              <path
                d="M22 26 L28 10 L48 10 L54 26 Z"
                fill={`url(#${uid}-cabin)`}
              />
              {/* Roof highlight strip */}
              <path
                d="M30 11 L28 10 L48 10 L46 11 Z"
                fill="rgba(255,255,255,0.20)"
              />

              {/* Rear window */}
              <path d="M23 25 L29 12 L35 12 L33 25 Z"
                fill={`url(#${uid}-win)`} />
              {/* Front window */}
              <path d="M39 25 L41 12 L47 12 L53 25 Z"
                fill={`url(#${uid}-win)`} />
              {/* Middle window */}
              <path d="M34 25 L36 12 L40 12 L42 25 Z"
                fill={`url(#${uid}-win)`} opacity="0.75" />

              {/* Window frames */}
              <path d="M23 25 L29 12 L35 12 L33 25 Z"
                fill="none" stroke="#991b1b" strokeWidth="0.6" />
              <path d="M39 25 L41 12 L47 12 L53 25 Z"
                fill="none" stroke="#991b1b" strokeWidth="0.6" />

              {/* Body shine */}
              <path d="M14 27 Q36 20 58 27" stroke="rgba(255,255,255,0.18)" strokeWidth="2" fill="none" strokeLinecap="round" />

              {/* Door line */}
              <line x1="38" y1="26" x2="38" y2="39" stroke="#b91c1c" strokeWidth="0.8" opacity="0.7" />

              {/* Door handle front */}
              <rect x="44" y="31" width="6" height="2" rx="1" fill="#b91c1c" />
              {/* Door handle rear */}
              <rect x="24" y="31" width="6" height="2" rx="1" fill="#b91c1c" />

              {/* Taillight */}
              <rect x="8" y="28" width="3" height="7" rx="1.5" fill="#fca5a5" opacity="0.9" />

              {/* Headlight */}
              <g className="cat-car-headlight">
                <ellipse cx="63" cy="31" rx="4" ry="3" fill={`url(#${uid}-hl)`} />
                <ellipse cx="63" cy="31" rx="2" ry="1.5" fill="rgba(255,255,255,0.9)" />
              </g>

              {/* ── Rear wheel (centered at 18,37) ──────────────── */}
              <g transform="translate(18,37)">
                {/* Outer tire */}
                <circle cx="0" cy="0" r="9"   fill="#1f2937" />
                <circle cx="0" cy="0" r="8.2" fill="none" stroke="#111827" strokeWidth="1.5" />
                {/* Spinning rim group */}
                <g className="cat-car-wheel-spin">
                  <circle cx="0" cy="0" r="6.5" fill={`url(#${uid}-rim)`} />
                  {/* 5 spokes */}
                  <line x1="0" y1="-6.5" x2="0" y2="6.5"   stroke="#6b7280" strokeWidth="1.3" />
                  <line x1="-6.5" y1="0" x2="6.5" y2="0"   stroke="#6b7280" strokeWidth="1.3" />
                  <line x1="-4.6" y1="-4.6" x2="4.6" y2="4.6" stroke="#6b7280" strokeWidth="1.0" />
                  <line x1="4.6" y1="-4.6" x2="-4.6" y2="4.6" stroke="#6b7280" strokeWidth="1.0" />
                  {/* Hub cap */}
                  <circle cx="0" cy="0" r="2.2" fill="#e5e7eb" />
                  <circle cx="0" cy="0" r="1"   fill="#9ca3af" />
                </g>
              </g>

              {/* ── Front wheel (centered at 54,37) ─────────────── */}
              <g transform="translate(54,37)">
                <circle cx="0" cy="0" r="9"   fill="#1f2937" />
                <circle cx="0" cy="0" r="8.2" fill="none" stroke="#111827" strokeWidth="1.5" />
                <g className="cat-car-wheel-spin">
                  <circle cx="0" cy="0" r="6.5" fill={`url(#${uid}-rim)`} />
                  <line x1="0" y1="-6.5" x2="0" y2="6.5"   stroke="#6b7280" strokeWidth="1.3" />
                  <line x1="-6.5" y1="0" x2="6.5" y2="0"   stroke="#6b7280" strokeWidth="1.3" />
                  <line x1="-4.6" y1="-4.6" x2="4.6" y2="4.6" stroke="#6b7280" strokeWidth="1.0" />
                  <line x1="4.6" y1="-4.6" x2="-4.6" y2="4.6" stroke="#6b7280" strokeWidth="1.0" />
                  <circle cx="0" cy="0" r="2.2" fill="#e5e7eb" />
                  <circle cx="0" cy="0" r="1"   fill="#9ca3af" />
                </g>
              </g>
            </svg>

            <span className="cat-toggle__label">
              {translations?.nav?.vehicules ?? "Véhicules"}
            </span>
          </div>
          <div className="cat-toggle__underline" aria-hidden="true" />
        </Link>

        {/* ── Expériences tab ────────────────────────────────────────── */}
        <ExperiencesTab {...experiencesTabProps}>
          <div className="cat-toggle__row">
            <div className="cat-toggle__balloon-wrap">
              <svg
                className="cat-toggle__balloon"
                viewBox="0 0 56 66"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                aria-hidden="true"
              >
                <defs>
                  <radialGradient id={`${uid}-env`} cx="36%" cy="22%" r="74%">
                    <stop offset="0%"   stopColor="#fde68a" />
                    <stop offset="30%"  stopColor="#fb923c" />
                    <stop offset="70%"  stopColor="#ef4444" />
                    <stop offset="100%" stopColor="#b91c1c" />
                  </radialGradient>
                  <radialGradient id={`${uid}-strL`} cx="50%" cy="30%" r="80%">
                    <stop offset="0%"   stopColor="#fef3c7" stopOpacity="0.5" />
                    <stop offset="100%" stopColor="#fbbf24" stopOpacity="0.2" />
                  </radialGradient>
                  <radialGradient id={`${uid}-strR`} cx="50%" cy="30%" r="80%">
                    <stop offset="0%"   stopColor="#7f1d1d" stopOpacity="0.35" />
                    <stop offset="100%" stopColor="#7f1d1d" stopOpacity="0.10" />
                  </radialGradient>
                  <radialGradient id={`${uid}-glow`} cx="42%" cy="28%" r="60%">
                    <stop offset="0%"   stopColor="rgba(255,255,255,0.22)" />
                    <stop offset="100%" stopColor="rgba(255,255,255,0)"    />
                  </radialGradient>
                  <clipPath id={`${uid}-bclip`}>
                    <ellipse cx="28" cy="25" rx="21" ry="24" />
                  </clipPath>
                </defs>
                <ellipse cx="28" cy="25" rx="21" ry="24" fill={`url(#${uid}-env)`} />
                <g clipPath={`url(#${uid}-bclip)`}>
                  <path d="M 7 1 Q 21 1 21 49 Q 14 49 7 49 Z"  fill={`url(#${uid}-strL)`} />
                  <path d="M 35 1 Q 49 1 49 49 Q 42 49 35 49 Z" fill={`url(#${uid}-strR)`} />
                  <line x1="21" y1="1" x2="21" y2="49" stroke="rgba(0,0,0,0.12)" strokeWidth="0.8" />
                  <line x1="35" y1="1" x2="35" y2="49" stroke="rgba(0,0,0,0.12)" strokeWidth="0.8" />
                </g>
                <ellipse cx="28" cy="25" rx="21" ry="24" fill={`url(#${uid}-glow)`} />
                <ellipse cx="19" cy="13" rx="7.5" ry="5"
                  fill="rgba(255,255,255,0.32)" transform="rotate(-25 19 13)" />
                <ellipse cx="28" cy="2"  rx="5"   ry="2.2" fill="#7f1d1d" opacity="0.6" />
                <ellipse cx="28" cy="1"  rx="3.5" ry="1.4" fill="#fde68a" opacity="0.5" />
                <ellipse cx="28" cy="49" rx="5" ry="2" fill="rgba(0,0,0,0.15)" />
                <line x1="17" y1="49" x2="15" y2="58" stroke="#92400e" strokeWidth="1.1" />
                <line x1="39" y1="49" x2="41" y2="58" stroke="#92400e" strokeWidth="1.1" />
                <line x1="23" y1="49" x2="21" y2="58" stroke="#92400e" strokeWidth="0.8" opacity="0.7" />
                <line x1="33" y1="49" x2="35" y2="58" stroke="#92400e" strokeWidth="0.8" opacity="0.7" />
                <rect x="13" y="57" width="30" height="12" rx="3" fill="#a16207" />
                <line x1="28" y1="57" x2="28" y2="69" stroke="#854d0e" strokeWidth="1"   opacity="0.8" />
                <line x1="13" y1="63" x2="43" y2="63" stroke="#854d0e" strokeWidth="0.8" opacity="0.6" />
                <rect x="11" y="55" width="34" height="4" rx="2" fill="#ca8a04" />
                <rect x="13" y="57" width="30" height="12" rx="3"
                  fill="none" stroke="#78350f" strokeWidth="0.9" />
              </svg>
              <span className={`cat-toggle__new${ACTIVITIES_ENABLED ? "" : " cat-toggle__new--soon"}`}>
                {ACTIVITIES_ENABLED ? "NEW" : comingSoonLabel}
              </span>
            </div>

            <span className="cat-toggle__label">
              {translations?.nav?.experiences ?? "Expériences"}
            </span>
          </div>
          <div className="cat-toggle__underline" aria-hidden="true" />
        </ExperiencesTab>
      </div>
    </>
  );
};

export default CategoryToggle;
