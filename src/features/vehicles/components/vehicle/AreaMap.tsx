/** Illustrated, non-interactive map of the pickup zone (the exact address is shared after booking). */
export function AreaMap({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      width="100%"
      height="100%"
      viewBox="0 0 400 260"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      <rect width="400" height="260" fill="#E9EFE6" />
      <path d="M-10 190 C 80 150, 140 210, 230 160 S 360 120, 420 150" stroke="#FFFFFF" strokeWidth="14" fill="none" />
      <path d="M60 -10 C 90 80, 70 160, 120 270" stroke="#FFFFFF" strokeWidth="10" fill="none" />
      <path d="M250 -10 L 300 270" stroke="#FFFFFF" strokeWidth="8" fill="none" />
      <path d="M-10 70 L 410 100" stroke="#FFFFFF" strokeWidth="6" fill="none" />
      <rect x="150" y="20" width="70" height="44" rx="8" fill="#DCE7D8" />
      <rect x="300" y="170" width="80" height="60" rx="10" fill="#D3E3CF" />
      <circle
        cx="200"
        cy="130"
        r="64"
        fill="rgba(15,77,50,0.12)"
        stroke="#0F4D32"
        strokeWidth="2"
        strokeDasharray="5 6"
      />
      <circle cx="200" cy="130" r="9" fill="#0F4D32" />
    </svg>
  );
}
