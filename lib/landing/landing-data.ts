/** The ground and sky of one landing place, as scripts/build-landing-ground.mjs wrote them. */

import { gunzipSync } from 'three/examples/jsm/libs/fflate.module.js';
import { load, remembered } from '@/lib/remembered-fetch';

/** Metres east and north of the main craft. */
export type Offset = [east: number, north: number];

/** One square of ground, a grid of `cells` by `cells`, centred on `at`. Each covers whole cells of the wider one before it. */
export interface Square {
  photo: string;
  size: number;
  cells: number;
  /** Height unit in the file, metres. */
  step: number;
  at: Offset;
}

export interface SkyPlace {
  /** Degrees: azimuth clockwise from north, altitude above the level horizon. */
  azimuth: number;
  altitude: number;
  /** How wide it looks, degrees. */
  width: number;
}

export interface LandingDetails {
  id: string;
  name: string;
  world: 'moon' | 'mars';
  lat: number;
  lon: number;
  craft: { id: string; at: Offset }[];
  /** This is where it came down; it has driven on to ground that has not been measured this finely. */
  atLanding?: boolean;
  squares: Square[];
  sun: SkyPlace;
  /** On the Moon only. Its axes are unit vectors to east, up and south. */
  earth?: SkyPlace & { north: Vector; prime: Vector };
  photo: { takenAt: string | null; metresPerPixel: number; credit: string; page: string };
  heightsCredit: string;
}
type Vector = [number, number, number];

export interface LoadedLanding {
  details: LandingDetails;
  ground: LandingGround;
}

/** Heights are metres above the ground under the main craft. */
export class LandingGround {
  readonly heights: readonly Float32Array[];

  constructor(readonly squares: readonly Square[], bytes: Uint8Array) {
    const steps = new Int16Array(bytes.buffer, bytes.byteOffset, bytes.byteLength / 2);
    let from = 0;
    this.heights = squares.map(({ cells, step }) => {
      const count = (cells + 1) ** 2;
      const grid = unpack(steps.subarray(from, from + count), cells + 1, step);
      from += count;
      return grid;
    });
  }

  /** From the finest square that covers the point. */
  heightAt = (east: number, north: number): number => {
    const covers = ({ size, at }: Square) => Math.abs(east - at[0]) <= size / 2 && Math.abs(north - at[1]) <= size / 2;
    const k = Math.max(0, this.squares.findLastIndex(covers));
    const { size, cells, at } = this.squares[k];
    const clamp = (value: number) => Math.min(cells - 1e-4, Math.max(0, value));
    const [x, y] = [clamp(((east - at[0]) / size + 0.5) * cells), clamp((0.5 - (north - at[1]) / size) * cells)];
    const [column, row] = [Math.floor(x), Math.floor(y)];
    const [u, v] = [x - column, y - row];
    const value = (r: number, c: number) => this.heights[k][r * (cells + 1) + c];
    return (value(row, column) * (1 - u) + value(row, column + 1) * u) * (1 - v) + (value(row + 1, column) * (1 - u) + value(row + 1, column + 1) * u) * v;
  };
}

/** Each number is the difference to the one on its left; the first of a row, to the first of the row above. */
function unpack(differences: Int16Array, side: number, step: number): Float32Array {
  const units = new Int32Array(differences.length);
  differences.forEach((difference, k) => {
    const before = k === 0 ? 0 : units[k % side === 0 ? k - side : k - 1];
    units[k] = before + difference;
  });
  return Float32Array.from(units, value => value * step);
}

export const loadLanding = remembered(async (placeId): Promise<LoadedLanding> => {
  const [details, heights] = await Promise.all([
    load(`/data/landing/${placeId}.json`).then(response => response.json() as Promise<LandingDetails>),
    load(`/data/landing/${placeId}.heights`).then(response => response.arrayBuffer()),
  ]);
  return { details, ground: new LandingGround(details.squares, gunzipSync(new Uint8Array(heights))) };
});
