'use client';

/** The ISS Cupola's window frames: one round window ringed by six trapezoids. */

const CENTER_RADIUS = 31;
const INNER = 37; // where the side windows start
const OUTER = 86;
const HALF_GAP_DEG = 4.2; // width of the struts between side windows

const at = (radius: number, degrees: number): string => {
  const angle = (degrees * Math.PI) / 180;
  return `${(radius * Math.cos(angle)).toFixed(2)},${(radius * Math.sin(angle)).toFixed(2)}`;
};

const SIDE_WINDOWS = Array.from({ length: 6 }, (_, i) => {
  const from = i * 60 + HALF_GAP_DEG;
  const to = (i + 1) * 60 - HALF_GAP_DEG;
  return `M${at(INNER, from)} L${at(OUTER, from - 1.5)} L${at(OUTER, to + 1.5)} L${at(INNER, to)} Z`;
});

const CENTER_WINDOW =
  `M${CENTER_RADIUS},0 A${CENTER_RADIUS},${CENTER_RADIUS} 0 1,0 ${-CENTER_RADIUS},0 A${CENTER_RADIUS},${CENTER_RADIUS} 0 1,0 ${CENTER_RADIUS},0 Z`;

export function CupolaFrame() {
  return (
    <svg
      aria-hidden="true"
      className="absolute inset-0 w-full h-full pointer-events-none z-10"
      viewBox="-80 -52 160 104"
      preserveAspectRatio="xMidYMid slice"
    >
      <defs>
        <radialGradient id="cupola-metal" cx="0" cy="0" r="120" gradientUnits="userSpaceOnUse">
          <stop offset="0.24" stopColor="#3b3f45" />
          <stop offset="0.32" stopColor="#1d2024" />
          <stop offset="0.75" stopColor="#101215" />
          <stop offset="1" stopColor="#050607" />
        </radialGradient>
        <filter id="cupola-glow" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="0.7" />
        </filter>
      </defs>
      <path
        d={`M-200,-200 H200 V200 H-200 Z ${CENTER_WINDOW} ${SIDE_WINDOWS.join(' ')}`}
        fill="url(#cupola-metal)"
        fillRule="evenodd"
      />
      {/* Earthlight catching the inner rims */}
      {[CENTER_WINDOW, ...SIDE_WINDOWS].map((window, i) => (
        <g key={i} fill="none" strokeLinejoin="round">
          <path d={window} stroke="#7fb2e6" strokeOpacity="0.35" strokeWidth="1.1" filter="url(#cupola-glow)" />
          <path d={window} stroke="#0a0b0d" strokeWidth="0.7" />
        </g>
      ))}
      {/* Bolts around the round window */}
      {Array.from({ length: 24 }, (_, i) => {
        const [x, y] = at(CENTER_RADIUS + 2.6, i * 15).split(',');
        return <circle key={i} cx={x} cy={y} r="0.42" fill="#6b7078" />;
      })}
    </svg>
  );
}
