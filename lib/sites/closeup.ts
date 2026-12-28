/**
 * closeup.ts
 *
 * The close surroundings of a site as a laser scan and an aerial photo show them,
 * or a map and a satellite where nobody has flown
 * (scripts/sites/closeups/bake.py): 512 m square, heights 1 m apart. Metres,
 * relative to the middle of the square and to the place's `base` height.
 */

import { gunzipSync } from 'three/examples/jsm/libs/fflate.module.js';
import { load } from '@/lib/remembered-fetch';
import type { Offset } from './site-data';

export const CLOSE_SIDE = 513;

interface Standing {
  /** Heights of the roof (most of it, its highest and its lowest part) and of the ground at its foot. */
  top: number;
  peak: number;
  low: number;
  ground: number;
}
export type Thing = Standing & (
  | { outline: Offset[] }
  /** `isDome`: a ball that protects an antenna. */
  | { round: [east: number, north: number, radius: number]; isDome?: true }
  | { lying: [Offset, Offset]; width: number }
);
export type Tree = [east: number, north: number, height: number, radius: number];

/** What a map told: buildings, tanks and trees, or the roads and all other ground as well. */
export type Mapped = 'things' | 'everything';

export interface CloseNotes {
  at: Offset;
  size: number;
  photo: { credit: string; date?: string };
  /** Without one the things and trees are from a map, and the heights are coarse. */
  scan?: { name: string; year: string };
  mapped?: Mapped;
  /** Only the satellite saw the ground around as well: along the rim both look alike. */
  melts?: true;
  things: Thing[];
  trees: Tree[];
  /** The region's natural forest is coniferous: its trees get that shape. */
  conifers?: true;
  /** From the map; lines in metres from the middle. */
  rails?: { gaugeM: number; lines: Offset[][] };
  fences?: { line: Offset[]; height: number; isWall?: true }[];
}

/** Files hold the step from each height to the next, in centimetres. */
function unpack(bytes: Uint8Array): Float32Array {
  const steps = new Int16Array(bytes.buffer, bytes.byteOffset, bytes.byteLength / 2);
  let centimetres = 0;
  return Float32Array.from(steps, step => (centimetres += step) / 100);
}

export class CloseGround {
  readonly heights: Float32Array;

  /** @param heights in metres, or packed as in the files */
  constructor(readonly siteId: string, readonly notes: CloseNotes, heights: Uint8Array | Float32Array) {
    this.heights = heights instanceof Float32Array ? heights : unpack(heights);
  }

  /** A copy with other heights: `change` gets offsets from the place's origin and the height there. */
  reshaped(change: (east: number, north: number, height: number) => number, things: Thing[] = this.notes.things): CloseGround {
    const { at, size } = this.notes;
    const metres = size / (CLOSE_SIDE - 1);
    const heights = this.heights.map((height, k) =>
      change(at[0] - size / 2 + (k % CLOSE_SIDE) * metres, at[1] + size / 2 - Math.floor(k / CLOSE_SIDE) * metres, height));
    return new CloseGround(this.siteId, { ...this.notes, things }, heights);
  }

  /** Offsets from the place's origin. */
  covers = (east: number, north: number): boolean => {
    const { at, size } = this.notes;
    return Math.abs(east - at[0]) <= size / 2 && Math.abs(north - at[1]) <= size / 2;
  };

  heightAt = (east: number, north: number): number => {
    const { at, size } = this.notes;
    const last = CLOSE_SIDE - 1;
    const inside = (value: number) => Math.min(last - 1e-3, Math.max(0, (value / size) * last));
    const [x, y] = [inside(east - at[0] + size / 2), inside(at[1] + size / 2 - north)];
    const [column, row] = [Math.floor(x), Math.floor(y)];
    const [u, v] = [x - column, y - row];
    const height = (r: number, c: number) => this.heights[r * CLOSE_SIDE + c];
    return (height(row, column) * (1 - u) + height(row, column + 1) * u) * (1 - v)
      + (height(row + 1, column) * (1 - u) + height(row + 1, column + 1) * u) * v;
  };
}

/** Height of the highest thing that covers a point: a roof, or the bare ground. */
export function roofAt(ground: CloseGround, east: number, north: number): number {
  const [x, y] = [east - ground.notes.at[0], north - ground.notes.at[1]];
  const isUnder = (thing: Thing): boolean => {
    if ('round' in thing) return Math.hypot(x - thing.round[0], y - thing.round[1]) < thing.round[2];
    if ('lying' in thing) return false;
    return thing.outline.reduce((inside, [x1, y1], k) => {
      const [x2, y2] = thing.outline[(k + 1) % thing.outline.length];
      return (y1 > y) !== (y2 > y) && x < x1 + ((y - y1) / (y2 - y1)) * (x2 - x1) ? !inside : inside;
    }, false);
  };
  return ground.notes.things.reduce((highest, thing) => (thing.top > highest && isUnder(thing) ? thing.top : highest), ground.heightAt(east, north));
}

export async function loadCloseGround(siteId: string): Promise<CloseGround> {
  const [notes, heights] = await Promise.all([
    load(`/data/sites/close/${siteId}.json`).then(response => response.json() as Promise<CloseNotes>),
    load(`/data/sites/close/${siteId}.heights`).then(response => response.arrayBuffer()),
  ]);
  return new CloseGround(siteId, notes, gunzipSync(new Uint8Array(heights)));
}
