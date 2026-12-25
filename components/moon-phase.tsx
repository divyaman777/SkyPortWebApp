/** The Moon's disc as seen from the northern hemisphere, lit for its phase. */

const RADIUS = 48;

/** Outline of the lit part: half the limb, closed by the terminator ellipse. */
function litPath(phaseAngle: number): string {
  const isWaxing = phaseAngle <= 180;
  const terminator = RADIUS * Math.cos((phaseAngle * Math.PI) / 180);
  const limbSweep = isWaxing ? 1 : 0;
  const isCrescent = terminator > 0;
  const terminatorSweep = isCrescent === isWaxing ? 0 : 1;
  return `M0,${-RADIUS} A${RADIUS},${RADIUS} 0 0,${limbSweep} 0,${RADIUS} ` +
    `A${Math.abs(terminator).toFixed(2)},${RADIUS} 0 0,${terminatorSweep} 0,${-RADIUS} Z`;
}

// Dark maria, roughly where they are on the near side
const MARIA = [
  { cx: -20, cy: -14, rx: 14, ry: 15 }, // Imbrium
  { cx: -30, cy: 8, rx: 13, ry: 20 }, // Procellarum
  { cx: 9, cy: -15, rx: 9, ry: 8 }, // Serenitatis
  { cx: 17, cy: -3, rx: 11, ry: 9 }, // Tranquillitatis
  { cx: 33, cy: -11, rx: 6, ry: 5 }, // Crisium
  { cx: 27, cy: 9, rx: 7, ry: 8 }, // Fecunditatis
  { cx: -10, cy: 21, rx: 9, ry: 7 }, // Nubium
];

export function MoonPhase({ phaseAngle, label }: { phaseAngle: number; label: string }) {
  return (
    <svg viewBox="-50 -50 100 100" className="w-24 h-24" role="img" aria-label={label}>
      <defs>
        <clipPath id="moon-lit"><path d={litPath(phaseAngle)} /></clipPath>
      </defs>
      <circle r={RADIUS} fill="#16171b" />
      <g clipPath="url(#moon-lit)">
        <circle r={RADIUS} fill="#d9d6cc" />
        {MARIA.map((mare, i) => <ellipse key={i} {...mare} fill="#8f8d88" opacity="0.65" />)}
      </g>
    </svg>
  );
}
