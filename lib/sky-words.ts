/** Directions and phases of the Moon in words. Without anything heavy, for pages that must load at once. */

const DIRECTIONS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
export const directionWords = (azimuth: number): string => DIRECTIONS[Math.round((((azimuth % 360) + 360) % 360) / 45) % 8];

const PRINCIPAL = 7; // degrees either side of a quarter or a full Moon: about half a day

export function moonPhaseWords(angle: number): string {
  const near = (target: number) => Math.abs(((angle - target + 540) % 360) - 180) < PRINCIPAL;
  if (near(0)) return 'New Moon';
  if (near(90)) return 'First quarter';
  if (near(180)) return 'Full Moon';
  if (near(270)) return 'Last quarter';
  return `${angle < 180 ? 'Waxing' : 'Waning'} ${angle < 90 || angle > 270 ? 'crescent' : 'gibbous'}`;
}
