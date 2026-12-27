/**
 * ground-tiles.ts
 *
 * Which squares of a web map (Mercator, 256 pixels each) show the ground as
 * sharply as the screen can, seen from any height. Lengths are km, on axes that
 * turn with the Earth: x and z in the equator, y north.
 */

import * as THREE from 'three';
import { EARTH_RADIUS_KM } from '@/lib/space-scale';

export interface Tile { z: number; x: number; y: number }

export const TILE_PIXELS = 256;
export const [FIRST_ZOOM, LAST_ZOOM] = [3, 14];
const HIGHEST_GROUND_KM = 6;
const FAR_HAZE = 0.22;

export const tileKey = ({ z, x, y }: Tile): string => `${z}/${x}/${y}`;

/** Length of one side at its middle, km. */
export const tileKm = ({ z, y }: Tile): number => ((2 * Math.PI * EARTH_RADIUS_KM) / 2 ** z) * Math.cos(latitudeOf(y + 0.5, z));

/** Latitude of a line of the map: row 0 is its northern edge. */
export const latitudeOf = (row: number, z: number): number => Math.atan(Math.sinh(Math.PI * (1 - (2 * row) / 2 ** z)));
export const longitudeOf = (column: number, z: number): number => (column / 2 ** z) * 2 * Math.PI - Math.PI;

/** A place on the turning Earth; angles in radians. */
export function placeOnEarth(lat: number, lon: number, radius: number, out: THREE.Vector3): THREE.Vector3 {
  return out.set(radius * Math.cos(lat) * Math.cos(lon), radius * Math.sin(lat), -radius * Math.cos(lat) * Math.sin(lon));
}

export interface TileSphere { centre: THREE.Vector3; radius: number }
const spheres = new Map<string, TileSphere>();

/** A ball that holds the whole tile, on the unit sphere. */
export function sphereOf(tile: Tile): TileSphere {
  const key = tileKey(tile);
  let sphere = spheres.get(key);
  if (!sphere) {
    const { z, x, y } = tile;
    const centre = placeOnEarth(latitudeOf(y + 0.5, z), longitudeOf(x + 0.5, z), 1, new THREE.Vector3());
    const corner = new THREE.Vector3();
    let radius = 0;
    for (const [column, row] of [[x, y], [x + 1, y], [x, y + 1], [x + 1, y + 1]]) {
      radius = Math.max(radius, centre.distanceTo(placeOnEarth(latitudeOf(row, z), longitudeOf(column, z), 1, corner)));
    }
    sphere = { centre, radius };
    spheres.set(key, sphere);
  }
  return sphere;
}

export interface GroundView {
  /** The camera, km from the Earth's centre on axes that turn with the Earth. */
  eye: THREE.Vector3;
  /** Unit vector. */
  ahead: THREE.Vector3;
  /** Half the angle from corner to corner of the picture, rad. */
  halfAngle: number;
  /** Largest angle that one pixel of a map may fill, rad. */
  sharpness: number;
}

const toCentre = new THREE.Vector3();

export function chooseTiles({ eye, ahead, halfAngle, sharpness }: GroundView, lastZoom = LAST_ZOOM): Tile[] {
  const height = eye.length();
  const up = eye.clone().divideScalar(height);
  const altitude = Math.max(0.05, height - EARTH_RADIUS_KM);
  // Mountains can be seen a little farther than the horizon at sea level
  const horizon = Math.acos(Math.min(1, EARTH_RADIUS_KM / height)) + Math.acos(EARTH_RADIUS_KM / (EARTH_RADIUS_KM + HIGHEST_GROUND_KM));
  const chosen: Tile[] = [];

  const divide = ({ z, x, y }: Tile): void => {
    for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) visit({ z: z + 1, x: x * 2 + dx, y: y * 2 + dy });
  };
  const visit = (tile: Tile): void => {
    if (tile.z < FIRST_ZOOM) return divide(tile);
    const { centre, radius } = sphereOf(tile);
    const [angularRadius, radiusKm] = [2 * Math.asin(Math.min(1, radius / 2)), radius * EARTH_RADIUS_KM];
    if (up.angleTo(centre) - angularRadius > horizon) return;
    toCentre.copy(centre).multiplyScalar(EARTH_RADIUS_KM).sub(eye);
    const distance = toCentre.length();
    if (distance > radiusKm && ahead.angleTo(toCentre) - Math.asin(radiusKm / distance) > halfAngle) return;
    const nearest = Math.max(altitude, distance - radiusKm);
    const pixelKm = (radiusKm * Math.SQRT2) / TILE_PIXELS;
    // Far land is seen at a flat angle and through a lot of air
    const allowed = sharpness * (1 + FAR_HAZE * (nearest / altitude - 1));
    if (tile.z < lastZoom && pixelKm / nearest > allowed) divide(tile);
    else chosen.push(tile);
  };
  visit({ z: 0, x: 0, y: 0 });
  return chosen;
}

/** The tile of a coarser map that holds this one, and the part of it that this one covers. */
export function within({ z, x, y }: Tile, coarser: number): { tile: Tile; scale: number; left: number; top: number } {
  const steps = Math.max(0, z - coarser);
  const count = 2 ** steps;
  const tile = { z: z - steps, x: Math.floor(x / count), y: Math.floor(y / count) };
  return { tile, scale: 1 / count, left: x / count - tile.x, top: y / count - tile.y };
}
