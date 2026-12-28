/** Areas on a map, given by their corners. */

export type Line = readonly (readonly [x: number, z: number])[];

export function inPolygon(corners: Line, x: number, z: number): boolean {
  let isInside = false;
  corners.forEach(([x1, z1], k) => {
    const [x2, z2] = corners[(k + 1) % corners.length];
    if ((z1 > z) !== (z2 > z) && x < x1 + ((z - z1) / (z2 - z1)) * (x2 - x1)) isInside = !isInside;
  });
  return isInside;
}

/** To the nearest point of its edge. */
export function distanceToPolygon(corners: Line, x: number, z: number): number {
  return corners.reduce((nearest, [x1, z1], k) => {
    const [x2, z2] = corners[(k + 1) % corners.length];
    const [dx, dz] = [x2 - x1, z2 - z1];
    const share = Math.min(1, Math.max(0, ((x - x1) * dx + (z - z1) * dz) / (dx * dx + dz * dz || 1)));
    return Math.min(nearest, Math.hypot(x - x1 - dx * share, z - z1 - dz * share));
  }, Infinity);
}
