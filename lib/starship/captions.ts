/**
 * captions.ts
 *
 * The few words of the Starship film. Sources: SpaceX's page on Flight 16
 * (times, satellites, what happened) and its page on Starship (engines, thrust,
 * propellant). What SkyPort worked out itself says "about".
 */

import type { Caption } from '../ride/captions';
import { TAKES, type TakeId } from './film';

interface Words { title: string; text: string }

const WORDS: Partial<Record<TakeId, Words>> = {
  stack: { title: 'Starship Flight 16', text: 'Starbase, Texas, 21 December 2026, 3:13 in the afternoon. 124 metres of rocket, filled with 5,250 tonnes of methane and oxygen.' },
  water: { title: 'Water first', text: 'Seconds before the engines light, water floods the pad. It protects it from the fire and the noise.' },
  ignition: { title: '33 engines', text: 'They push with 80.8 meganewtons, more than twice as hard as the Saturn V that went to the Moon.' },
  above: { title: 'Past the tower', text: 'It burns about 25 tonnes of propellant every second.' },
  away: { title: 'Over the Gulf coast', text: 'The flame is longer than the rocket. Methane burns almost without soot, so it is pink and violet.' },
  'max-q': { title: 'Max Q', text: 'The hardest moment for the hull: the rocket is already fast, and the air is still thick.' },
  cutoff: { title: '28 engines go out', text: 'The five in the middle keep burning while the ship above gets ready.' },
  'hot-staging': { title: 'Hot staging', text: 'The ship lights its six engines while it still stands on the booster. The fire leaves through the open ring between them.' },
  'turn-back': { title: 'The booster turns around', text: 'It burns back towards the pad that it left less than three minutes ago.' },
  fall: { title: 'Falling home', text: 'Nothing burns now. Three grid fins steer it through the air.' },
  'landing-burn': { title: 'Landing burn', text: '13 engines were meant to light again. On this flight 12 did, and that was enough.' },
  approach: { title: 'Into the arms of the tower', text: 'It has to come down within a few metres of where it took off.' },
  caught: { title: 'Caught', text: 'The arms hold it by small pins under its fins. The booster has no legs, and never touches the ground.' },
  orbit: { title: 'The ship flies on', text: 'Eight minutes after liftoff it is almost fast enough to stay in space.' },
  insertion: { title: 'Into orbit', text: 'A burn of 20 seconds on the night side of the Earth, in the light of an almost full Moon.' },
  satellites: { title: '24 Starlink satellites', text: 'They leave one by one through a slot in the side. It took 40 minutes; here time runs 25 times as fast.' },
  around: { title: '14 times around the Earth', text: 'Each trip takes one and a half hours. Here time runs 390 times as fast.' },
  deorbit: { title: 'The way home begins', text: 'Ten seconds of fire against the direction of flight, 21 and a half hours after liftoff.' },
  plasma: { title: 'Re-entry', text: 'The air in front of the ship is squeezed until it glows. About 19,000 tiles keep the heat out. This ship lost two.' },
  flap: { title: 'A camera on the hull', text: 'Four flaps move all the time and keep the ship at the right angle.' },
  'belly-flop': { title: 'Belly first', text: 'It falls flat, like a skydiver. The air does most of the braking.' },
  'landing-flip': { title: 'The flip', text: 'Three engines light, and within seconds the ship swings upright.' },
  home: { title: 'Home', text: 'The same tower, 22 and a half hours later. It was the first time that a whole orbital rocket came back.' },
};

const PAUSE = 0.7; // seconds without words at both ends of a take

export const CAPTIONS: Caption[] = TAKES.flatMap(({ id, start, seconds }) => {
  const words = WORDS[id];
  return words ? [{ from: start + PAUSE, to: start + seconds - PAUSE * 0.5, title: words.title, text: words.text }] : [];
});

/** One resting view for each take, for people who want no movement. */
export function stillAt(time: number): number {
  const { start, seconds } = TAKES.findLast(take => time >= take.start) ?? TAKES[0];
  return start + seconds * 0.55;
}

/** "T+ 00:02:20", "T− 00:00:17". */
export function missionClock(seconds: number): string {
  const whole = Math.floor(Math.abs(seconds) + (seconds < 0 ? 0.999 : 0));
  const parts = [Math.floor(whole / 3600), Math.floor(whole / 60) % 60, whole % 60].map(part => String(part).padStart(2, '0'));
  return `T${seconds < 0 ? '−' : '+'} ${parts.join(':')}`;
}
