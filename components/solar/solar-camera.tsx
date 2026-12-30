'use client';

/** Circles the chosen world, flies from one to the next, and turns to the deep sky. */

import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type { Vec3 } from '@/lib/frames';
import { listenForOrbitGestures } from '@/lib/orbit-gestures';
import { advanceRoom, aimAtRoom, isCovered, roomIn } from '@/lib/phone/room';
import { framingRadiusKm, getBody, radiusKm } from '@/lib/solar/bodies';
import { arrival, AU_KM, dateOfDays, distanceKm, nearbyWorld, terrestrialDays } from '@/lib/solar/ephemeris';
import { outwardAt } from '@/lib/solar/orientation';
import { getSolarTime } from '@/lib/solar/solar-clock';
import { getSolarView } from '@/lib/solar/solar-store';
import { zoomPath, type ZoomPath } from '@/lib/solar/zoom-path';
import { getView } from '@/lib/view-store';
import { tailLengthKm } from './comet-tails';
import { shownPosition, solarFrame, toScene } from './solar-frame';
import { Telescope, WIDE_FOV } from './telescope';

const OVERVIEW_KM = 5.4 * AU_KM;
const FARTHEST_KM = 400 * AU_KM;
const FILL = 0.42; // share of the view's half height that a world's radius fills on arrival
const PHONE_FILL = 0.78; // a small screen has less room to spare
const GROUND_FILL = 0.62; // closer, where a place on the ground is looked at
const LOW_ORBIT = 2; // radii from the centre of its world
const ABOVE_HORIZON = 0.16;
const RING_RADIUS_KM = 137000;
const SECONDS_PER_LENGTH = 0.17;
const [SHORTEST_FLIGHT_S, LONGEST_FLIGHT_S] = [0.9, 3.8];
const EASE_PER_SECOND = 9;
const STEEPEST = 1.54;
const HALF_TANGENT = Math.tan(THREE.MathUtils.degToRad(WIDE_FOV / 2));
const TURN_PER_PIXEL = 0.0052;
const TAILED_KINDS = ['comet', 'interstellar'];

interface Pose { azimuth: number; elevation: number; distance: number }
interface Flight { fromId: string; start: Vec3; path: ZoomPath; distance: number; seconds: number; elapsed: number; from: Pose }

/** What fills the view: a spacecraft on the ground, or somewhere in orbit, is shown with its whole world. */
function framedId(id: string): string {
  const body = getBody(id);
  return (body?.place && body.parent) || (arrival(id, solarFrame.days)?.world ?? id);
}
const framedPosition = (id: string) => shownPosition(framedId(id), solarFrame.days);

const worldRadius = (id: string) => radiusKm(getBody(nearbyWorld(id, solarFrame.days)!)!) ?? 0;

/** Beside a low orbiter: its world fills half of the view, and the Sun is behind the camera. */
function besideHorizon(position: Vec3, world: Vec3, radius: number): { azimuth: number; elevation: number } {
  const up = new THREE.Vector3(...position.map((x, k) => x - world[k]));
  const horizon = Math.asin(Math.min(1, radius / up.length()));
  up.normalize();
  const sunward = new THREE.Vector3(...position).negate();
  sunward.addScaledVector(up, -sunward.dot(up)).normalize();
  const towards = up.multiplyScalar(Math.cos(horizon - ABOVE_HORIZON)).addScaledVector(sunward, Math.sin(horizon - ABOVE_HORIZON));
  return { azimuth: Math.atan2(towards.y, towards.x), elevation: Math.asin(THREE.MathUtils.clamp(towards.z, -1, 1)) };
}

/** The direction in which a place on another world is overhead; null for everything else. */
function overhead(id: string): { azimuth: number; elevation: number } | null {
  const body = getBody(id);
  if (!body?.place) return null;
  const [x, y, z] = outwardAt(getBody(body.parent!)!, body.place, solarFrame.days);
  return { azimuth: Math.atan2(y, x), elevation: Math.asin(z) };
}
const nearestKm = (id: string) => framingRadiusKm(getBody(framedId(id))!) * 1.12;
const ease = (k: number) => (k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2);
const shortestTurn = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));
const mix = (a: number, b: number, k: number) => a + (b - a) * k;

export function SolarCamera() {
  const { camera, size, gl } = useThree();
  const pose = useRef<Pose>({ azimuth: -0.9, elevation: 0.62, distance: OVERVIEW_KM });
  const goal = useRef<Pose>({ ...pose.current });
  const flight = useRef<Flight | null>(null);
  const shown = useRef({ focusId: 'sun', framedId: 'sun', flight: getSolarView().flight });
  const lens = useRef(new Telescope());
  /**
   * On phones, the width of the view as a share of its height, 1 at most. Poses are for a square view there and
   * seen from that much farther away, so that a world keeps its size while a sheet slides over the view.
   */
  const narrowness = useRef<number | null>(null);
  const lastTarget = useRef<Vec3>([0, 0, 0]);
  const lastOverhead = useRef<{ id: string; azimuth: number; elevation: number } | null>(null);

  /** A view from the sunlit side, a little to the side so that the shape shows. */
  const arrivalPose = (id: string, position: Vec3): Pose => {
    const share = isCovered() ? 1 : Math.min(1, (camera as THREE.PerspectiveCamera).aspect);
    const halfHeight = HALF_TANGENT * share;
    const fill = isCovered() ? PHONE_FILL : FILL;
    if (id === 'sun' && getSolarView().selectedId !== 'sun') return { azimuth: pose.current.azimuth, elevation: 0.5, distance: OVERVIEW_KM / share };
    const framed = framedId(id);
    const tail = TAILED_KINDS.includes(getBody(framed)!.kind) ? tailLengthKm(position) * 0.3 : 0;
    const radius = framed === 'saturn' ? RING_RADIUS_KM : Math.max(tail, framingRadiusKm(getBody(framed)!));
    const ground = overhead(id);
    if (ground) return { azimuth: ground.azimuth, elevation: THREE.MathUtils.clamp(ground.elevation, -STEEPEST, STEEPEST), distance: radius / (halfHeight * GROUND_FILL) };
    const backdrop = shownPosition(nearbyWorld(framed, solarFrame.days) ?? '', solarFrame.days);
    const isInLowOrbit = backdrop && Math.hypot(...position.map((x, k) => x - backdrop[k])) < LOW_ORBIT * worldRadius(framed);
    const hasShape = getBody(framed)!.model !== undefined;
    if (isInLowOrbit && hasShape) {
      return { ...besideHorizon(position, backdrop, worldRadius(framed)), distance: radius / (halfHeight * fill) };
    }
    if (backdrop) {
      // A spacecraft at a planet is seen with the planet behind it, a little to the side
      const away = position.map((x, k) => x - backdrop[k]);
      return {
        azimuth: Math.atan2(away[1], away[0]) + 0.28,
        elevation: Math.asin(away[2] / Math.hypot(...away)) + 0.1,
        // A mere dot is lost against the ground, so its whole world comes into view
        distance: (hasShape ? radius : worldRadius(framed)) / (halfHeight * fill),
      };
    }
    const sunward = framed === 'sun' ? pose.current.azimuth - 0.7 : Math.atan2(-position[1], -position[0]);
    // A tail is seen from the side, everything else from its sunny one
    return { azimuth: sunward + (tail > 0 ? 1.3 : 0.7), elevation: id === 'saturn' ? 0.36 : 0.18, distance: radius / (halfHeight * fill) };
  };

  const startFlight = (id: string) => {
    // A craft left behind may not exist at the new date: then fly from where it was last seen
    const from = framedPosition(shown.current.focusId) ?? lastTarget.current;
    const to = framedPosition(id);
    if (!to) return;
    const arrival = arrivalPose(id, to);
    arrival.azimuth = pose.current.azimuth + shortestTurn(arrival.azimuth - pose.current.azimuth);
    const distance = distanceKm(from, to);
    const path = zoomPath(distance, pose.current.distance, arrival.distance);
    const seconds = getView().reducedMotion ? 0 : THREE.MathUtils.clamp(path.length * SECONDS_PER_LENGTH, SHORTEST_FLIGHT_S, LONGEST_FLIGHT_S);
    flight.current = { fromId: shown.current.focusId, start: from, path, distance, seconds, elapsed: 0, from: { ...pose.current } };
    goal.current = { ...arrival };
    shown.current.focusId = id;
    shown.current.framedId = framedId(id);
  };

  /** Worlds turn: stay above the place that is looked at. */
  const followGround = () => {
    const now = overhead(shown.current.focusId);
    const before = lastOverhead.current;
    lastOverhead.current = now && { id: shown.current.focusId, ...now };
    if (!now || before?.id !== shown.current.focusId) return;
    const turned = shortestTurn(now.azimuth - before.azimuth);
    for (const view of [goal.current, pose.current]) {
      view.azimuth += turned;
      view.elevation = THREE.MathUtils.clamp(view.elevation + now.elevation - before.elevation, -STEEPEST, STEEPEST);
    }
  };

  useEffect(() => listenForOrbitGestures(gl.domElement, {
    turn(dx, dy) {
      if (lens.current.isOn) { lens.current.drag(dx, dy, gl.domElement.clientHeight); return; }
      goal.current.azimuth -= dx * TURN_PER_PIXEL;
      goal.current.elevation = THREE.MathUtils.clamp(goal.current.elevation + dy * TURN_PER_PIXEL, -STEEPEST, STEEPEST);
    },
    zoom(factor) {
      if (lens.current.isOn) { lens.current.zoom(factor); return; }
      if (flight.current) return;
      // Zooming acts on the height above the ground, so the last steps down stay gentle
      const nearest = nearestKm(shown.current.focusId);
      const ground = nearest / 1.12;
      const share = narrowness.current ?? 1;
      goal.current.distance = share * THREE.MathUtils.clamp(ground + (goal.current.distance / share - ground) * factor, nearest, FARTHEST_KM);
    },
  }), [gl]);

  useFrame((_, delta) => {
    const step = Math.min(delta, 0.1);
    advanceRoom(narrowness.current === null ? undefined : step);
    const room = roomIn(size);
    aimAtRoom(camera as THREE.PerspectiveCamera, size, room);
    narrowness.current = isCovered() ? Math.min(1, room.width / room.height) : 1;
    solarFrame.days = terrestrialDays(new Date(getSolarTime()));
    const wanted = getSolarView();
    // A craft that reaches its world, or whose path has just loaded, is framed anew
    if (wanted.flight !== shown.current.flight || wanted.focusId !== shown.current.focusId || framedId(wanted.focusId) !== shown.current.framedId) {
      shown.current.flight = wanted.flight;
      startFlight(wanted.focusId);
    }

    followGround();
    let target = framedPosition(shown.current.focusId) ?? lastTarget.current; // some have no position for this date
    const current = pose.current;
    const flying = flight.current;
    if (flying) {
      flying.elapsed += step;
      const k = flying.seconds === 0 ? 1 : ease(Math.min(1, flying.elapsed / flying.seconds));
      const { remaining, width } = flying.path.at(k);
      const start = framedPosition(flying.fromId) ?? flying.start;
      const share = flying.distance > 0 ? remaining / flying.distance : 0;
      target = target.map((x, i) => x + (start[i] - x) * share) as Vec3;
      current.distance = width;
      // Drags during the flight move the goal, so aim for the goal and not for the planned arrival
      current.azimuth = mix(flying.from.azimuth, goal.current.azimuth, k);
      current.elevation = mix(flying.from.elevation, goal.current.elevation, k);
      if (k >= 1) flight.current = null;
    } else {
      const k = getView().reducedMotion ? 1 : 1 - Math.exp(-EASE_PER_SECOND * step);
      current.azimuth = mix(current.azimuth, goal.current.azimuth, k);
      current.elevation = mix(current.elevation, goal.current.elevation, k);
      current.distance = Math.exp(mix(Math.log(current.distance), Math.log(goal.current.distance), k));
    }

    lastTarget.current = target;
    const { azimuth, elevation } = current;
    const seenFrom = current.distance / narrowness.current;
    const distance = flying ? seenFrom : Math.max(seenFrom, nearestKm(shown.current.focusId)); // the view may have become wider
    const outward: Vec3 = [Math.cos(elevation) * Math.cos(azimuth), Math.cos(elevation) * Math.sin(azimuth), Math.sin(elevation)];
    solarFrame.eye = target.map((x, i) => x + outward[i] * distance) as Vec3;
    solarFrame.unitsPerKm = 1 / distance;
    solarFrame.pixelsPerTangent = room.height / 2 / HALF_TANGENT;
    camera.position.set(0, 0, 0);
    camera.up.set(0, 1, 0);
    camera.lookAt(toScene(target, lookAt));
    lens.current.update(camera as THREE.PerspectiveCamera, step);
    camera.updateMatrixWorld();
  }, -100);

  return null;
}

const lookAt = new THREE.Vector3();

export const shownDate = (): Date => dateOfDays(solarFrame.days);
