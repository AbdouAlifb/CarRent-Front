import React, { useId } from "react";
import { Link, useLocation } from "react-router-dom";
import { useLanguage } from "../../core/context/LanguageContext";
import { all_routes } from "../router/all_routes";

const ActivitiesTeaser: React.FC = () => {
  const { translations } = useLanguage();
  const uid = useId().replace(/:/g, "");
  const location = useLocation();
  const isActive = location.pathname.startsWith("/activities");

  return (
    <>
      <style>{`
        /* ── Wrapper ────────────────────────────────────────────────── */
        .act-teaser {
          display: inline-flex;
          flex-direction: column;
          align-items: center;
          gap: 5px;
          cursor: pointer;
          user-select: none;
          text-decoration: none !important;
          padding-bottom: 2px;
        }

        /* ── Icon container (positions the NEW badge) ────────────────── */
        .act-teaser__icon-wrap {
          position: relative;
          width: 58px;
          height: 58px;
          display: flex;
          align-items: center;
          justify-content: center;
        }

        /* ── Balloon SVG ────────────────────────────────────────────── */
        .act-teaser__balloon {
          width: 54px;
          height: 54px;
          filter: drop-shadow(0 4px 10px rgba(0,0,0,0.18));
          animation: act-float 4s cubic-bezier(0.45,0.05,0.55,0.95) infinite;
          transform-origin: center bottom;
        }
        .act-teaser:hover .act-teaser__balloon {
          filter: drop-shadow(0 8px 18px rgba(0,0,0,0.28));
        }

        @keyframes act-float {
          0%   { transform: translateY(0px)  rotate(0deg);   }
          25%  { transform: translateY(-7px) rotate(2deg);   }
          50%  { transform: translateY(-5px) rotate(-1.5deg);}
          75%  { transform: translateY(-8px) rotate(1deg);   }
          100% { transform: translateY(0px)  rotate(0deg);   }
        }

        /* ── NEW badge ──────────────────────────────────────────────── */
        .act-teaser__new {
          position: absolute;
          top: -4px;
          right: -8px;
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
          animation: act-badge-pop 3s ease-in-out infinite;
        }

        @keyframes act-badge-pop {
          0%, 100% { transform: scale(1);    box-shadow: 0 2px 10px rgba(0,0,0,0.30); }
          45%      { transform: scale(1.08); box-shadow: 0 4px 16px rgba(0,0,0,0.40); }
        }

        /* ── Label ──────────────────────────────────────────────────── */
        .act-teaser__label {
          font-size: 12.5px;
          font-weight: 600;
          color: #1e293b;
          letter-spacing: -0.01em;
          white-space: nowrap;
          transition: color 0.2s ease;
        }
        .act-teaser:hover .act-teaser__label {
          color: #0f766e;
        }
        .act-teaser--active .act-teaser__label {
          color: #0f766e;
          font-weight: 700;
        }

        /* ── Active underline (Airbnb tab style) ────────────────────── */
        .act-teaser__underline {
          height: 2.5px;
          width: 100%;
          border-radius: 2px;
          background: #0f766e;
          transform: scaleX(0);
          transition: transform 0.25s ease;
        }
        .act-teaser--active .act-teaser__underline {
          transform: scaleX(1);
        }

        /* ── Responsive ─────────────────────────────────────────────── */
        @media (max-width: 480px) {
          .act-teaser__balloon    { width: 46px; height: 46px; }
          .act-teaser__icon-wrap  { width: 50px; height: 50px; }
          .act-teaser__label      { font-size: 11.5px; }
          .act-teaser__new        { font-size: 7.5px; padding: 2px 6px; }
        }
      `}</style>

      <Link
        to={all_routes.activities}
        className={`act-teaser${isActive ? " act-teaser--active" : ""}`}
        aria-label={translations?.nav?.activities || "Expériences"}
      >
        <div className="act-teaser__icon-wrap">

          {/* ── Hot-air balloon SVG ─────────────────────────────────── */}
          <svg
            className="act-teaser__balloon"
            viewBox="0 0 56 66"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
          >
            <defs>
              {/* Main envelope gradient — warm amber → orange → red */}
              <radialGradient id={`${uid}-env`} cx="36%" cy="22%" r="74%">
                <stop offset="0%"   stopColor="#fde68a" />
                <stop offset="30%"  stopColor="#fb923c" />
                <stop offset="70%"  stopColor="#ef4444" />
                <stop offset="100%" stopColor="#b91c1c" />
              </radialGradient>

              {/* Left-panel stripe (lighter) */}
              <radialGradient id={`${uid}-strL`} cx="50%" cy="30%" r="80%">
                <stop offset="0%"   stopColor="#fef3c7" stopOpacity="0.5" />
                <stop offset="100%" stopColor="#fbbf24" stopOpacity="0.2" />
              </radialGradient>

              {/* Right-panel stripe (darker) */}
              <radialGradient id={`${uid}-strR`} cx="50%" cy="30%" r="80%">
                <stop offset="0%"   stopColor="#7f1d1d" stopOpacity="0.35" />
                <stop offset="100%" stopColor="#7f1d1d" stopOpacity="0.10" />
              </radialGradient>

              {/* Inner glow overlay */}
              <radialGradient id={`${uid}-glow`} cx="42%" cy="28%" r="60%">
                <stop offset="0%"   stopColor="rgba(255,255,255,0.22)" />
                <stop offset="100%" stopColor="rgba(255,255,255,0)"    />
              </radialGradient>

              {/* Clip balloon panels to envelope shape */}
              <clipPath id={`${uid}-bclip`}>
                <ellipse cx="28" cy="25" rx="21" ry="24" />
              </clipPath>
            </defs>

            {/* ── Envelope ── */}
            <ellipse cx="28" cy="25" rx="21" ry="24" fill={`url(#${uid}-env)`} />

            {/* Panel dividers (4 vertical panels) */}
            <g clipPath={`url(#${uid}-bclip)`}>
              {/* Left bright panel */}
              <path d="M 7 1 Q 21 1 21 49 Q 14 49 7 49 Z"
                fill={`url(#${uid}-strL)`} />
              {/* Right dark panel */}
              <path d="M 35 1 Q 49 1 49 49 Q 42 49 35 49 Z"
                fill={`url(#${uid}-strR)`} />
              {/* Thin divider lines */}
              <line x1="21" y1="1" x2="21" y2="49" stroke="rgba(0,0,0,0.12)" strokeWidth="0.8" />
              <line x1="35" y1="1" x2="35" y2="49" stroke="rgba(0,0,0,0.12)" strokeWidth="0.8" />
            </g>

            {/* Glow overlay */}
            <ellipse cx="28" cy="25" rx="21" ry="24" fill={`url(#${uid}-glow)`} />

            {/* Shine highlight */}
            <ellipse cx="19" cy="13" rx="7.5" ry="5"
              fill="rgba(255,255,255,0.32)" transform="rotate(-25 19 13)" />

            {/* Crown cap */}
            <ellipse cx="28" cy="2"  rx="5"   ry="2.2" fill="#7f1d1d" opacity="0.6" />
            <ellipse cx="28" cy="1"  rx="3.5" ry="1.4" fill="#fde68a" opacity="0.5" />

            {/* Bottom tie / aperture */}
            <ellipse cx="28" cy="49" rx="5" ry="2" fill="rgba(0,0,0,0.15)" />

            {/* Ropes — four lines converging from balloon to basket corners */}
            <line x1="17" y1="49" x2="15" y2="58" stroke="#92400e" strokeWidth="1.1" />
            <line x1="39" y1="49" x2="41" y2="58" stroke="#92400e" strokeWidth="1.1" />
            <line x1="23" y1="49" x2="21" y2="58" stroke="#92400e" strokeWidth="0.8" opacity="0.7" />
            <line x1="33" y1="49" x2="35" y2="58" stroke="#92400e" strokeWidth="0.8" opacity="0.7" />

            {/* Basket body */}
            <rect x="13" y="57" width="30" height="12" rx="3" fill="#a16207" />
            {/* Basket weave lines */}
            <line x1="28" y1="57" x2="28" y2="69" stroke="#854d0e" strokeWidth="1"   opacity="0.8" />
            <line x1="13" y1="63" x2="43" y2="63" stroke="#854d0e" strokeWidth="0.8" opacity="0.6" />
            {/* Top rim */}
            <rect x="11" y="55" width="34" height="4" rx="2" fill="#ca8a04" />
            {/* Basket outline */}
            <rect x="13" y="57" width="30" height="12" rx="3"
              fill="none" stroke="#78350f" strokeWidth="0.9" />
          </svg>

          {/* ── NEW badge ─────────────────────────────────────────────── */}
          <span className="act-teaser__new">NEW</span>
        </div>

        {/* ── Label ───────────────────────────────────────────────────── */}
        <span className="act-teaser__label">
          {translations?.nav?.activities || "Expériences"}
        </span>

        {/* ── Active underline ─────────────────────────────────────────── */}
        <div className="act-teaser__underline" />
      </Link>
    </>
  );
};

export default ActivitiesTeaser;
