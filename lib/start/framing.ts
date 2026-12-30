/**
 * framing.ts
 *
 * Where the Earth stands on the screen while the site opens. The start picture
 * and the 3D camera both take it from here, so that the globe appears exactly
 * where the picture was.
 */

import { areaWithin } from '@/lib/phone/room';
import { EARTH_RADIUS } from '@/lib/space-scale';
import { skyNow } from './sky-now';

const rad = (degrees: number): number => (degrees * Math.PI) / 180;

export const GLOBE_FOV = 45; // degrees, top to bottom
/** The plain globe view: distance in scene units, pitch in radians. */
export const GLOBE_DISTANCE = 10.44;
export const GLOBE_PITCH = rad(-16.7);

/** The part of the window that the 3D canvas covers, in CSS pixels. */
export interface CanvasArea {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** What the navigation bar and the status bar take away from it. */
const NAVIGATION_BAR = 56;
const STATUS_BAR = 40;
export const globeArea = (width: number, height: number): CanvasArea =>
  ({ left: 0, top: NAVIGATION_BAR, width, height: height - NAVIGATION_BAR - STATUS_BAR });

/** On phones the canvas has the whole window; this much of it lies under the logo, and under the clock and the tabs. */
const PHONE_COVER = { top: 56, right: 0, bottom: 118, left: 0 };
export const phoneGlobeArea = (width: number, height: number): CanvasArea => areaWithin({ width, height }, PHONE_COVER);

/** The Earth's disc on the screen. */
interface Disc {
  x: number;
  y: number;
  radius: number;
}

/** Beside the headline on a wide screen, above it on a tall or narrow one. */
function welcomeDisc(width: number, height: number): Disc {
  const isStacked = width < height || width <= 760;
  return isStacked
    ? { x: width * 0.5, y: height * 0.3, radius: Math.min(width * 0.44, height * 0.25) }
    : { x: width * 0.7, y: height * 0.5, radius: Math.min(width * 0.25, height * 0.37) };
}

/** Distance of the image plane in pixels: what turns angles into pixels. */
export const focalLength = (canvasHeight: number): number => canvasHeight / 2 / Math.tan(rad(GLOBE_FOV / 2));

/** How far away the camera must be for the Earth's disc to have this radius. */
const distanceToShow = (radius: number, canvasHeight: number): number =>
  Math.hypot(EARTH_RADIUS, (EARTH_RADIUS * focalLength(canvasHeight)) / radius);

/** On phones the Earth takes as much room as it can get, however tall or wide that is. */
const PHONE_FILL = 0.44; // its radius, as a share of the shorter side
export const phoneGlobeDistance = ({ width, height }: CanvasArea): number => distanceToShow(Math.min(width, height) * PHONE_FILL, height);

export interface EarthFraming {
  distance: number;
  /** Pixels by which the Earth stands right of and below the canvas's centre. */
  shiftX: number;
  shiftY: number;
}

/**
 * @param welcomeShare 1 on the start page, 0 in the plain globe view, between them on the way
 * @param globeDistance where the camera is, or would be, in the globe view
 */
export function frameEarth(
  canvas: CanvasArea,
  screen: { width: number; height: number },
  welcomeShare: number,
  globeDistance: number,
): EarthFraming {
  if (welcomeShare === 0) return { distance: globeDistance, shiftX: 0, shiftY: 0 };
  const disc = welcomeDisc(screen.width, screen.height);
  const welcomeDistance = distanceToShow(disc.radius, canvas.height);
  return {
    distance: globeDistance * Math.pow(welcomeDistance / globeDistance, welcomeShare),
    shiftX: welcomeShare * (disc.x - canvas.left - canvas.width / 2),
    shiftY: welcomeShare * (disc.y - canvas.top - canvas.height / 2),
  };
}

// ─── Which side of the Earth ─────────────────────────────────

/** Up to here from the noon meridian, the visitor's own side is shown as it is. */
const SUNLIT_ENOUGH = rad(60);
/** At night the view turns towards the day, but the visitor's side stays in sight. */
const FARTHEST_TURN = rad(77);

/** An angle as -π to π. */
const wrap = (angle: number): number => angle - 2 * Math.PI * Math.round(angle / (2 * Math.PI));

/**
 * The camera's yaw over the visitor's side of the Earth. The time zone tells
 * roughly where that is, without asking for a location.
 * @param timezoneOffset minutes behind UTC, as Date gives it
 */
export function yawOver(date: Date, timezoneOffset: number): number {
  const { sun, earthTurn } = skyNow(date);
  const home = rad(-timezoneOffset / 4) + earthTurn;
  const toNoon = wrap(Math.atan2(-sun[2], sun[0]) - home);
  const turn = Math.sign(toNoon) * Math.min(Math.max(Math.abs(toNoon) - SUNLIT_ENOUGH, 0), FARTHEST_TURN);
  return Math.PI - (home + turn);
}

let firstYaw: number | null = null;

/** Fixed at the first call: the picture and the globe start seconds apart. */
export function startYaw(): number {
  const now = new Date();
  firstYaw ??= yawOver(now, now.getTimezoneOffset());
  return firstYaw;
}
