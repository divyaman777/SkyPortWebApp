/**
 * frames.ts
 *
 * Coordinate frames and lighting geometry, all in kilometres.
 *
 * The app's inertial frame ("ECI" here) is the true equator OF DATE, which is
 * what SGP4 outputs and what sidereal time rotates the Earth against. Star
 * catalogues, astronomy-engine and JPL Horizons use J2000 axes, which have
 * drifted ~0.36 degrees away since the year 2000, so they pass through
 * j2000ToEci() first.
 */

import * as Astronomy from 'astronomy-engine';

export type Vec3 = [number, number, number];

export interface StateVector {
  r: Vec3; // km
  v: Vec3; // km/s
}

const AU_KM = 149597870.7;
const EARTH_EQUATORIAL_RADIUS_KM = 6378.137;
const SUN_RADIUS_KM = 695700;

export const dot = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const length = (a: Vec3): number => Math.hypot(a[0], a[1], a[2]);

// ─── J2000 → equator of date ─────────────────────────────────

/** Row-major 3x3 rotation. */
export type Matrix3x3 = readonly [Vec3, Vec3, Vec3];

const PRECESSION_CACHE_MS = 6 * 3600000; // it changes by ~0.03 arcsec in 6 h
let precessionCache: { key: number; matrix: Matrix3x3 } | null = null;

export function precessionMatrix(date: Date): Matrix3x3 {
  const key = Math.round(date.getTime() / PRECESSION_CACHE_MS);
  if (precessionCache?.key !== key) {
    const rotation = Astronomy.Rotation_EQJ_EQD(date);
    const time = Astronomy.MakeTime(date);
    const column = (x: number, y: number, z: number) =>
      Astronomy.RotateVector(rotation, new Astronomy.Vector(x, y, z, time));
    const [cx, cy, cz] = [column(1, 0, 0), column(0, 1, 0), column(0, 0, 1)];
    precessionCache = {
      key,
      matrix: [
        [cx.x, cy.x, cz.x],
        [cx.y, cy.y, cz.y],
        [cx.z, cy.z, cz.z],
      ],
    };
  }
  return precessionCache.matrix;
}

export function j2000ToEci(v: Vec3, date: Date): Vec3 {
  const m = precessionMatrix(date);
  return [dot(m[0], v), dot(m[1], v), dot(m[2], v)];
}

/** The other way round: the turned matrix undoes the turn. */
export function eciToJ2000(v: Vec3, date: Date): Vec3 {
  const m = precessionMatrix(date);
  return [0, 1, 2].map(k => m[0][k] * v[0] + m[1][k] * v[1] + m[2][k] * v[2]) as Vec3;
}

// ─── Scene axes ──────────────────────────────────────────────

/** ECI → Three.js axes: ECI z (north) is up, and ECI y points to -z. */
export const eciToSceneAxes = (v: Vec3): Vec3 => [v[0], v[2], -v[1]];

// ─── Sun and shadow ──────────────────────────────────────────

const bodyVector = (body: Astronomy.Body, date: Date): Vec3 => {
  const v = Astronomy.GeoVector(body, date, true);
  return j2000ToEci([v.x * AU_KM, v.y * AU_KM, v.z * AU_KM], date);
};

export const sunPosition = (date: Date): Vec3 => bodyVector(Astronomy.Body.Sun, date);
export const moonPosition = (date: Date): Vec3 => bodyVector(Astronomy.Body.Moon, date);

/** The Moon's north pole and its Earth-facing (0 deg) meridian, per the IAU. */
export function moonAxes(date: Date): { pole: Vec3; primeMeridian: Vec3 } {
  const axis = Astronomy.RotationAxis(Astronomy.Body.Moon, date);
  const pole: Vec3 = [axis.north.x, axis.north.y, axis.north.z];
  const ra = axis.ra * (Math.PI / 12);
  const spin = axis.spin * (Math.PI / 180);
  // Spin is measured from the ascending node of the Moon's equator
  const node: Vec3 = [-Math.sin(ra), Math.cos(ra), 0];
  const ahead: Vec3 = [
    pole[1] * node[2] - pole[2] * node[1],
    pole[2] * node[0] - pole[0] * node[2],
    pole[0] * node[1] - pole[1] * node[0],
  ];
  const primeMeridian = node.map((c, i) => c * Math.cos(spin) + ahead[i] * Math.sin(spin)) as Vec3;
  return { pole: j2000ToEci(pole, date), primeMeridian: j2000ToEci(primeMeridian, date) };
}

/**
 * How much of the Sun's disc is visible past the Earth from a point in space:
 * 1 = full sunlight, 0 = umbra, in between = penumbra. Treats both as discs
 * on the observer's sky (Montenbruck & Gill, "Satellite Orbits", 3.4.2).
 */
export function sunlitFraction(position: Vec3, sun: Vec3): number {
  const toSun: Vec3 = [sun[0] - position[0], sun[1] - position[1], sun[2] - position[2]];
  const sunDistance = length(toSun);
  const earthDistance = length(position);
  if (earthDistance <= EARTH_EQUATORIAL_RADIUS_KM) return dot(position, sun) > 0 ? 1 : 0;

  const a = Math.asin(SUN_RADIUS_KM / sunDistance);
  const b = Math.asin(EARTH_EQUATORIAL_RADIUS_KM / earthDistance);
  const cosSeparation = -dot(position, toSun) / (earthDistance * sunDistance);
  const c = Math.acos(Math.max(-1, Math.min(1, cosSeparation)));

  if (c >= a + b) return 1;
  if (c <= b - a) return 0;
  if (c <= a - b) return 1 - (b * b) / (a * a); // Earth inside the Sun's disc

  const x = (c * c + a * a - b * b) / (2 * c);
  const y = Math.sqrt(Math.max(0, a * a - x * x));
  const covered = a * a * Math.acos(x / a) + b * b * Math.acos((c - x) / b) - c * y;
  return 1 - covered / (Math.PI * a * a);
}
