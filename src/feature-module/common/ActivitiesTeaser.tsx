import React, { useId } from "react";
import { useLanguage } from "../../core/context/LanguageContext";

const ActivitiesTeaser: React.FC = () => {
  const { translations } = useLanguage();
  // Unique prefix per instance — fixes clipPath/gradient ID collisions
  // when the component is rendered twice (desktop + mobile) in the same DOM.
  const uid = useId().replace(/:/g, "");

  return (
    <>
      <style>{`
        .act-wrap {
          display: inline-flex;
          flex-direction: column;
          align-items: center;
          gap: 4px;
          cursor: default;
          user-select: none;
          position: relative;
        }

        .act-icon {
          width: 68px;
          height: 50px;
          filter: drop-shadow(0 4px 10px rgba(0,0,0,0.18));
        }

        /* Only the balloon floats */
        .act-balloon-g {
          animation: act-float 3.8s ease-in-out infinite;
        }
        @keyframes act-float {
          0%, 100% { transform: translateY(0px);  }
          50%       { transform: translateY(-5px); }
        }

        .act-badge {
          font-size: 9px;
          font-weight: 800;
          letter-spacing: 0.18em;
          text-transform: uppercase;
          color: #c0392b;
          background: none;
          padding: 0;
          white-space: nowrap;
          transform: rotate(-4deg);
          display: inline-block;
        }

        @media (max-width: 480px) {
          .act-icon  { width: 56px; height: 42px; }
          .act-badge { font-size: 8px; }
        }
      `}</style>

      <div className="act-wrap">
        {/* ── Scene: hot-air balloon (left/sky) + dune buggy (right/ground) ── */}
        <svg
          className="act-icon"
          viewBox="0 0 80 60"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          <defs>
            {/* Balloon envelope base — warm cream */}
            <radialGradient id={`${uid}-envG`} cx="38%" cy="28%" r="68%">
              <stop offset="0%"   stopColor="#fffbf0" />
              <stop offset="100%" stopColor="#fde68a" />
            </radialGradient>

            {/* Wheel — dark rubber */}
            <radialGradient id={`${uid}-wG`} cx="32%" cy="28%" r="68%">
              <stop offset="0%"   stopColor="#4b5563" />
              <stop offset="100%" stopColor="#111827" />
            </radialGradient>

            {/* Clip the stripes to the balloon shape */}
            <clipPath id={`${uid}-bClip`}>
              <ellipse cx="21" cy="22" rx="17" ry="19" />
            </clipPath>
          </defs>

          {/* ── Sand dune (static) ── */}
          <path d="M 38 60 Q 56 45 80 50 L 80 60 Z"
            fill="#d4a35a" opacity="0.55" />
          <path d="M 38 60 Q 54 51 80 55 L 80 60 Z"
            fill="#c49040" opacity="0.30" />

          {/* ════════════ HOT AIR BALLOON ════════════ */}
          <g className="act-balloon-g">

            {/* Envelope base */}
            <ellipse cx="21" cy="22" rx="17" ry="19" fill={`url(#${uid}-envG)`} />

            {/* Moroccan-style vertical stripes (red · cream · green · red) */}
            <g clipPath={`url(#${uid}-bClip)`}>
              <rect x="4"    y="0" width="8.5" height="60" fill="#c0392b" opacity="0.86" />
              <rect x="12.5" y="0" width="8.5" height="60" fill="#fefce8" opacity="0.70" />
              <rect x="21"   y="0" width="8.5" height="60" fill="#16a34a" opacity="0.82" />
              <rect x="29.5" y="0" width="8.5" height="60" fill="#c0392b" opacity="0.86" />
            </g>

            {/* Envelope outline */}
            <ellipse cx="21" cy="22" rx="17" ry="19"
              fill="none" stroke="rgba(0,0,0,0.10)" strokeWidth="0.7" />

            {/* Shine highlight */}
            <ellipse cx="13" cy="13" rx="6" ry="5"
              fill="rgba(255,255,255,0.28)" transform="rotate(-22 13 13)" />

            {/* Crown cap at top */}
            <ellipse cx="21" cy="4" rx="4" ry="2" fill="#7f1d1d" opacity="0.65" />

            {/* Ropes */}
            <line x1="13" y1="40" x2="14" y2="47"
              stroke="#92400e" strokeWidth="1.0" />
            <line x1="29" y1="40" x2="28" y2="47"
              stroke="#92400e" strokeWidth="1.0" />

            {/* Basket */}
            <rect x="12" y="47" width="18" height="8" rx="2" fill="#92400e" />
            {/* Basket weave line */}
            <line x1="21" y1="47" x2="21" y2="55"
              stroke="#78350f" strokeWidth="0.8" />
            <rect x="12" y="47" width="18" height="8" rx="2"
              fill="none" stroke="#7c2d12" strokeWidth="0.7" />
          </g>

          {/* ════════════ DUNE BUGGY ════════════ */}

          {/* Chassis bar */}
          <rect x="43" y="42" width="30" height="4.5" rx="2.2" fill="#374151" />

          {/* Roll cage arc */}
          <path d="M 48 42 Q 58.5 27 74 42"
            stroke="#374151" strokeWidth="2.4" fill="none" strokeLinecap="round" />

          {/* Roll cage crossbar */}
          <line x1="52" y1="34" x2="70" y2="35"
            stroke="#4b5563" strokeWidth="1.4" strokeLinecap="round" />

          {/* Driver helmet */}
          <circle cx="59" cy="32" r="4.2" fill="#1f2937" />
          {/* Visor glint */}
          <path d="M 56.5 31 Q 59 28.5 61.5 31"
            fill="none" stroke="#6b7280" strokeWidth="0.9" strokeLinecap="round" />

          {/* Suspension struts */}
          <line x1="50" y1="42" x2="50" y2="46" stroke="#374151" strokeWidth="1.4" />
          <line x1="68" y1="42" x2="68" y2="45" stroke="#374151" strokeWidth="1.4" />

          {/* Rear wheel */}
          <circle cx="50" cy="51" r="8"   fill={`url(#${uid}-wG)`} />
          <circle cx="50" cy="51" r="4.5" fill="#6b7280" />
          <circle cx="50" cy="51" r="1.6" fill="#9ca3af" />

          {/* Front wheel */}
          <circle cx="68" cy="50" r="8"   fill={`url(#${uid}-wG)`} />
          <circle cx="68" cy="50" r="4.5" fill="#6b7280" />
          <circle cx="68" cy="50" r="1.6" fill="#9ca3af" />

          {/* Small flag on roll cage */}
          <line x1="74" y1="42" x2="74" y2="33"
            stroke="#374151" strokeWidth="1.1" />
          <polygon points="74,33 79,35.5 74,38" fill="#c0392b" />
        </svg>

        {/* Badge */}
        <span className="act-badge">
          {translations?.nav?.comingSoon || 'Bientôt'}
        </span>

      </div>
    </>
  );
};

export default ActivitiesTeaser;
