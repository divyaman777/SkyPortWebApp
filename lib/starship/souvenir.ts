/** The moments of the flight that make the best pictures, the words on them, and the cut of the short film. */

import type { Dice } from '../dice';
import { missionClock } from './captions';
import type { CameraChoice, Look, Shot } from './director';
import { TAKES, type TakeId } from './film';

export interface PosterPose { camera: CameraChoice; look: Look; rise: number }

export interface Moment {
  id: string;
  label: string;
  /** Film time. */
  time: number;
  pose: PosterPose;
  /** Of these, one is dealt. */
  titles: [hook: string, word: string][];
  lines: string[];
}

/** Film time of a share of a take. */
const at = (id: TakeId, share: number): number => {
  const { start, seconds } = TAKES.find(take => take.id === id)!;
  return start + seconds * share;
};
const pose = (camera: CameraChoice = 'director', rise = 0, look: Partial<Look> = {}): PosterPose => ({ camera, rise, look: { yaw: 0, pitch: 0, zoom: 1, ...look } });

const FLIGHT = 'Starship Flight 16';

export const MOMENTS: Moment[] = [
  { id: 'liftoff', label: 'Liftoff', time: at('ignition', 0.97), pose: pose('director', 0.1, { zoom: 1.28 }), titles: [[FLIGHT, 'Liftoff'], ['33 engines', 'Starship']], lines: ['80.8 meganewtons of thrust', 'From Starbase, Texas'] },
  { id: 'climb', label: 'Over the coast', time: at('above', 0.35), pose: pose('director', 0.02), titles: [[FLIGHT, 'Goodbye'], ['Leaving', 'Texas']], lines: ['25 tonnes of propellant every second', 'Real land, photographed from the air'] },
  { id: 'staging', label: 'Hot staging', time: at('hot-staging', 0.42), pose: pose('director', 0, { zoom: 0.86 }), titles: [['Two rockets now', 'Staging'], [FLIGHT, 'Hot staging']], lines: ['The ship lights its engines on top of the booster'] },
  { id: 'catch', label: 'Booster catch', time: at('caught', 0.52), pose: pose('director', 0, { zoom: 0.8 }), titles: [['It has no legs, so', 'Caught'], ['Right into the arms', 'Caught']], lines: ['Six and a half minutes after liftoff'] },
  { id: 'tower', label: 'From the tower', time: at('caught', 0.52), pose: pose('tower', -0.06), titles: [['The view from the tower', 'Caught']], lines: ['Two arms hold 72 metres of booster'] },
  { id: 'orbit', label: 'In orbit', time: at('orbit', 0.45), pose: pose('director', 0), titles: [[FLIGHT, 'In orbit'], ['Next stop', 'Space']], lines: ['14 times around the Earth', '24 satellites on board'] },
  { id: 'satellites', label: 'Satellites', time: at('satellites', 0.45), pose: pose('director', 0.02), titles: [['One by one', '24 satellites'], [FLIGHT, 'Special delivery']], lines: ['Starlink satellites leave through a slot in the side'] },
  { id: 're-entry', label: 'Re-entry', time: at('plasma', 0.45), pose: pose('director', 0), titles: [['Coming home through', 'Fire'], ['The air begins to glow', 'Re-entry']], lines: ['About 19,000 tiles keep the heat out'] },
  { id: 'home', label: 'Ship catch', time: at('home', 0.82), pose: pose('director', 0, { zoom: 0.92 }), titles: [['22 and a half hours later', 'Home'], ['The ship, too', 'Caught']], lines: ['The first orbital rocket that came back whole'] },
];

export interface Telling { hook: string; word: string; line: string }
export const dealTelling = ({ titles, lines }: Pick<Moment, 'titles' | 'lines'>, dice: Dice): Telling => {
  const [hook, word] = dice.pick(titles);
  return { hook, word, line: dice.pick(lines) };
};

/** For a view that the visitor chose. */
export const OWN_VIEW: Pick<Moment, 'titles' | 'lines'> = { titles: [[FLIGHT, 'Starship']], lines: ['Launch, orbit and both catches in 3D'] };

/** "T+ 00:02:22   60 km   6,040 km/h" */
export function readings({ mission, booster, ship, boosterHeight, shipHeight, isStacked, take }: Shot): string {
  const isShip = !isStacked && ['orbit', 're-entry', 'ship-catch'].includes(take.chapter);
  const [speed, height] = isShip ? [ship.speed, shipHeight] : [booster.speed, boosterHeight];
  const kmh = Math.round((speed.length() * 3.6) / 10) * 10;
  const up = height < 950 ? `${Math.round(height / 10) * 10} m` : `${(height / 1000).toFixed(height < 99_500 ? 1 : 0)} km`;
  return kmh === 0 ? missionClock(mission) : `${missionClock(mission)}   ${up} up   ${kmh.toLocaleString('en-US')} km/h`;
}

// ─── The short film ──────────────────────────────────────────

/** One stretch of the film, played in one go. */
export interface Cut { moment: string; from: number; seconds: number; pose: PosterPose }

/** Both catches happen on screen, shortly before their cuts end. */
export const CUTS: Cut[] = [
  { moment: 'liftoff', from: at('ignition', 0.66), seconds: 4, pose: pose('director', 0.05, { zoom: 1.5 }) },
  { moment: 'climb', from: at('above', 0.12), seconds: 1.6, pose: pose() },
  { moment: 'staging', from: at('hot-staging', 0.12), seconds: 3, pose: pose() },
  { moment: 'catch', from: at('caught', 0.36), seconds: 3, pose: pose() },
  { moment: 'satellites', from: at('satellites', 0.35), seconds: 2, pose: pose() },
  { moment: 're-entry', from: at('plasma', 0.4), seconds: 2.4, pose: pose() },
  { moment: 'home', from: at('home', 0.571), seconds: 4, pose: pose() },
];
export const SHORT_FILM_SECONDS = CUTS.reduce((sum, { seconds }) => sum + seconds, 0);

/** Which cut runs at this second of the short film, and how far it is. */
export function cutAt(seconds: number): { cut: Cut; inside: number; time: number } {
  let inside = seconds;
  for (const cut of CUTS) {
    if (inside < cut.seconds || cut === CUTS.at(-1)) return { cut, inside, time: cut.from + Math.min(inside, cut.seconds) };
    inside -= cut.seconds;
  }
  throw new Error('The short film has no cuts');
}
