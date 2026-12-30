/**
 * overhead.ts
 *
 * Every active satellite over one place, for a view that is drawn many times a
 * second. The worker of the globe works out all of them for two moments that lie
 * a little apart. Only those that are up, or nearly, are then followed between the
 * two on this side.
 */

import type { Catalog } from '../catalog';
import { readPositions, type KeyframePair, type PositionReader } from '../catalog-positions';
import type { CatalogKeyframe, CatalogRequest } from '../catalog.worker';
import { dot, length, sunlitFraction, sunPosition, type Vec3 } from '../frames';
import { LocalSky, type Place } from '../tonight/evening';

const APART_MS = 20_000;
const NEARLY_UP = Math.sin((-1 * Math.PI) / 180);
/** An old list says nothing about where anything is. */
const TOO_LATE_MS = 5_000;

export interface Candidate {
  index: number;
  isLit: boolean;
  /** How its direction changes in a second, on ground axes. */
  drift: Vec3;
}

/** A satellite as seen from a place: its direction, of length 1, east, up and south, and how far away it is in km. */
function seenFrom(sky: LocalSky, r: Vec3, out: Vec3): number {
  const away: Vec3 = [r[0] - sky.origin[0], r[1] - sky.origin[1], r[2] - sky.origin[2]];
  const distance = Math.hypot(away[0], away[1], away[2]);
  out[0] = dot(away, sky.east) / distance;
  out[1] = dot(away, sky.up) / distance;
  out[2] = -dot(away, sky.north) / distance;
  return distance;
}

interface Moment { sky: LocalSky; read: PositionReader }

/** Which ones to follow between two moments. */
export function pickOverhead(from: Moment, to: Moment, count: number): Candidate[] {
  const seconds = (to.sky.at.getTime() - from.sky.at.getTime()) / 1000;
  const sun = sunPosition(from.sky.at);
  const [r, before, after]: Vec3[] = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  const found: Candidate[] = [];
  for (let index = 0; index < count; index++) {
    if (!to.read(index, r)) continue;
    seenFrom(to.sky, r, after);
    if (!from.read(index, r)) continue;
    seenFrom(from.sky, r, before);
    if (Math.max(before[1], after[1]) < NEARLY_UP) continue;
    found.push({ index, isLit: sunlitFraction(r, sun) > 0.5, drift: [0, 1, 2].map(k => (after[k] - before[k]) / seconds) as Vec3 });
  }
  return found;
}

export class Overhead {
  candidates: Candidate[] = [];
  private readonly worker: Worker;
  private readonly frames: CatalogKeyframe[] = [];
  private asked = 0;
  private read: PositionReader | null = null;

  constructor(readonly catalog: Catalog, private readonly place: Place) {
    this.worker = new Worker(new URL('../catalog.worker.ts', import.meta.url), { type: 'module' });
    this.worker.onmessage = ({ data }: MessageEvent<CatalogKeyframe>) => {
      this.frames.push(data);
      if (this.frames.length > 2) this.frames.shift();
      if (this.frames.length === 2) this.pick();
    };
    this.send({ type: 'load', lines: catalog.entries.map(({ line1, line2 }) => [line1, line2]), laserSats: new Uint32Array(), texelCount: catalog.entries.length });
  }

  private send(request: CatalogRequest): void {
    this.worker.postMessage(request);
  }

  private ask(ms: number): void {
    this.asked = ms;
    this.send({ type: 'keyframe', ms, withLinks: false });
  }

  private pick(): void {
    const pair: KeyframePair = [this.frames[0], this.frames[1]];
    const moment = (phase: number): Moment => ({ sky: new LocalSky(this.place, new Date(pair[phase].ms)), read: readPositions(pair, phase) });
    this.candidates = pickOverhead(moment(0), moment(1), this.catalog.entries.length);
  }

  /** Call before reading the positions of a moment. */
  advanceTo(ms: number): void {
    const last = this.frames.at(-1);
    if (!this.asked || ms > this.asked + TOO_LATE_MS) { // the first time, or after the phone has slept
      this.frames.length = 0;
      this.candidates = [];
      this.read = null;
      this.ask(ms);
      this.ask(ms + APART_MS);
      return;
    }
    if (last && last.ms === this.asked && ms > this.asked - APART_MS / 2) this.ask(this.asked + APART_MS);
    const pair: KeyframePair | null = this.frames.length === 2 ? [this.frames[0], this.frames[1]] : null;
    this.read = pair && readPositions(pair, (ms - pair[0].ms) / (pair[1].ms - pair[0].ms));
  }

  /** Writes the direction of a satellite on ground axes and returns how far away it is, km; 0 if that is unknown. */
  look(index: number, sky: LocalSky, out: Vec3): number {
    return this.read?.(index, position) ? seenFrom(sky, position, out) : 0;
  }

  /** From the middle of the Earth, km. */
  heightOf(index: number): number {
    return this.read?.(index, position) ? length(position) : 0;
  }

  close(): void {
    this.worker.terminate();
  }
}
const position: Vec3 = [0, 0, 0];
