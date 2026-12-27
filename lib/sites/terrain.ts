/**
 * terrain.ts
 *
 * The ground of a place: one wide square and sharper ones around the hardware,
 * each a grid of heights with a photo (scripts/build-site-ground.mjs). Metres;
 * heights are above the place's `base`. Where a laser scan measured the ground,
 * that is what counts (closeup.ts).
 */

import { roofAt, type CloseGround } from './closeup';

export const GRID = 128;
export const SIDE = GRID + 1;

export interface Photo { file: string; credit: string; date?: string; /** What the ground is made of: grass, soil, paving. */ kinds?: string }
export interface Square { east: number; north: number; size: number; photo: Photo | null }
/** A near square covers whole cells of the wide one, counted from its south-west corner. */
export interface NearSquare extends Square { column: number; row: number; cells: number }
export interface GroundNotes {
  base: number;
  far: Square & { photo: Photo };
  near: NearSquare[];
}

export class Terrain {
  readonly far: Float32Array;
  readonly near: readonly Float32Array[];

  constructor(readonly notes: GroundNotes, bytes: Uint8Array, readonly closeups: readonly CloseGround[] = []) {
    const steps = new Int16Array(bytes.buffer, bytes.byteOffset, bytes.byteLength / 2);
    const heights = new Float32Array(steps.length);
    let decimetres = 0;
    steps.forEach((step, k) => { heights[k] = (decimetres += step) / 10; });
    const grid = (k: number) => heights.subarray(k * SIDE * SIDE, (k + 1) * SIDE * SIDE);
    this.far = grid(0);
    this.near = notes.near.map((_, k) => grid(k + 1));
  }

  /** Like `heightAt`, on top of the buildings that the scan found. */
  topAt = (east: number, north: number): number => {
    const close = this.closeups.find(ground => ground.covers(east, north));
    return close ? roofAt(close, east, north) : this.heightAt(east, north);
  };

  /** Height above `base` of a point given in metres east and north of the place's origin. */
  heightAt = (east: number, north: number): number => {
    const close = this.closeups.find(({ covers }) => covers(east, north));
    if (close) return close.heightAt(east, north);
    const { near, far } = this.notes;
    const k = near.findIndex(square => Math.abs(east - square.east) <= square.size / 2 && Math.abs(north - square.north) <= square.size / 2);
    return k < 0 ? interpolate(this.far, far, east, north) : interpolate(this.near[k], near[k], east, north);
  };
}

function interpolate(grid: Float32Array, square: Square, east: number, north: number): number {
  const cell = square.size / GRID;
  const clamp = (value: number) => Math.min(GRID - 1e-4, Math.max(0, value));
  const [x, y] = [clamp((east - square.east + square.size / 2) / cell), clamp((square.north + square.size / 2 - north) / cell)];
  const [column, row] = [Math.floor(x), Math.floor(y)];
  const [u, v] = [x - column, y - row];
  const at = (r: number, c: number) => grid[r * SIDE + c];
  return (at(row, column) * (1 - u) + at(row, column + 1) * u) * (1 - v) + (at(row + 1, column) * (1 - u) + at(row + 1, column + 1) * u) * v;
}
