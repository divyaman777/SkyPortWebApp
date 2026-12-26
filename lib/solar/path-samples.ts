/** Points along a recorded path, close together where it bends. */

import type { Vec3 } from '@/lib/frames';

export interface SampledPath { points: Vec3[]; times: number[] }

const FIRST_STEPS = 500;

/** How far a straight piece cuts the corner, as seen from the Sun. */
function bend(a: Vec3, b: Vec3, middle: Vec3): number {
  const off = Math.hypot(...middle.map((x, k) => x - (a[k] + b[k]) / 2));
  return off / (Math.hypot(...middle) || 1);
}

/** Starts from even steps in time, then keeps halving the piece that is furthest from the true path. */
export function samplePath(positionAt: (time: number) => Vec3 | null, from: number, to: number, count: number): SampledPath {
  const times = Array.from({ length: FIRST_STEPS + 1 }, (_, k) => from + ((to - from) * k) / FIRST_STEPS);
  const samples = times.flatMap(time => {
    const point = positionAt(time);
    return point ? [{ time, point }] : [];
  });
  const pieceAfter = (k: number) => {
    const [a, b] = [samples[k], samples[k + 1]];
    const time = (a.time + b.time) / 2;
    const point = positionAt(time);
    return { time, point, error: point ? bend(a.point, b.point, point) : 0 };
  };
  const pieces = samples.slice(1).map((_, k) => pieceAfter(k));
  while (samples.length < count && pieces.length > 0) {
    let worst = 0;
    for (let k = 1; k < pieces.length; k++) if (pieces[k].error > pieces[worst].error) worst = k;
    const { time, point, error } = pieces[worst];
    if (!point || error === 0) break;
    samples.splice(worst + 1, 0, { time, point });
    pieces.splice(worst, 1, pieceAfter(worst), pieceAfter(worst + 1));
  }
  return { points: samples.map(({ point }) => point), times: samples.map(({ time }) => time) };
}
