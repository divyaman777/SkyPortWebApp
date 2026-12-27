/** Opens the ride, and remembers whether the visitor has asked to depart already. */

import { openWorld } from '@/lib/world-store';

let isStartWanted = false;

/** @param startsAtOnce false for people who follow a link: they are asked first */
export function openRide(startsAtOnce: boolean): void {
  isStartWanted = startsAtOnce;
  openWorld('ride');
}

export const wantsToStart = (): boolean => isStartWanted;
