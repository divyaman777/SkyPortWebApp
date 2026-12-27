/**
 * film.ts
 *
 * The running order of the "Take me to space" ride. Everything in it follows
 * from one number, the film time in seconds, so that the ride can be paused,
 * searched through and drawn again frame by frame for a video.
 */

import type { Dice } from '../dice';

export const ACT_SECONDS = { launch: 20, station: 22, moon: 16, saturn: 18, nebula: 13, home: 11 } as const;
export type ActId = keyof typeof ACT_SECONDS;

export interface Act {
  id: ActId;
  from: number;
  to: number;
}

export const ACTS: Act[] = [];
for (const [id, seconds] of Object.entries(ACT_SECONDS)) {
  const from = ACTS.at(-1)?.to ?? 0;
  ACTS.push({ id: id as ActId, from, to: from + seconds });
}

export const FILM_SECONDS = ACTS.at(-1)!.to;

export const actAt = (time: number): Act => ACTS.find(act => time < act.to) ?? ACTS.at(-1)!;
export const startOf = (id: ActId): number => ACTS.find(act => act.id === id)!.from;

// ─── The short film to share ─────────────────────────────────

/** A stretch of the ride. */
interface Take { from: number; to: number }
/** And how long it lasts in the short film. */
export interface Cut extends Take { seconds: number }

/**
 * The best stretches of the ride. Each can be told by several takes, so that two
 * people from one city do not post the same film. All takes of a scene last
 * equally long, because the music is written for these lengths.
 */
export const SCENES: { seconds: number; takes: Take[] }[] = [
  { seconds: 7.2, takes: [{ from: 2, to: 19.7 }, { from: 2.6, to: 19.8 }, { from: 3.4, to: 19.9 }] },
  { seconds: 3, takes: [{ from: 24.2, to: 28.2 }, { from: 23.3, to: 27.2 }, { from: 26.4, to: 31.4 }] },
  { seconds: 3.4, takes: [{ from: 36.4, to: 40 }, { from: 35.2, to: 39.2 }] },
  { seconds: 7, takes: [{ from: 43.2, to: 57.4 }, { from: 45.4, to: 57.6 }, { from: 42.6, to: 56.6 }] },
  { seconds: 6.4, takes: [{ from: 61.6, to: 75.4 }, { from: 61, to: 75.2 }, { from: 63.6, to: 75.6 }] },
  { seconds: 4, takes: [{ from: 79.6, to: 87.6 }, { from: 81, to: 88.4 }, { from: 78.6, to: 86 }] },
  { seconds: 4, takes: [{ from: 93.4, to: 99 }, { from: 92.6, to: 98 }, { from: 94.4, to: 99.8 }] },
];
export const SHORT_FILM_SECONDS = SCENES.reduce((sum, { seconds }) => sum + seconds, 0);

export const cutFilm = (dice: Dice): Cut[] => SCENES.map(({ seconds, takes }) => ({ ...dice.pick(takes), seconds }));

/** Which cut is on at a moment of the short film, and for how long it has been. */
export function cutAt(cuts: Cut[], seconds: number): { cut: Cut; inside: number; isFirst: boolean; isLast: boolean } {
  let start = 0;
  let k = 0;
  while (k < cuts.length - 1 && seconds >= start + cuts[k].seconds) start += cuts[k++].seconds;
  return { cut: cuts[k], inside: Math.min(cuts[k].seconds, seconds - start), isFirst: k === 0, isLast: k === cuts.length - 1 };
}

const BLINK_SECONDS = 0.16;

export interface FilmMoment {
  /** Film time of the ride. */
  time: number;
  /** 1 = the picture as it is, 0 = black: a blink hides the time between two cuts. */
  light: number;
}

/** Which moment of the ride the short film shows. */
export function shortFilmAt(cuts: Cut[], seconds: number): FilmMoment {
  const { cut, inside, isFirst, isLast } = cutAt(cuts, seconds);
  const toEdge = Math.min(isFirst ? Infinity : inside, isLast ? Infinity : cut.seconds - inside);
  return { time: cut.from + (inside / cut.seconds) * (cut.to - cut.from), light: Math.min(1, toEdge / BLINK_SECONDS) };
}
