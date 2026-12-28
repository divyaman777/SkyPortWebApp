/**
 * film.ts
 *
 * The running order of the Starship simulation. The whole flight took 22.5
 * hours; the film shows its best five minutes, nearly all of them at the speed
 * they really had. Everything follows from the film time in seconds, so that it
 * can be paused and searched through.
 */

import { smoothSteps } from '../ride/curves';

export type ChapterId = 'launch' | 'max-q' | 'staging' | 'booster-catch' | 'orbit' | 're-entry' | 'ship-catch';

/** One camera position. */
export interface Take {
  id: TakeId;
  chapter: ChapterId;
  /** Film time. */
  start: number;
  seconds: number;
  /** Seconds after liftoff at its start. */
  from: number;
  /** Mission seconds in each film second. */
  rate: number;
  /** Time was left out before it. */
  isJump: boolean;
}

/** Take, chapter, film seconds, mission time it starts at (left out = goes on from the last), speed. */
const ORDER = [
  ['stack', 'launch', 9, -24],
  ['water', 'launch', 8],
  ['ignition', 'launch', 12],
  ['past-the-tower', 'launch', 5.5],
  ['above', 'launch', 8.5],
  ['away', 'launch', 12],
  ['max-q', 'max-q', 12, 52],
  ['cutoff', 'staging', 8.6, 131],
  ['hot-staging', 'staging', 7],
  ['turn-back', 'staging', 17],
  ['fall', 'booster-catch', 9, 332],
  ['landing-burn', 'booster-catch', 14, 356],
  ['approach', 'booster-catch', 11],
  ['caught', 'booster-catch', 16],
  ['orbit', 'orbit', 12, 479],
  ['insertion', 'orbit', 9, 1555],
  ['satellites', 'orbit', 17, 4060, 25],
  ['around', 'orbit', 14, 5600, 390],
  ['deorbit', 'orbit', 9, 77_725],
  ['plasma', 're-entry', 13, 80_598],
  ['flap', 're-entry', 12, 80_640],
  ['belly-flop', 'ship-catch', 15, 81_088],
  ['landing-flip', 'ship-catch', 15],
  ['home', 'ship-catch', 14],
  ['end', 'ship-catch', 14],
] as const;
export type TakeId = (typeof ORDER)[number][0];

export const TAKES: Take[] = [];
for (const [id, chapter, seconds, from, rate = 1] of ORDER) {
  const last = TAKES.at(-1);
  const goesOnAt = last ? last.from + last.seconds * last.rate : 0;
  TAKES.push({ id, chapter, start: last ? last.start + last.seconds : 0, seconds, from: from ?? goesOnAt, rate, isJump: from !== undefined });
}

export const FILM_SECONDS = TAKES.at(-1)!.start + TAKES.at(-1)!.seconds;

export interface Chapter { id: ChapterId; name: string; from: number }
const CHAPTER_NAMES: Record<ChapterId, string> = {
  launch: 'Launch', 'max-q': 'Max Q', staging: 'Hot staging', 'booster-catch': 'Booster catch', orbit: 'Orbit', 're-entry': 'Re-entry', 'ship-catch': 'Ship catch',
};
export const CHAPTERS: Chapter[] = (Object.keys(CHAPTER_NAMES) as ChapterId[])
  .map(id => ({ id, name: CHAPTER_NAMES[id], from: TAKES.find(({ chapter }) => chapter === id)!.start }));

export const chapterAt = (time: number): Chapter => CHAPTERS.findLast(({ from }) => time >= from) ?? CHAPTERS[0];

export interface FilmMoment {
  take: Take;
  /** Film seconds since the take began, and as a share of it. */
  inside: number;
  share: number;
  /** Seconds after liftoff. */
  mission: number;
}

export function momentAt(time: number): FilmMoment {
  const take = TAKES.findLast(({ start }) => time >= start) ?? TAKES[0];
  const inside = Math.min(take.seconds, Math.max(0, time - take.start));
  return { take, inside, share: inside / take.seconds, mission: take.from + inside * take.rate };
}

const BLINK_SECONDS = 0.45;

/** 1 = the picture as it is, 0 = black: a blink hides the time that is left out. */
export function lightAt(time: number): number {
  const { take, inside } = momentAt(time);
  const next = TAKES[TAKES.indexOf(take) + 1];
  const opening = take.isJump ? smoothSteps(inside, 0, take.start === 0 ? 1.4 : BLINK_SECONDS) : 1;
  const closing = next?.isJump ? 1 - smoothSteps(inside, take.seconds - BLINK_SECONDS, take.seconds) : 1;
  return Math.min(opening, closing);
}
