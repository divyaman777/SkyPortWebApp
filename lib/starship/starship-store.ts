/** Opens the Starship simulation, and remembers whether the visitor has asked for the launch already. */

import { openWorld } from '../world-store';

let isLaunchWanted = false;

/** @param startsAtOnce false for people who follow a link: they are asked first */
export function openStarship(startsAtOnce: boolean): void {
  isLaunchWanted = startsAtOnce;
  openWorld('starship');
}

export const wantsLaunch = (): boolean => isLaunchWanted;
