/**
 * ground-rim.ts
 *
 * Where two layers of ground meet, their edges never fit to the millimetre, and
 * the sky would shine through in tiny dashes. So a sharper layer goes on for a
 * few metres below its neighbour, and then straight down.
 */

const LIP_M = 3;
const LIP_DROP_M = 0.15;

/** Vertices around a square grid, clockwise from its north-west corner: index in the grid, and the way out, east and south. */
export function rimOf(side: number, step = 1): { point: number; out: [number, number] }[] {
  const last = side - 1;
  const along = Array.from({ length: last / step }, (_, k) => k * step);
  const at = (row: number, column: number) => {
    const way = (k: number) => (k === 0 ? -1 : k === last ? 1 : 0);
    return { point: row * side + column, out: [way(column), way(row)] as [number, number] };
  };
  return [...along.map(k => at(0, k)), ...along.map(k => at(k, last)), ...along.map(k => at(last, last - k)), ...along.map(k => at(last - k, 0))];
}

/** The two rings that a rim vertex at x, y, z continues in. */
export const ringsBelow = ([x, y, z]: readonly number[], [east, south]: readonly number[], depth: number): number[][] => [
  [x + east * LIP_M, y - LIP_DROP_M, z + south * LIP_M],
  [x + east * LIP_M, y - depth, z + south * LIP_M],
];

/** Triangles between rings of `count` vertices, each ring running clockwise as seen from above and further out than the one before. */
export function bandsBetween(rings: readonly ((k: number) => number)[], count: number): number[] {
  return rings.slice(1).flatMap((outer, ring) => {
    const inner = rings[ring];
    return Array.from({ length: count }, (_, k) => {
      const next = (k + 1) % count;
      return [inner(k), inner(next), outer(k), inner(next), outer(next), outer(k)];
    }).flat();
  });
}
