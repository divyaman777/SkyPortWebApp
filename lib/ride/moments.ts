/** The views of a ride that make a good picture. */

import type { Dice } from '../dice';

export interface Moment {
  id: string;
  label: string;
  /** Film times, one of which is dealt. */
  times: number[];
}

export const MOMENTS: Moment[] = [
  { id: 'launch', label: 'Leaving home', times: [2.2, 2.8, 3.4] },
  { id: 'edge', label: 'Edge of space', times: [16] },
  { id: 'station', label: 'Space station', times: [25, 25.6, 26.4, 27.2] },
  { id: 'window', label: 'The window', times: [36.8, 38, 39.2] },
  { id: 'earthrise', label: 'Earthrise', times: [55.4, 56.2, 57] },
  { id: 'saturn', label: 'Saturn', times: [62.8, 63.4, 64, 64.6] },
  { id: 'dot', label: 'Pale blue dot', times: [72.6, 73.6, 74.8] },
  { id: 'nebula', label: 'Orion Nebula', times: [82.2, 83, 83.8, 84.6] },
  { id: 'home', label: 'Home again', times: [95, 96, 97] },
];

/** Another one than those that have been shown, as long as there are any. */
export function dealMoment(shown: Set<string>, dice: Dice): Moment {
  if (MOMENTS.every(({ id }) => shown.has(id))) shown.clear();
  const moment = dice.pick(MOMENTS.filter(({ id }) => !shown.has(id)));
  shown.add(moment.id);
  return moment;
}
