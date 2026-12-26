/**
 * sky-now.ts
 *
 * Where the Sun and Moon are, and how far the Earth has turned, from the
 * low-precision formulas of the Astronomical Almanac. The scene uses exact
 * positions (lib/frames.ts), but those need a library that is too large to wait
 * for on the start page. Tests hold the two together.
 */

import type { Vec3 } from '@/lib/frames';

export interface SkyNow {
  /** Unit vector to the Sun, scene axes. */
  sun: Vec3;
  /** Unit vector to the Moon, scene axes. */
  moon: Vec3;
  /** Sidereal time at Greenwich: the Earth's turn about its axis, radians. */
  earthTurn: number;
}

const DAY_MS = 86400000;
const J2000_MS = Date.UTC(2000, 0, 1, 12);
const rad = (degrees: number): number => (degrees * Math.PI) / 180;
const sin = (degrees: number): number => Math.sin(rad(degrees));

/** From the ecliptic (degrees, of date) to scene axes: x to the equinox, y north, -z along ECI y. */
function toSceneAxes(longitude: number, latitude: number, obliquity: number): Vec3 {
  const [l, b, e] = [rad(longitude), rad(latitude), rad(obliquity)];
  const x = Math.cos(b) * Math.cos(l);
  const y = Math.cos(b) * Math.sin(l);
  const z = Math.sin(b);
  return [x, y * Math.sin(e) + z * Math.cos(e), -(y * Math.cos(e) - z * Math.sin(e))];
}

function sunLongitude(days: number): number {
  const anomaly = 357.528 + 0.9856003 * days;
  return 280.46 + 0.9856474 * days + 1.915 * sin(anomaly) + 0.02 * sin(2 * anomaly);
}

function moonLongitude(centuries: number): number {
  return 218.32 + 481267.881 * centuries
    + 6.29 * sin(135.0 + 477198.87 * centuries)
    - 1.27 * sin(259.3 - 413335.36 * centuries)
    + 0.66 * sin(235.7 + 890534.22 * centuries)
    + 0.21 * sin(269.9 + 954397.74 * centuries)
    - 0.19 * sin(357.5 + 35999.05 * centuries)
    - 0.11 * sin(186.5 + 966404.03 * centuries);
}

function moonLatitude(centuries: number): number {
  return 5.13 * sin(93.3 + 483202.02 * centuries)
    + 0.28 * sin(228.2 + 960400.89 * centuries)
    - 0.28 * sin(318.3 + 6003.15 * centuries)
    - 0.17 * sin(217.6 - 407332.21 * centuries);
}

export function skyNow(date: Date): SkyNow {
  const days = (date.getTime() - J2000_MS) / DAY_MS;
  const centuries = days / 36525;
  const obliquity = 23.439 - 0.0000004 * days;
  return {
    sun: toSceneAxes(sunLongitude(days), 0, obliquity),
    moon: toSceneAxes(moonLongitude(centuries), moonLatitude(centuries), obliquity),
    earthTurn: rad((280.46062 + 360.98564737 * days) % 360),
  };
}
