/** The path of a pass across the whole sky, among the Moon, planets and stars that are up at that time. */

import { directionWords } from '@/lib/sky-words';
import { DOME_RADIUS, lineOf, onDome, placeLabels } from '@/lib/city-sky/dome';
import type { CityPass, Landmark } from '@/lib/city-sky/shapes';
import { timeWords, type CityClock } from '@/lib/city-sky/words';

const SIZE = 420;
const COLOURS: Record<Landmark['kind'], string> = { moon: '#f4f1e6', planet: '#ffd9a0', star: '#dfe7ff' };
/** Bright ones are large. */
const dotSize = ({ kind, magnitude }: Landmark): number => (kind === 'moon' ? 7 : Math.max(1.2, 3 - magnitude * 0.75));

const COMPASS: [letter: string, x: number, y: number][] = [['N', 0, -DOME_RADIUS - 12], ['E', -DOME_RADIUS - 18, 5], ['S', 0, DOME_RADIUS + 24], ['W', DOME_RADIUS + 18, 5]];

export function SkyDome({ pass, landmarks, clock }: { pass: CityPass; landmarks: Landmark[]; clock: CityClock }) {
  const path = pass.path.map(spot => onDome(spot));
  const [first, highest, last] = [pass.first, pass.highest, pass.last].map(spot => onDome(spot));
  const isTopApart = [first, last].every(([x, y]) => Math.hypot(x - highest[0], y - highest[1]) > 40);
  const { times, names } = placeLabels([
    [timeWords(pass.first.at, clock), first],
    [timeWords(pass.last.at, clock), last],
    ...(isTopApart ? [[`${Math.round(pass.highest.elevation)}° high`, highest] as [string, [number, number]]] : []),
  ], landmarks, path);

  return (
    <svg
      viewBox={`${-SIZE / 2} ${-SIZE / 2} ${SIZE} ${SIZE}`} className="city-dome" role="img"
      aria-label={`Chart of the sky: from the ${directionWords(pass.first.azimuth)} to the ${directionWords(pass.last.azimuth)}, up to ${Math.round(pass.highest.elevation)} degrees high`}
    >
      <defs>
        <radialGradient id="dome-sky"><stop offset="0" stopColor="#060b1a" /><stop offset="0.72" stopColor="#0b1834" /><stop offset="1" stopColor="#1c3560" /></radialGradient>
        <linearGradient id="dome-path" gradientUnits="userSpaceOnUse" x1={first[0]} y1={first[1]} x2={last[0]} y2={last[1]}>
          <stop offset="0" stopColor="#5fe0ff" /><stop offset="0.8" stopColor="#5fe0ff" /><stop offset="1" stopColor={pass.fades ? '#24506e' : '#5fe0ff'} />
        </linearGradient>
      </defs>
      <circle r={DOME_RADIUS} fill="url(#dome-sky)" stroke="#33507d" />
      {[30, 60].map(elevation => <circle key={elevation} r={(DOME_RADIUS * (90 - elevation)) / 90} fill="none" stroke="#8fb4ff" strokeOpacity="0.14" />)}
      <path d={`M0 ${-DOME_RADIUS}V${DOME_RADIUS}M${-DOME_RADIUS} 0H${DOME_RADIUS}`} stroke="#8fb4ff" strokeOpacity="0.1" />
      {COMPASS.map(([letter, x, y]) => <text key={letter} x={x} y={y} className="city-dome-compass">{letter}</text>)}

      {landmarks.map(landmark => {
        const [x, y] = onDome(landmark);
        return <circle key={landmark.name} cx={x} cy={y} r={dotSize(landmark)} fill={COLOURS[landmark.kind]} />;
      })}
      {names.map(({ text, at: [x, y], anchor }) => <text key={text} x={x} y={y} textAnchor={anchor} className="city-dome-name">{text}</text>)}

      <path d={lineOf(path)} fill="none" stroke="url(#dome-path)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={first[0]} cy={first[1]} r="4.5" fill="#5fe0ff" />
      <circle cx={last[0]} cy={last[1]} r="4" fill="#0b1834" stroke="#5fe0ff" strokeWidth="2" />
      <circle r="6" fill="#fff" className="city-dome-craft"><animateMotion dur="7s" repeatCount="indefinite" path={lineOf(path)} /></circle>
      {times.map(({ text, at: [x, y], anchor }) => <text key={text} x={x} y={y} textAnchor={anchor} className="city-dome-time">{text}</text>)}
    </svg>
  );
}

const SMALL = 20;

/** Only the shape of a path, small. */
export function DomeSketch({ pass }: { pass: CityPass }) {
  const path = pass.path.map(spot => onDome(spot, SMALL));
  const [x, y] = path[0];
  return (
    <svg viewBox={`${-SMALL - 1} ${-SMALL - 1} ${2 * SMALL + 2} ${2 * SMALL + 2}`} className="city-sketch" aria-hidden>
      <circle r={SMALL} fill="#0b1834" stroke="#33507d" />
      <path d={lineOf(path)} fill="none" stroke="#5fe0ff" strokeWidth="2" strokeLinecap="round" />
      <circle cx={x} cy={y} r="2.6" fill="#5fe0ff" />
    </svg>
  );
}
