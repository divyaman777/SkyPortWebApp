'use client';

/**
 * One camera controller for every view. Each mode defines a local frame, and
 * the user's yaw, pitch and zoom are measured in it:
 *   around a target   globe, mission, orbit, ride
 *   from a viewpoint  earth, cupola, sky
 * Changing mode or target flies the camera there without crossing the Earth.
 */

import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { getTrajectory, MISSION_START } from '@/lib/artemis-data';
import { earthPointing } from '@/lib/attitude';
import { eciToSceneAxes, sunPosition, type StateVector, type Vec3 } from '@/lib/frames';
import { getObserver } from '@/lib/observer-location';
import { advanceRoom, aimAtRoom, isCovered, roomIn, type Area } from '@/lib/phone/room';
import { observerEci } from '@/lib/satellite-engine';
import { getFrameDate } from '@/lib/sim-clock';
import { EARTH_RADIUS, getScaleBlend, MOON_RADIUS } from '@/lib/space-scale';
import { frameEarth, GLOBE_DISTANCE, GLOBE_FOV, GLOBE_PITCH, phoneGlobeDistance, startYaw } from '@/lib/start/framing';
import { ease, getWelcomeShare } from '@/lib/start/start-store';
import { getView, isOverview, type CameraMode } from '@/lib/view-store';
import { frameState, toScene } from './frame-state';

export interface CameraFocus {
  id: string;
  kind: 'satellite' | 'moon' | 'deep-space';
  /** Length of a spacecraft's model close up, scene units. */
  size: number;
  /** Wider than it is long or high, as a space station is with its solar panels. */
  isWide?: boolean;
  getState: (date: Date) => StateVector | null;
}

// ─── What each mode starts with ──────────────────────────────

interface Aim {
  yaw: number; // radians, 0 = the frame's forward axis, growing to the right
  pitch: number; // radians, positive = up
  distance: number; // scene units from the target (unused by viewpoints)
  fov: number; // degrees
}

interface Limits {
  distance: [number, number];
  fov: [number, number];
  pitch: [number, number];
}

const rad = THREE.MathUtils.degToRad;
const NEARLY_VERTICAL = rad(89.5);
const VIEWPOINT_MODES: CameraMode[] = ['earth', 'cupola', 'sky'];
const isViewpoint = (mode: CameraMode) => VIEWPOINT_MODES.includes(mode);

const EYE_HEIGHT = 0.0004; // ~1.3 km: clear of the terrain texture, horizon at eye level
const MOON_GROUND_NEAR = 0.02;
const LOW_ORBIT = EARTH_RADIUS * 1.5;

/** The plain globe view, as the site opens with it. */
const startAim = (): Aim => ({ yaw: startYaw(), pitch: GLOBE_PITCH, distance: GLOBE_DISTANCE, fov: GLOBE_FOV });

const sunAzimuth = () => Math.atan2(frameState.sunDirection.z, frameState.sunDirection.x);

/** The Sun's direction around the current frame's vertical. */
function sunYaw(): number {
  look.copy(frameState.sunDirection).applyQuaternion(IDENTITY.clone().copy(frame).invert());
  return Math.atan2(look.z, look.x);
}

/** Close-ups start with the Sun over one's shoulder, so the craft is well lit. */
const SHOULDER_ANGLE = rad(48);
/** JWST shows its mirror from the side: its lit face is only sunshield. */
const TELESCOPE_ANGLE = rad(98);
const CLOSE_UP_LENGTHS = 1.75;
const STATION_LENGTHS = 1.05; // the ISS may fill the view edge to edge
const STATION_SIZE = 0.012;
const closeUpDistance = (size: number) => size * (size > STATION_SIZE ? STATION_LENGTHS : CLOSE_UP_LENGTHS);

function defaultAim(mode: CameraMode, focus: CameraFocus | null, focusRadius: number): Aim {
  switch (mode) {
    case 'globe':
      return startAim();
    case 'mission':
      // Side-on to the Earth-Moon line; the distance is in units of its length
      return { yaw: Math.atan2(target.z, target.x) + missionSide() * (Math.PI / 2), pitch: rad(-32), distance: 1.45, fov: 45 };
    case 'orbit':
      if (focus?.kind === 'moon') return { yaw: sunAzimuth() + Math.PI + 0.7, pitch: rad(-8), distance: 2.4, fov: 45 };
      return {
        yaw: sunYaw() + Math.PI + (focus?.kind === 'deep-space' && focus.id !== 'orion' ? TELESCOPE_ANGLE : SHOULDER_ANGLE),
        pitch: rad(focus?.kind === 'deep-space' ? -14 : -20),
        distance: closeUpDistance(focus?.size ?? 0),
        fov: 45,
      };
    case 'ride':
      return { yaw: 0, pitch: rad(-11), distance: Math.min(0.011, (focus?.size ?? 0) * 2.2), fov: 60 };
    case 'earth':
      if (focus?.kind === 'moon') return { yaw: 0, pitch: rad(-3), distance: 0, fov: 26 };
      if (focusRadius < LOW_ORBIT) {
        const horizonDip = Math.acos(EARTH_RADIUS / focusRadius);
        return { yaw: 0, pitch: -horizonDip - rad(12), distance: 0, fov: 60 };
      }
      return {
        yaw: 0,
        pitch: -NEARLY_VERTICAL,
        distance: 0,
        fov: THREE.MathUtils.clamp(THREE.MathUtils.radToDeg(3 * Math.asin(EARTH_RADIUS / focusRadius)), 1, 60),
      };
    case 'cupola':
      return { yaw: 0, pitch: rad(-48), distance: 0, fov: 72 };
    case 'sky':
      return { yaw: (getObserver()?.lat ?? 0) >= 0 ? Math.PI : 0, pitch: rad(24), distance: 0, fov: 65 };
  }
}

function limitsFor(mode: CameraMode, focus: CameraFocus | null): Limits {
  const pitch: [number, number] = [-NEARLY_VERTICAL, NEARLY_VERTICAL];
  if (mode === 'globe') {
    const blend = getScaleBlend();
    return {
      distance: [THREE.MathUtils.lerp(2.6, 2.1, blend), THREE.MathUtils.lerp(40, 700, blend)],
      fov: [45, 45],
      pitch,
    };
  }
  if (mode === 'mission') return { distance: [0.15, 3], fov: [45, 45], pitch };
  if (isViewpoint(mode)) return { distance: [0, 0], fov: [0.5, 85], pitch };
  if (focus?.kind === 'moon') return { distance: [MOON_RADIUS * 1.35, 60], fov: [45, 45], pitch };
  return { distance: [Math.min(0.005, (focus?.size ?? 0) * 0.7), 1.5], fov: [30, 70], pitch };
}

// ─── Poses ───────────────────────────────────────────────────

interface Pose {
  position: THREE.Vector3;
  rotation: THREE.Quaternion;
  /** A point straight ahead: what the camera is looking at. */
  subject: THREE.Vector3;
  fov: number;
}

const newPose = (): Pose => ({ position: new THREE.Vector3(), rotation: new THREE.Quaternion(), subject: new THREE.Vector3(), fov: 45 });
const copyPose = (pose: Pose): Pose => ({ position: pose.position.clone(), rotation: pose.rotation.clone(), subject: pose.subject.clone(), fov: pose.fov });
const WORLD_UP = new THREE.Vector3(0, 1, 0);
const target = new THREE.Vector3();
const frame = new THREE.Quaternion();
const look = new THREE.Vector3();
const up = new THREE.Vector3();
const north = new THREE.Vector3();
const east = new THREE.Vector3();
const matrix = new THREE.Matrix4();
const ORIGIN = new THREE.Vector3();
const IDENTITY = new THREE.Quaternion();

/** Set `frame` from a zenith direction and whichever way counts as forward. */
function frameFrom(zenith: THREE.Vector3, forward: THREE.Vector3): void {
  east.crossVectors(forward, zenith).normalize();
  north.crossVectors(zenith, east).normalize();
  frame.setFromRotationMatrix(matrix.makeBasis(north, zenith, east));
}

/** -1 or 1: the side of the flight path that the Sun lit during the mission. */
function missionSide(): number {
  const [x, , z] = eciToSceneAxes(sunPosition(MISSION_START));
  return target.z * x - target.x * z > 0 ? 1 : -1;
}

const EARTHRISE_ELEVATION = rad(5);
const MISSION_CENTRE = 0.46; // look about halfway between Earth and the flyby
const MISSION_ASPECT = 1.3; // narrower views step back to fit the flight path
let viewAspect = 1;

let flybyPoint: Vec3 | null = null;
function farthestPoint(): Vec3 | null {
  flybyPoint ??= getTrajectory()?.reduce((best, { r }) => (Math.hypot(...r) > Math.hypot(...best) ? r : best), [0, 0, 0] as Vec3) ?? null;
  return flybyPoint;
}

/** Work out the mode's viewpoint/target and frame; false if it is unavailable. */
function placeFrame(mode: CameraMode, focus: CameraFocus | null): boolean {
  if (mode === 'globe') {
    target.set(0, 0, 0);
    frame.identity();
    return true;
  }
  if (mode === 'mission') {
    const flyby = farthestPoint();
    if (!flyby) return false;
    toScene(flyby, target).multiplyScalar(MISSION_CENTRE);
    frame.identity();
    return true;
  }
  if (mode === 'sky') {
    const observer = getObserver();
    if (!observer) return false;
    const [x, y, z] = observerEci(observer.lat, observer.lon, getFrameDate(), 1);
    up.set(x, z, -y);
    target.copy(up).multiplyScalar(EARTH_RADIUS + EYE_HEIGHT);
    frameFrom(up, WORLD_UP);
    return true;
  }

  const state = focus?.getState(getFrameDate());
  if (!focus || !state) return false;
  toScene(state.r, target);

  if (mode === 'earth' && focus.kind === 'moon') {
    // Earthrise, as from a low lunar orbit: Earth just above the Moon's horizon
    look.copy(target).normalize().negate();
    up.copy(look).multiplyScalar(Math.sin(EARTHRISE_ELEVATION));
    east.crossVectors(WORLD_UP, look).normalize();
    up.addScaledVector(north.crossVectors(look, east), Math.cos(EARTHRISE_ELEVATION)).normalize();
    target.addScaledVector(up, MOON_RADIUS * 1.02);
    frameFrom(up, look);
  } else if (mode === 'orbit' && focus.kind !== 'satellite') {
    frame.identity(); // no "down" to speak of out there
  } else {
    earthPointing(state, frame);
  }
  return true;
}

/** Close-ups are made for a wide or square picture; in a narrow one they step back until the whole craft is in it. */
const CLOSE_UP_ASPECT = 1.05;
const WIDE_CLOSE_UP_ASPECT = 1.35;
/** How much farther away the camera is than its aim says, so that things fit into the room on a phone. */
function phoneStepBack(mode: CameraMode, room: Area, isWide = false): number {
  if (!isCovered()) return 1;
  if (mode === 'globe') return phoneGlobeDistance(room) / GLOBE_DISTANCE;
  return mode === 'mission' ? 1 : Math.max(1, (isWide ? WIDE_CLOSE_UP_ASPECT : CLOSE_UP_ASPECT) / viewAspect);
}

const VIEWPOINT_REACH = 0.3; // how far ahead a viewpoint "looks at"

function computePose(mode: CameraMode, aim: Aim, out: Pose): void {
  const flat = Math.cos(aim.pitch);
  look.set(flat * Math.cos(aim.yaw), Math.sin(aim.pitch), flat * Math.sin(aim.yaw)).applyQuaternion(frame);
  up.copy(WORLD_UP).applyQuaternion(frame);
  out.rotation.setFromRotationMatrix(matrix.lookAt(ORIGIN, look, up));
  out.position.copy(target);
  const unit = mode === 'mission' ? (target.length() / MISSION_CENTRE) * Math.max(1, MISSION_ASPECT / viewAspect) : 1;
  if (!isViewpoint(mode)) out.position.addScaledVector(look, -aim.distance * unit);
  // Ride-along sits a little above the craft so the horizon fills the view
  if (mode === 'ride') out.position.addScaledVector(up, aim.distance * 0.12);

  const floor = EARTH_RADIUS + EYE_HEIGHT;
  if (out.position.length() < floor) out.position.setLength(floor);
  out.subject.copy(out.position).addScaledVector(look, isViewpoint(mode) ? VIEWPOINT_REACH : aim.distance * unit);
  out.fov = aim.fov;
}

// ─── Transitions ─────────────────────────────────────────────

const FLIGHT_SECONDS = 2.4;
const fromDirection = new THREE.Vector3();
const toDirection = new THREE.Vector3();
const swing = new THREE.Quaternion();

/**
 * Swing around the Earth first, then change height, so the path stays outside
 * it. The gaze glides from the old subject to the new one, so something is
 * always in view on the way.
 */
function blendPoses(from: Pose, to: Pose, t: number, out: Pose): void {
  const fromRadius = from.position.length();
  const toRadius = to.position.length();
  fromDirection.copy(from.position).divideScalar(fromRadius);
  toDirection.copy(to.position).divideScalar(toRadius);
  const descending = toRadius < fromRadius;
  const turn = ease(Math.min(1, descending ? t * 1.35 : Math.max(0, t * 1.35 - 0.35)));
  swing.setFromUnitVectors(fromDirection, toDirection);
  out.position
    .copy(fromDirection)
    .applyQuaternion(IDENTITY.clone().slerp(swing, turn))
    .multiplyScalar(Math.exp(THREE.MathUtils.lerp(Math.log(fromRadius), Math.log(toRadius), ease(t))));
  out.subject.lerpVectors(from.subject, to.subject, ease(t));
  up.copy(WORLD_UP).applyQuaternion(from.rotation)
    .lerp(east.copy(WORLD_UP).applyQuaternion(to.rotation), ease(t));
  out.rotation.setFromRotationMatrix(matrix.lookAt(out.position, out.subject, up));
  out.fov = THREE.MathUtils.lerp(from.fov, to.fov, ease(t));
}

// ─── Component ───────────────────────────────────────────────

const EASE_RATE = 6; // per second: how quickly the view catches up with the hand
const KEY_STEP = rad(6);

export function CameraRig({ focus }: { focus: CameraFocus | null }) {
  const { camera, gl } = useThree();
  const aims = useRef(new Map<string, { goal: Aim; current: Aim }>());
  const active = useRef<{ key: string; mode: CameraMode; focus: CameraFocus | null } | null>(null);
  const flight = useRef<{ from: Pose; elapsed: number } | null>(null);
  const pose = useRef(newPose());
  const latestFocus = useRef(focus);
  latestFocus.current = focus;

  // ── Input ──
  useEffect(() => {
    const canvas = gl.domElement;
    const pointers = new Map<number, { x: number; y: number }>();
    canvas.style.touchAction = 'none';

    const goal = () => (active.current ? aims.current.get(active.current.key)?.goal : undefined);

    const rotate = (dx: number, dy: number) => {
      const aim = goal();
      if (!aim || !active.current) return;
      const { mode } = active.current;
      if (isViewpoint(mode)) {
        const radiansPerPixel = rad(aim.fov) / canvas.clientHeight;
        aim.yaw -= dx * radiansPerPixel;
        aim.pitch += dy * radiansPerPixel;
      } else {
        const radiansPerPixel = (2 * Math.PI) / canvas.clientHeight;
        aim.yaw += dx * radiansPerPixel;
        aim.pitch -= dy * radiansPerPixel;
      }
      const [min, max] = limitsFor(mode, active.current.focus).pitch;
      aim.pitch = THREE.MathUtils.clamp(aim.pitch, min, max);
    };

    const zoom = (factor: number) => {
      const aim = goal();
      if (!aim || !active.current) return;
      const limits = limitsFor(active.current.mode, active.current.focus);
      if (isViewpoint(active.current.mode)) {
        aim.fov = THREE.MathUtils.clamp(aim.fov * factor, ...limits.fov);
      } else {
        aim.distance = THREE.MathUtils.clamp(aim.distance * factor, ...limits.distance);
      }
    };

    const spread = () => {
      const [a, b] = [...pointers.values()];
      return Math.hypot(a.x - b.x, a.y - b.y);
    };
    const onDown = (e: PointerEvent) => {
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      canvas.setPointerCapture(e.pointerId);
    };
    const onMove = (e: PointerEvent) => {
      const previous = pointers.get(e.pointerId);
      if (!previous) return;
      const before = pointers.size === 2 ? spread() : 0;
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.size === 1) rotate(e.clientX - previous.x, e.clientY - previous.y);
      else if (pointers.size === 2) zoom(before / Math.max(1, spread()));
    };
    const onUp = (e: PointerEvent) => { pointers.delete(e.pointerId); };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const pixels = e.deltaMode === WheelEvent.DOM_DELTA_LINE ? e.deltaY * 33 : e.deltaY;
      zoom(Math.exp(THREE.MathUtils.clamp(pixels, -250, 250) * (e.ctrlKey ? 0.01 : 0.0012)));
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.target !== document.body || e.metaKey || e.ctrlKey || e.altKey) return;
      const pixels = (KEY_STEP / (2 * Math.PI)) * canvas.clientHeight;
      const actions: Record<string, () => void> = {
        ArrowLeft: () => rotate(pixels, 0),
        ArrowRight: () => rotate(-pixels, 0),
        ArrowUp: () => rotate(0, pixels),
        ArrowDown: () => rotate(0, -pixels),
        '+': () => zoom(0.85),
        '=': () => zoom(0.85),
        '-': () => zoom(1 / 0.85),
      };
      const action = actions[e.key];
      if (!action) return;
      e.preventDefault();
      action();
    };

    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('pointercancel', onUp);
    canvas.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('keydown', onKey);
    return () => {
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('pointercancel', onUp);
      canvas.removeEventListener('wheel', onWheel);
      window.removeEventListener('keydown', onKey);
    };
  }, [gl]);

  // ── Every frame, after the clock and before anything reads the camera ──
  useFrame(({ size }, delta) => {
    // While the start page fades, its picture is already where the globe will be
    advanceRoom(getWelcomeShare() > 0 ? undefined : delta);
    const room = roomIn(size);
    viewAspect = room.width / room.height;
    const view = getView();
    let mode = view.cameraMode;
    if (!placeFrame(mode, latestFocus.current)) {
      mode = 'globe'; // nothing to look at yet
      placeFrame(mode, null);
    }

    const modeFocus = isOverview(mode) || mode === 'sky' ? null : latestFocus.current;
    const key = `${mode}:${modeFocus?.id ?? ''}`;
    if (active.current?.key !== key) {
      startMode(key, mode, modeFocus, view.reducedMotion);
    }

    const { goal, current } = aims.current.get(key)!;
    const limits = limitsFor(mode, modeFocus);
    goal.distance = THREE.MathUtils.clamp(goal.distance, ...limits.distance);
    const catchUp = 1 - Math.exp(-delta * EASE_RATE);
    current.yaw += (goal.yaw - current.yaw) * catchUp;
    current.pitch += (goal.pitch - current.pitch) * catchUp;
    current.fov += (goal.fov - current.fov) * catchUp;
    current.distance *= Math.pow(goal.distance / Math.max(current.distance, 1e-6), catchUp) || 0;

    const screen = { width: window.innerWidth, height: window.innerHeight };
    const canvas = { ...room, left: size.left + room.left, top: size.top + room.top };
    const wanted = Math.max(limits.distance[0], current.distance * phoneStepBack(mode, room, focus?.isWide));
    const { distance, shiftX, shiftY } = frameEarth(canvas, screen, getWelcomeShare(), wanted);
    computePose(mode, { ...current, distance: mode === 'globe' ? distance : wanted }, pose.current);
    if (flight.current) {
      flight.current.elapsed += Math.min(delta, 0.05); // a slow frame must not skip the flight
      const t = flight.current.elapsed / FLIGHT_SECONDS;
      if (t >= 1) flight.current = null;
      else blendPoses(flight.current.from, copyPose(pose.current), t, pose.current);
    }
    // Moves the picture sideways without turning the camera, so the Earth stays round
    aimAtRoom(camera as THREE.PerspectiveCamera, size, room, shiftX, shiftY);
    applyPose(mode, modeFocus);
  }, -50);

  function startMode(key: string, mode: CameraMode, modeFocus: CameraFocus | null, instant: boolean): void {
    const isFirst = active.current === null;
    if (isFirst) poseLikeStartPicture(mode, modeFocus);
    const from = copyPose(pose.current);

    const aim = defaultAim(mode, modeFocus, target.length());
    if (mode === 'globe' && !isFirst) {
      // Leaving a close-up: keep whatever it was over in view
      aim.yaw = Math.atan2(-from.position.z, -from.position.x);
      aim.distance = aims.current.get(key)?.goal.distance ?? GLOBE_DISTANCE;
    }
    aims.current.set(key, { goal: { ...aim }, current: { ...aim } });
    active.current = { key, mode, focus: modeFocus };

    const isThereAlready = isFirst && mode === 'globe';
    flight.current = instant || isThereAlready ? null : { from, elapsed: 0 };
  }

  /** Whatever comes first, it starts from the view that people have been looking at. */
  function poseLikeStartPicture(mode: CameraMode, modeFocus: CameraFocus | null): void {
    placeFrame('globe', null);
    computePose('globe', startAim(), pose.current);
    placeFrame(mode, modeFocus);
  }

  function applyPose(mode: CameraMode, modeFocus: CameraFocus | null): void {
    const lens = camera as THREE.PerspectiveCamera;
    lens.position.copy(pose.current.position);
    lens.quaternion.copy(pose.current.rotation);
    lens.fov = pose.current.fov;

    // Depth precision is scarce between a craft metres away and the Moon
    const height = lens.position.length() - EARTH_RADIUS;
    const toTarget = isViewpoint(mode) ? Infinity : lens.position.distanceTo(target);
    const nearest = mode === 'earth' && modeFocus?.kind === 'moon' ? MOON_GROUND_NEAR : 0.1;
    lens.near = THREE.MathUtils.clamp(Math.min(height * 0.25, toTarget * 0.08), 0.00008, nearest);
    lens.updateProjectionMatrix();
    lens.updateMatrixWorld();
  }

  return null;
}
