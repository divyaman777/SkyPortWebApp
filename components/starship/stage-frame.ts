/**
 * What the parts of the picture read during a frame, worked out once from the
 * shot. Rockets are drawn in metres around a point close to them: numbers on
 * the graphics card are too coarse to place a flap from a thousand km away.
 */

import * as THREE from 'three';
import { eciToSceneAxes, moonPosition } from '@/lib/frames';
import { SolarSystemFromEarth } from '@/lib/ride/axes';
import type { Shot as RideShot } from '@/lib/ride/director';
import { latchFrameDate, setSimTimeOverride } from '@/lib/sim-clock';
import { EARTH_RADIUS_KM, UNITS_PER_KM } from '@/lib/space-scale';
import type { Shot } from '@/lib/starship/director';
import type { PadOnGlobe } from '@/lib/starship/globe';
import type { Reach } from '@/lib/vr/optics';
import { earthCamera, releaseFrame, rideFrame, spaceCamera } from '../ride/ride-frame';
import { frameState } from '../scene/frame-state';
import { siteFrame } from '../sites/site-frame';
import { solarFrame } from '../solar/solar-frame';

/** Metres; pad axes. */
export const stageCamera = new THREE.PerspectiveCamera();

export const stageFrame = {
  shot: null as Shot | null,
  /** The place on pad axes that is the middle of the drawing. */
  origin: new THREE.Vector3(),
  /** Share of the picture's height by which everything is moved up, to make room for words. */
  rise: 0,
  /** Seconds that flames and smoke move by, even while the film stands still. */
  seconds: 0,
};

/** Where the pad stands in the drawing of its site, metres; known once that has loaded. */
export const padInSite = new THREE.Vector3();

const [turnToSpace, earthTurn] = [new THREE.Quaternion(), new THREE.Quaternion()];
let sky: { minute: number; system: SolarSystemFromEarth } | null = null;

/** The planets hardly move: worked out anew for every minute of the flight. */
function skyAt(date: Date): SolarSystemFromEarth {
  const minute = Math.floor(date.getTime() / 60_000);
  if (sky?.minute !== minute) sky = { minute, system: new SolarSystemFromEarth(date) };
  return sky.system;
}

function setLens(camera: THREE.PerspectiveCamera, fov: number, aspect: number, near: number, far: number): void {
  Object.assign(camera, { fov, aspect, near, far });
  if (stageFrame.rise !== 0) camera.setViewOffset(aspect, 1, 0, stageFrame.rise, aspect, 1);
  else camera.clearViewOffset();
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
}

/** Around the Earth in 14 seconds: sharp land would be thousands of downloads that nobody could tell apart. */
const RUSHING = { from: 100, landSoftness: 6 }; // mission seconds in each film second
export const landSoftnessOf = ({ take }: Shot): number => (take.rate > RUSHING.from ? RUSHING.landSoftness : 1);

/** From orbit the land in the dark comes into view long before the Sun sets for the ship. */
const NIGHT_IN_SIGHT = 0.36; // sine of the Sun's height
export const seesNight = ({ eye, sun }: Pick<RideShot, 'eye' | 'sun'>): boolean => eye.dot(sun) / eye.length() < NIGHT_IN_SIGHT;

/** What the ride's drawing of the Earth wants to know; it calls the time after launch its first act. */
export const asRideShot = (shot: Shot, globe: PadOnGlobe, landSoftness = 1): RideShot => ({
  time: 0, act: 'launch', date: shot.date, fov: shot.fov,
  eye: globe.toEarth(shot.eye, shot.padTurn),
  turn: shot.padTurn.clone().multiply(shot.turn),
  sun: shot.sun.clone().applyQuaternion(shot.padTurn),
  station: null, cupola: null, nebula: null, moonSide: 1,
  landSoftness,
});

/** Metres above the ground up to which the shadows are drawn around the rocket. */
const SHADOWS_FOLLOW = 280;
/** Between the towers of the two pads. */
const TOWERS = { middle: new THREE.Vector3(183, 60, 30), distance: 380 };

/** From the side, as this rocket is seen, a bank of clouds is flat sooner than from right above it. */
const CLOUDS_COME = { from: 7, to: 30 }; // km

/**
 * @param height of the picture in CSS pixels
 * @param nearest metres from the camera to the first thing that may stand there; left out: worked out from the subject, which it looks at
 */
export function applyShot(shot: Shot, globe: PadOnGlobe, aspect: number, height: number, landSoftness = 1, nearest?: number): void {
  stageFrame.shot = shot;
  setSimTimeOverride(shot.date);
  latchFrameDate();

  const outside = asRideShot(shot, globe, landSoftness);
  const altitudeKm = outside.eye.length() - EARTH_RADIUS_KM;
  Object.assign(rideFrame, { shot: outside, altitudeKm, moonDistanceKm: 380_000, isEarthNear: true, isMoonInFront: false, evenSea: 1, cloudsCome: CLOUDS_COME, seesNight: seesNight(outside) });
  frameState.sunDirection.copy(outside.sun);
  frameState.moonlight.set(...eciToSceneAxes(moonPosition(shot.date))).normalize();
  const fullness = (1 - frameState.moonlight.dot(frameState.sunDirection)) / 2;
  frameState.moonlight.multiplyScalar(fullness ** 3);
  frameState.atmosphereThickness = 1;

  const system = skyAt(shot.date);
  solarFrame.days = system.days;
  solarFrame.eye = system.toSun(outside.eye);
  solarFrame.unitsPerKm = 1 / 20_000;
  solarFrame.pixelsPerTangent = height / 2 / Math.tan(THREE.MathUtils.degToRad(shot.fov / 2));
  spaceCamera.quaternion.copy(turnToSpace.copy(system.turn).multiply(earthTurn.copy(outside.turn)));
  setLens(spaceCamera, shot.fov, aspect, 0.03, 1e7);

  earthCamera.position.copy(outside.eye).multiplyScalar(UNITS_PER_KM);
  earthCamera.quaternion.copy(outside.turn);
  const altitude = Math.max(0.6, altitudeKm) * UNITS_PER_KM;
  setLens(earthCamera, shot.fov, aspect, altitude * 0.1, altitude + 60);

  // On its site the drawing stands still; elsewhere it goes along with what is looked at
  if (shot.isOnSite) stageFrame.origin.copy(padInSite).negate();
  else stageFrame.origin.copy(shot.target);
  stageCamera.position.copy(shot.eye).sub(stageFrame.origin);
  stageCamera.quaternion.copy(shot.turn);
  const distance = shot.eye.distanceTo(shot.target);
  setLens(stageCamera, shot.fov, aspect, nearest ?? THREE.MathUtils.clamp(distance * 0.02, 0.3, 60), shot.isOnSite ? 300_000 : distance + 4000);
  if (!shot.isOnSite) return;
  // Far above the ground the rocket's own shadow has melted away; the tower's must not be cut off
  if (shot.target.y > SHADOWS_FOLLOW) siteFrame.target.copy(TOWERS.middle);
  else siteFrame.target.copy(shot.target);
  siteFrame.target.sub(stageFrame.origin);
  siteFrame.distance = shot.target.y > SHADOWS_FOLLOW ? TOWERS.distance : THREE.MathUtils.clamp(distance, 110, 420);
}

/** Lets the cameras see what one eye sees, after `applyShot`. @param aside metres from the middle between the eyes */
export function lookWithEye({ left, right, up, down }: Reach, aside: number): void {
  const { shot, origin } = stageFrame;
  if (!shot) return;
  // Next to the distance of the Earth and the stars the way between two eyes is nothing
  stageCamera.position.set(aside, 0, 0).applyQuaternion(shot.turn).add(shot.eye).sub(origin);
  for (const camera of [spaceCamera, earthCamera, stageCamera]) {
    const { near, far } = camera;
    camera.projectionMatrix.makePerspective(-left * near, right * near, up * near, -down * near, near, far);
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    camera.updateMatrixWorld();
  }
}

export function leaveStage(): void {
  releaseFrame();
  Object.assign(stageFrame, { shot: null, rise: 0 });
  [spaceCamera, earthCamera, stageCamera].forEach(camera => camera.clearViewOffset());
}
