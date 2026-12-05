export function BrandLogo({ size = 34 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="shrink-0"
    >
      <circle
        cx="24"
        cy="24"
        r="21"
        stroke="#D4AF37"
        strokeWidth="1.5"
        strokeOpacity="0.9"
      />
      <ellipse
        cx="24"
        cy="24"
        rx="10"
        ry="21"
        stroke="#087BFF"
        strokeWidth="1.25"
        strokeOpacity="0.85"
      />
      <path
        d="M4.5 18H43.5M4.5 30H43.5"
        stroke="#087BFF"
        strokeWidth="1.15"
        strokeOpacity="0.55"
      />
      <circle cx="14.5" cy="18" r="2" fill="#D4AF37" />
      <circle cx="33.5" cy="30" r="2" fill="#087BFF" />
      <circle cx="24" cy="3" r="1.8" fill="#D4AF37" />
      <rect
        x="11.5"
        y="16.5"
        width="25"
        height="15"
        rx="3"
        className="fill-white/95 dark:fill-[#05070D]/95"
        stroke="#D4AF37"
        strokeWidth="1.2"
      />
      <text
        x="24"
        y="27.2"
        textAnchor="middle"
        fontFamily="Outfit, sans-serif"
        fontWeight="700"
        fontSize="11"
        letterSpacing="0.06em"
        className="fill-slate-900 dark:fill-white"
      >
        KB
      </text>
    </svg>
  );
}
