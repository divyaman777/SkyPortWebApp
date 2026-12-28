/**
 * What the parts of the ride's picture read during a frame, worked out once from
 * the shot. The ride is drawn in layers, each with its own unit and camera,
 * because no single one can hold both a bolt on the Cupola and Saturn.
 */

import * as THREE from 'three';
import { eciToSceneAxes, moonPosition } from '@/lib/frames';
import { latchFrameDate, setSimTimeOverride } from '@/lib/sim-clock';
import { EARTH_RADIUS_KM, MOON_RADIUS_KM, UNITS_PER_KM } from '@/lib/space-scale';
import type { Director, Shot } from '@/lib/ride/director';
import { getDeepSkyObject, photoHalfSize } from '@/lib/solar/deep-sky';
import { NEBULA_ID } from '@/lib/ride/director';
import { frameState } from '../scene/frame-state';
import { flight } from '../solar/deep-sky-3d/flight';
import { solarFrame } from '../solar/solar-frame';
import { telescope } from '../solar/telescope';

const newCamera = () => {
  const camera = new THREE.PerspectiveCamera();
  camera.matrixAutoUpdate = true;
  return camera;
};

/** Axes of the solar system, at the origin. */
export const spaceCamera = newCamera();
/** Earth's scene axes, Earth radius 2, from its centre. */
export const earthCamera = newCamera();
/** Earth's scene axes, metres from the middle of the space station. */
export const stationCamera = newCamera();
/** The station's own axes, metres from the round window of the Cupola. */
export const cupolaCamera = newCamera();

/** The clouds are too coarse to be flown through: between these heights, km, they come into view. */
export const CLOUDS_COME = { from: 16, to: 95 };

export const rideFrame = {
  shot: null as Shot | null,
  altitudeKm: 0,
  /** From the Moon's surface. */
  moonDistanceKm: Infinity,
  /** Drawn by the detailed Earth, or only a dot among the worlds. */
  isEarthNear: true,
  /** The Earth stands behind the Moon and must be drawn first. */
  isMoonInFront: false,
  /** The photographed ground gets lamps and moonlight where the Sun is down. */
  seesNight: false,
  cloudsCome: CLOUDS_COME,
  /** 1 = the open sea is one even blue: the photos show it as a patchwork of different days. */
  evenSea: 0,
};

const EARTH_IS_A_DOT_FROM_KM = 4e6;
const spaceTurn = new THREE.Quaternion();
const moonDirection = new THREE.Vector3();

function setLens(camera: THREE.PerspectiveCamera, fov: number, aspect: number, near: number, far: number): void {
  Object.assign(camera, { fov, aspect, near, far });
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
}

/** @param height of the picture in CSS pixels */
export function applyShot(shot: Shot, { stage }: Director, aspect: number, height: number): void {
  const { eye, turn, fov, date } = shot;
  rideFrame.shot = shot;
  setSimTimeOverride(date);
  latchFrameDate();

  const fromEarth = eye.length();
  const fromMoon = eye.distanceTo(stage.moon);
  const fromSaturn = eye.distanceTo(stage.saturn);
  rideFrame.altitudeKm = fromEarth - EARTH_RADIUS_KM;
  rideFrame.moonDistanceKm = fromMoon - MOON_RADIUS_KM;
  rideFrame.isEarthNear = fromEarth < EARTH_IS_A_DOT_FROM_KM;
  rideFrame.isMoonInFront = fromMoon < fromEarth;

  frameState.sunDirection.copy(shot.sun);
  frameState.moonlight.copy(moonDirection.set(...eciToSceneAxes(moonPosition(date))).normalize());
  const fullness = (1 - frameState.moonlight.dot(frameState.sunDirection)) / 2;
  frameState.moonlight.multiplyScalar(fullness ** 3);
  frameState.atmosphereThickness = 1;

  // One unit is the way to the surface of the nearest world
  const nearest = Math.max(20, Math.min(fromMoon - MOON_RADIUS_KM, fromSaturn, Math.max(20_000, fromEarth)));
  solarFrame.days = stage.sky.days;
  solarFrame.eye = stage.sky.toSun(eye);
  solarFrame.unitsPerKm = 1 / nearest;
  solarFrame.pixelsPerTangent = height / 2 / Math.tan(THREE.MathUtils.degToRad(fov / 2));
  spaceTurn.copy(stage.sky.turn).multiply(turn);
  spaceCamera.quaternion.copy(spaceTurn);
  setLens(spaceCamera, fov, aspect, 0.03, 1e7);

  earthCamera.position.copy(eye).multiplyScalar(UNITS_PER_KM);
  earthCamera.quaternion.copy(turn);
  const altitude = Math.max(1, rideFrame.altitudeKm) * UNITS_PER_KM;
  setLens(earthCamera, fov, aspect, altitude * 0.12, altitude + 60);

  if (shot.station) {
    stationCamera.position.copy(eye).sub(shot.station.centre).multiplyScalar(1000);
    stationCamera.quaternion.copy(turn);
    const distance = stationCamera.position.length();
    // Inside the Cupola the model's own one must not be in the way
    setLens(stationCamera, fov, aspect, shot.cupola ? 3.3 : Math.max(0.5, distance * 0.02), distance + 400);
  }

  if (shot.station && shot.cupola) {
    cupolaCamera.position.copy(shot.cupola);
    cupolaCamera.quaternion.copy(shot.station.axes).invert().multiply(turn);
    setLens(cupolaCamera, fov, aspect, 0.03, 40);
  }

  const { nebula } = shot;
  telescope.away = nebula?.share ?? 0;
  flight.share = nebula ? 1 : 0;
  flight.earthDistance = 1 / photoHalfSize(getDeepSkyObject(NEBULA_ID)!)[0];
  if (nebula) {
    flight.distance = nebula.distance;
    flight.axes.copy(stage.sky.turn).multiply(stage.nebulaAxes);
    flight.centre.set(0, 0, -nebula.distance).applyQuaternion(nebula.orbit).applyQuaternion(flight.axes);
  }
}

/** Gives the clock and the shared state back to the other worlds. */
export function releaseFrame(): void {
  setSimTimeOverride(null);
  Object.assign(rideFrame, { shot: null, seesNight: false, evenSea: 0, cloudsCome: CLOUDS_COME });
  telescope.away = 0;
  flight.share = 0;
}
