/**
 * starlink-links.ts
 *
 * Estimates which Starlink satellites are talking to each other by laser.
 * SpaceX does not publish the network's live topology, but the hardware does
 * constrain it: each satellite aims at the next one ahead in its own plane and
 * at a close neighbour in an adjacent plane moving the same way. This finds
 * those neighbours from the satellites' real positions.
 */

/** Laser terminals fly on v1.5 and later, launched from September 2021. */
export const FIRST_LASER_NORAD_ID = 49131;
export const isStarlink = (name: string): boolean => name.startsWith('STARLINK');

const SAME_PLANE_COS = Math.cos((0.4 * Math.PI) / 180);
const NEXT_PLANE_COS = Math.cos((12 * Math.PI) / 180);
const PARALLEL_COS = Math.cos((15 * Math.PI) / 180);
const MAX_AHEAD = (30 * Math.PI) / 180;
const MIN_AHEAD = (0.2 * Math.PI) / 180;
const MAX_CROSS_KM = 1500;
const SAME_SHELL_KM = 12;

const PLANE_CELL = 0.01; // about 0.6 degrees of orbit-normal direction
const SPACE_CELL_KM = MAX_CROSS_KM / 2;

/** Buckets points in 3D so neighbours can be found without testing every pair. */
class Grid {
  private cells = new Map<number, number[]>();
  constructor(private size: number) {}

  private key = (i: number, j: number, k: number) => ((i + 512) * 1024 + (j + 512)) * 1024 + (k + 512);
  private cell = (c: number) => Math.floor(c / this.size);

  add(x: number, y: number, z: number, item: number): void {
    const key = this.key(this.cell(x), this.cell(y), this.cell(z));
    const items = this.cells.get(key);
    if (items) items.push(item);
    else this.cells.set(key, [item]);
  }

  forEachNear(x: number, y: number, z: number, reach: number, visit: (item: number) => void): void {
    const [ci, cj, ck] = [this.cell(x), this.cell(y), this.cell(z)];
    for (let i = ci - reach; i <= ci + reach; i++)
      for (let j = cj - reach; j <= cj + reach; j++)
        for (let k = ck - reach; k <= ck + reach; k++)
          this.cells.get(this.key(i, j, k))?.forEach(visit);
  }
}

/**
 * @param positions km, 4 values per satellite (x, y, z, valid)
 * @param velocities km/s, 4 values per satellite
 * @param members indices of the laser-equipped Starlinks
 * @returns index pairs [a0, b0, a1, b1, ...], each link once
 */
export function findLaserLinks(positions: Float32Array, velocities: Float32Array, members: Uint32Array): Uint32Array {
  const normals = new Float32Array(positions.length);
  const radii = new Float32Array(positions.length / 4);
  const planes = new Grid(PLANE_CELL);
  const space = new Grid(SPACE_CELL_KM);

  for (const s of members) {
    const o = s * 4;
    if (positions[o + 3] === 0) continue;
    const [x, y, z] = [positions[o], positions[o + 1], positions[o + 2]];
    const [vx, vy, vz] = [velocities[o], velocities[o + 1], velocities[o + 2]];
    const nx = y * vz - z * vy;
    const ny = z * vx - x * vz;
    const nz = x * vy - y * vx;
    const n = Math.hypot(nx, ny, nz);
    normals.set([nx / n, ny / n, nz / n], o);
    radii[s] = Math.hypot(x, y, z);
    planes.add(nx / n, ny / n, nz / n, s);
    space.add(x, y, z, s);
  }

  const dot = (a: Float32Array, i: number, b: Float32Array, j: number) =>
    a[i] * b[j] + a[i + 1] * b[j + 1] + a[i + 2] * b[j + 2];
  const links: number[] = [];
  const seen = new Set<number>();
  const addLink = (a: number, b: number) => {
    const key = Math.min(a, b) * 65536 + Math.max(a, b);
    if (seen.has(key)) return;
    seen.add(key);
    links.push(a, b);
  };

  for (const s of members) {
    if (radii[s] === 0) continue;
    const o = s * 4;
    const sameShell = (t: number) => t !== s && Math.abs(radii[t] - radii[s]) < SAME_SHELL_KM;

    // The next satellite ahead in the same orbital plane
    let ahead = -1;
    let smallestAngle = MAX_AHEAD;
    planes.forEachNear(normals[o], normals[o + 1], normals[o + 2], 1, t => {
      const p = t * 4;
      if (!sameShell(t) || dot(normals, o, normals, p) < SAME_PLANE_COS) return;
      const cos = dot(positions, o, positions, p) / (radii[s] * radii[t]);
      const angle = Math.acos(Math.min(1, cos));
      const isInFront = dot(positions, p, velocities, o) > 0;
      if (isInFront && angle > MIN_AHEAD && angle < smallestAngle) {
        smallestAngle = angle;
        ahead = t;
      }
    });
    if (ahead >= 0) addLink(s, ahead);

    // The closest satellite travelling alongside in a neighbouring plane
    let beside = -1;
    let smallestDistance = MAX_CROSS_KM;
    const speed = Math.hypot(velocities[o], velocities[o + 1], velocities[o + 2]);
    space.forEachNear(positions[o], positions[o + 1], positions[o + 2], 2, t => {
      const p = t * 4;
      if (!sameShell(t)) return;
      const planeCos = dot(normals, o, normals, p);
      if (planeCos > SAME_PLANE_COS || planeCos < NEXT_PLANE_COS) return;
      const otherSpeed = Math.hypot(velocities[p], velocities[p + 1], velocities[p + 2]);
      if (dot(velocities, o, velocities, p) < PARALLEL_COS * speed * otherSpeed) return;
      const distance = Math.hypot(
        positions[o] - positions[p], positions[o + 1] - positions[p + 1], positions[o + 2] - positions[p + 2],
      );
      if (distance < smallestDistance) {
        smallestDistance = distance;
        beside = t;
      }
    });
    if (beside >= 0) addLink(s, beside);
  }
  return Uint32Array.from(links);
}
