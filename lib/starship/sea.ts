/** Radar mistakes waves and ships for land: single points of the height map that stand out of the sea. */

import { SIDE, type Terrain } from '../sites/terrain';

const LOWEST_LAND = 1.3; // metres above the sea; a lone point that is higher may be real
const FLAT_SEA = 0.25;
const NEIGHBOURS = [-SIDE - 1, -SIDE, -SIDE + 1, -1, 1, SIDE - 1, SIDE, SIDE + 1];
const MOST_WET = 6; // of the eight

/** Lays such points down again; changes the terrain. */
export function calmSea({ far, notes: { base } }: Pick<Terrain, 'far' | 'notes'>): void {
  const before = far.slice();
  for (let row = 1; row < SIDE - 1; row++) {
    for (let column = 1; column < SIDE - 1; column++) {
      const k = row * SIDE + column;
      const height = before[k] + base;
      if (height <= FLAT_SEA || height > LOWEST_LAND) continue;
      const wet = NEIGHBOURS.filter(step => before[k + step] + base <= FLAT_SEA).length;
      if (wet >= MOST_WET) far[k] = -base;
    }
  }
}
