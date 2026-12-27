/** Seamless noise for the surface maps in surfaces.ts: every pattern repeats at the edge of its tile. */

/** Small seeded generator, so that a surface looks the same on every visit. */
export function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A value between -1 and 1 for a place on the tile; u and v run from 0 to 1. */
export type Noise = (u: number, v: number) => number;

const smooth = (t: number): number => t * t * (3 - 2 * t);

/** Soft blobs: `columns` × `rows` of them over the tile. */
export function noise(columns: number, rows: number, seed: number): Noise {
  const random = seededRandom(seed);
  const values = Float32Array.from({ length: columns * rows }, () => random() * 2 - 1);
  return (u, v) => {
    const [x, y] = [u * columns, v * rows];
    const [column, row] = [Math.floor(x), Math.floor(y)];
    const [s, t] = [smooth(x - column), smooth(y - row)];
    const at = (i: number, j: number) => values[((row + j) % rows) * columns + ((column + i) % columns)];
    return (at(0, 0) * (1 - s) + at(1, 0) * s) * (1 - t) + (at(0, 1) * (1 - s) + at(1, 1) * s) * t;
  };
}

/** Noise in finer and finer layers, each half as strong as the one before. */
export function layeredNoise(columns: number, rows: number, seed: number, layers: number): Noise {
  const octaves = Array.from({ length: layers }, (_, k) => noise(columns << k, rows << k, seed + k * 101));
  const total = 2 - 2 ** (1 - layers);
  return (u, v) => octaves.reduce((sum, octave, k) => sum + octave(u, v) / 2 ** k, 0) / total;
}

/** 1 on lines that repeat `count` times over 0…1, falling to 0 within `halfWidth` (a share of the tile). */
export function lines(position: number, count: number, halfWidth: number): number {
  const phase = position * count;
  const distance = Math.abs(phase - Math.round(phase)) / count;
  return distance >= halfWidth ? 0 : smooth(1 - distance / halfWidth);
}
