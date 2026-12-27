'use client';

/** Circles what is in focus, close to the real ground but never below it. */

import { useEffect, useLayoutEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { listenForOrbitGestures } from '@/lib/orbit-gestures';
import type { SunPlace } from '@/lib/sites/daylight';
import { getView } from '@/lib/view-store';
import { hiddenShare, keepOutside, type Obstacle } from './obstacles';
import { siteFrame } from './site-frame';
import type { Framing } from './stage';

const EYE_HEIGHT = 1.7;
const FILL = 0.66; // share of the view's half height that the framed thing takes
const [LOWEST, STEEPEST] = [-0.35, 1.5];
const TURN_PER_PIXEL = 0.005;
const EASE_PER_SECOND = 9;
const STEEPEST_ARRIVAL = 1.2;
const [CLEARANCE_M, CLEARANCE_SHARE] = [3, 0.1]; // over the hills in between; less for something small
const DESCENT_SECONDS = 3.2;
const SHOULDER = 0.75;
const FAR_SHOULDER = 1.3; // where something stands in the way of the usual views

interface Pose { azimuth: number; elevation: number; distance: number; target: THREE.Vector3 }
interface Flight { from: Pose; seconds: number; elapsed: number; lift: number }

const copyPose = (pose: Pose): Pose => ({ ...pose, target: pose.target.clone() });
const ease = (k: number) => (k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2);
const shortestTurn = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));

interface SiteCameraProps {
  framing: Framing;
  /** Rises when the camera should fly to the framing (again); comes with it, so that it never flies to the last one. */
  flightNumber: number;
  sun: SunPlace;
  heightAt: (east: number, north: number) => number;
  /** Height of what one stands on: the ground, or a roof. */
  topAt?: (east: number, north: number) => number;
  /** What may stand in the way of the view on arrival. */
  obstacles?: readonly Obstacle[];
  /** Width of the ground. */
  size: number;
  /** As close as one can get, metres. */
  nearest?: number;
}

export function SiteCamera({ framing, flightNumber, sun, heightAt, topAt = heightAt, obstacles = [], size, nearest = 6 }: SiteCameraProps) {
  const { camera, gl, size: screen } = useThree();
  const pose = useRef<Pose>({ azimuth: 0, elevation: 1.2, distance: size * 0.3, target: framing.target.clone() });
  const goal = useRef<Pose>(copyPose(pose.current));
  const flight = useRef<Flight | null>(null);
  const shownFlight = useRef<number | null>(null);
  /** The view on arrival can be wider than zooming out allows. */
  const widest = useRef(0);
  const lift = useRef(0);

  /** High enough to see over the hills in between. */
  const clearElevation = (azimuth: number, distance: number): number => {
    const { target, elevation: lowest, radius } = framing;
    const clearance = Math.min(CLEARANCE_M, radius * CLEARANCE_SHARE);
    const isHidden = (elevation: number) => {
      for (let along = radius; along <= distance; along += distance / 24) {
        const level = Math.cos(elevation) * along;
        const ground = heightAt(target.x + Math.sin(azimuth) * level, -(target.z - Math.cos(azimuth) * level));
        if (ground + clearance > target.y + Math.sin(elevation) * along) return true;
      }
      return false;
    };
    let elevation = lowest;
    while (elevation < STEEPEST_ARRIVAL && isHidden(elevation)) elevation += 0.04;
    return elevation;
  };

  const startFlight = () => {
    const lens = camera as THREE.PerspectiveCamera;
    const halfHeight = Math.tan(THREE.MathUtils.degToRad(lens.fov / 2)) * Math.min(1, lens.aspect);
    const isArrival = shownFlight.current === null;
    // With the Sun over one shoulder, so that shadows model the shape: the one nearer the north-south
    // line, because most launch pads have their boosters and towers set out across it
    const sunward = THREE.MathUtils.degToRad(sun.azimuth);
    const alongMeridian = (angle: number) => Math.abs(Math.cos(angle));
    const shoulders = [SHOULDER, FAR_SHOULDER].flatMap(turn =>
      [sunward + turn, sunward - turn].sort((a, b) => alongMeridian(b) - alongMeridian(a)));
    const distance = framing.radius / (halfHeight * FILL);
    const hiddenFrom = (azimuth: number) => {
      const elevation = clearElevation(azimuth, distance);
      const [level, up] = [Math.cos(elevation) * distance, Math.sin(elevation) * distance];
      const eye = new THREE.Vector3(Math.sin(azimuth) * level, up, -Math.cos(azimuth) * level).add(framing.target);
      return hiddenShare(framing.target, framing.radius, eye, obstacles);
    };
    const wanted = shoulders.reduce((best, azimuth) => (hiddenFrom(azimuth) < hiddenFrom(best) ? azimuth : best));
    widest.current = distance;
    const from = pose.current;
    if (isArrival) from.azimuth = wanted + 0.9;
    goal.current = {
      azimuth: from.azimuth + shortestTurn(wanted - from.azimuth),
      elevation: clearElevation(wanted, distance),
      distance,
      target: framing.target.clone(),
    };
    const apart = from.target.distanceTo(framing.target);
    const seconds = getView().reducedMotion ? 0 : isArrival ? DESCENT_SECONDS : THREE.MathUtils.clamp(apart / 900, 1.2, 3.4);
    flight.current = { from: copyPose(from), seconds, elapsed: 0, lift: isArrival ? 0 : apart * 0.32 };
  };

  // Closing the panel makes an upright screen taller: step back, so that the same things stay in view
  const shownShare = useRef(1);
  useLayoutEffect(() => {
    const share = Math.min(1, screen.width / screen.height);
    const factor = shownShare.current / share;
    shownShare.current = share;
    if (shownFlight.current === null || factor === 1) return;
    for (const { current } of [pose, goal]) current.distance *= factor;
    if (flight.current) flight.current.from.distance *= factor;
    widest.current *= factor;
  }, [screen.width, screen.height]);

  useEffect(() => listenForOrbitGestures(gl.domElement, {
    turn(dx, dy) {
      goal.current.azimuth += dx * TURN_PER_PIXEL;
      goal.current.elevation = THREE.MathUtils.clamp(goal.current.elevation + dy * TURN_PER_PIXEL, LOWEST, STEEPEST);
    },
    zoom(factor) {
      goal.current.distance = THREE.MathUtils.clamp(goal.current.distance * factor, nearest, Math.max(size * 0.42, widest.current));
    },
    shift(dx, dy) {
      // The ground follows the fingers
      const { azimuth, distance, target } = goal.current;
      const metres = (distance * 1.2) / gl.domElement.clientHeight;
      const [sin, cos] = [Math.sin(azimuth), Math.cos(azimuth)];
      const reach = size * 0.45;
      target.x = THREE.MathUtils.clamp(target.x + (dx * cos - dy * sin) * metres, -reach, reach);
      target.z = THREE.MathUtils.clamp(target.z + (dx * sin + dy * cos) * metres, -reach, reach);
      target.y = Math.max(heightAt(target.x, -target.z) + 2, target.y);
    },
  }), [gl, size, heightAt, nearest]);

  useFrame((_, delta) => {
    const step = Math.min(delta, 0.1);
    if (flightNumber !== shownFlight.current) {
      startFlight();
      shownFlight.current = flightNumber;
    }
    const [now, wanted, flying] = [pose.current, goal.current, flight.current];
    if (flying) {
      flying.elapsed += step;
      const k = flying.seconds === 0 ? 1 : ease(Math.min(1, flying.elapsed / flying.seconds));
      now.azimuth = THREE.MathUtils.lerp(flying.from.azimuth, wanted.azimuth, k);
      now.elevation = THREE.MathUtils.lerp(flying.from.elevation, wanted.elevation, k);
      now.distance = Math.exp(THREE.MathUtils.lerp(Math.log(flying.from.distance), Math.log(wanted.distance), k)) + flying.lift * 4 * k * (1 - k);
      now.target.lerpVectors(flying.from.target, wanted.target, k);
      if (k >= 1) flight.current = null;
    } else {
      const k = getView().reducedMotion ? 1 : 1 - Math.exp(-EASE_PER_SECOND * step);
      now.azimuth = THREE.MathUtils.lerp(now.azimuth, wanted.azimuth, k);
      now.elevation = THREE.MathUtils.lerp(now.elevation, wanted.elevation, k);
      now.distance = Math.exp(THREE.MathUtils.lerp(Math.log(now.distance), Math.log(wanted.distance), k));
      now.target.lerp(wanted.target, k);
    }

    const { azimuth, elevation, distance, target } = now;
    const level = Math.cos(elevation) * distance;
    camera.position.set(target.x + Math.sin(azimuth) * level, target.y + Math.sin(elevation) * distance, target.z - Math.cos(azimuth) * level);
    keepOutside(camera.position);
    const [east, north] = [camera.position.x, -camera.position.z];
    // Over a building's edge the camera rises quickly, but does not jump
    const missing = Math.max(0, topAt(east, north) + EYE_HEIGHT - camera.position.y);
    lift.current = THREE.MathUtils.damp(lift.current, missing, EASE_PER_SECOND, step);
    camera.position.y = Math.max(camera.position.y + lift.current, heightAt(east, north) + EYE_HEIGHT);
    camera.lookAt(target);
    const lens = camera as THREE.PerspectiveCamera;
    lens.near = Math.max(0.2, distance * 0.004);
    lens.far = 300_000;
    lens.updateProjectionMatrix();
    camera.updateMatrixWorld();
    siteFrame.target.copy(target);
    siteFrame.distance = distance;
    siteFrame.heading = azimuth + Math.PI;
  }, -100);

  return null;
}
