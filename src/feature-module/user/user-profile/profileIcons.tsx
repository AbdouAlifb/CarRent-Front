import React from "react";

/**
 * Icônes de la page profil.
 *
 * Elles vivent ici plutôt qu'en ligne dans `profile.tsx` : la maquette en compte une
 * quinzaine et les garder dans la page noierait le balisage. Toutes héritent de la
 * couleur du texte (`currentColor`), donc la couleur se pilote en CSS.
 */

type IconProps = { size?: number; className?: string };

const base = (size: number) => ({
  width: size,
  height: size,
  viewBox: "0 0 24 24",
  fill: "none" as const,
  stroke: "currentColor",
  strokeWidth: 1.6,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
  focusable: false,
});

export const IconPin = ({ size = 15 }: IconProps) => (
  <svg {...base(size)}>
    <path d="M12 21s-6-5.3-6-10a6 6 0 0 1 12 0c0 4.7-6 10-6 10z" />
    <circle cx="12" cy="11" r="2.3" />
  </svg>
);

export const IconStar = ({ size = 15 }: IconProps) => (
  <svg {...base(size)} fill="#f0b429" stroke="#f0b429">
    <path d="M12 3l2.6 5.6 6 .8-4.4 4.2 1.1 6-5.3-3-5.3 3 1.1-6L3.4 9.4l6-.8z" />
  </svg>
);

export const IconStarOutline = ({ size = 24 }: IconProps) => (
  <svg {...base(size)}>
    <path d="M12 3l2.6 5.6 6 .8-4.4 4.2 1.1 6-5.3-3-5.3 3 1.1-6L3.4 9.4l6-.8z" />
  </svg>
);

export const IconPencil = ({ size = 16 }: IconProps) => (
  <svg {...base(size)}>
    <path d="M12 20h9" />
    <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" />
  </svg>
);

export const IconGrid = ({ size = 16 }: IconProps) => (
  <svg {...base(size)}>
    <rect x="3" y="3" width="7" height="9" rx="1" />
    <rect x="14" y="3" width="7" height="5" rx="1" />
    <rect x="14" y="12" width="7" height="9" rx="1" />
    <rect x="3" y="16" width="7" height="5" rx="1" />
  </svg>
);

export const IconCar = ({ size = 24 }: IconProps) => (
  <svg {...base(size)}>
    <path d="M19 17h2v-4l-2-5H5L3 13v4h2" />
    <path d="M5 17h14" />
    <circle cx="7.5" cy="17" r="1.6" />
    <circle cx="16.5" cy="17" r="1.6" />
  </svg>
);

export const IconHistory = ({ size = 24 }: IconProps) => (
  <svg {...base(size)}>
    <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
    <path d="M3 4v4h4" />
    <path d="M12 8v4l3 2" />
  </svg>
);

export const IconHeart = ({ size = 24 }: IconProps) => (
  <svg {...base(size)}>
    <path d="M20.8 5.6a5 5 0 0 0-7.1 0L12 7.3l-1.7-1.7a5 5 0 1 0-7.1 7.1L12 21.5l8.8-8.8a5 5 0 0 0 0-7.1z" />
  </svg>
);

export const IconHeartFilled = ({ size = 16 }: IconProps) => (
  <svg {...base(size)} fill="currentColor">
    <path d="M20.8 5.6a5 5 0 0 0-7.1 0L12 7.3l-1.7-1.7a5 5 0 1 0-7.1 7.1L12 21.5l8.8-8.8a5 5 0 0 0 0-7.1z" />
  </svg>
);

export const IconKey = ({ size = 24 }: IconProps) => (
  <svg {...base(size)}>
    <path d="M15.5 8.5 9 15l-3.5 1 1-3.5 6.5-6.5" />
    <path d="M15.5 8.5 18 6a2.1 2.1 0 0 0-3-3l-2.5 2.5" />
    <circle cx="12" cy="12" r="9" opacity=".4" />
  </svg>
);

export const IconShield = ({ size = 20 }: IconProps) => (
  <svg {...base(size)}>
    <path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6z" />
    <path d="m9 12 2 2 4-4" />
  </svg>
);

export const IconCheck = ({ size = 14 }: IconProps) => (
  <svg {...base(size)} strokeWidth={2.2}>
    <path d="M20 6 9 17l-5-5" />
  </svg>
);

export const IconPlus = ({ size = 15 }: IconProps) => (
  <svg {...base(size)} strokeWidth={1.9}>
    <path d="M12 5v14M5 12h14" />
  </svg>
);

export const IconClose = ({ size = 15 }: IconProps) => (
  <svg {...base(size)}>
    <path d="M18 6 6 18M6 6l12 12" />
  </svg>
);

export const IconLanguages = ({ size = 19 }: IconProps) => (
  <svg {...base(size)}>
    <path d="M2 5h9" />
    <path d="M6.5 3v2c0 4-2 6-4.5 7" />
    <path d="M4 8c0 2.5 2.5 4.5 5.5 5.5" />
    <path d="M12 20l4.5-10 4.5 10" />
    <path d="M13.5 16h6" />
  </svg>
);

export const IconBell = ({ size = 19 }: IconProps) => (
  <svg {...base(size)}>
    <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
    <path d="M13.7 21a2 2 0 0 1-3.4 0" />
  </svg>
);

export const IconPhone = ({ size = 15 }: IconProps) => (
  <svg {...base(size)}>
    <path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3 19.5 19.5 0 0 1-6-6 19.8 19.8 0 0 1-3-8.6A2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z" />
  </svg>
);

export const IconChat = ({ size = 15 }: IconProps) => (
  <svg {...base(size)}>
    <path d="M3 21l1.7-4A8.5 8.5 0 1 1 12 20a8.5 8.5 0 0 1-4.3-1.2z" />
  </svg>
);
