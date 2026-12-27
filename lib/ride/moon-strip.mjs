/** The strips of the Moon's ground at the edges of its disc: shared by the ride and by scripts/build-ride-moon.mjs. */
export const MOON_STRIP = {
  /** Middle of each strip, degrees east. The equator runs through both. */
  east: 99,
  west: 261,
  /** Degrees. */
  lonSpan: 34,
  latSpan: 17,
  /** Of the picture of the slopes: as fine as the land has been measured, 126 m. */
  columns: 8192,
  rows: 4096,
  /** Of the surface. */
  meshColumns: 512,
  meshRows: 640,
  /** Metres. */
  heightStep: 2,
};
