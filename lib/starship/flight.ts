/**
 * flight.ts
 *
 * Starship Flight 16 as scripts/build-starship-flight.mjs worked it out. Any
 * moment of it, for either stage. The axes are those of the launch pad: metres,
 * x to the east, y up, z to the south, from the ground at the launch mount.
 * A vehicle's own axes: y to its nose, x to the side with the tiles.
 */

import * as THREE from 'three';

export type FlightEvent =
  | 'flightDirectorGo' | 'waterOn' | 'engineStart' | 'liftoff' | 'maxQ' | 'meco' | 'hotStaging' | 'boostbackStart' | 'boostbackEnd'
  | 'boosterLandingBurn' | 'boosterCatch' | 'seco' | 'insertionStart' | 'insertionEnd' | 'deployStart' | 'deployEnd' | 'deorbitStart' | 'deorbitEnd'
  | 'entry' | 'transonic' | 'subsonic' | 'shipLandingBurn' | 'shipFlip' | 'twoEngines' | 'oneEngine' | 'shipCatch';
export type Stage = 'booster' | 'ship';

/** `propellant` and `mass` in tonnes; `felt`: every push but that of gravity, in g. */
export interface TrackData { time: number[]; at: number[]; speed: number[]; turn: number[]; throttle: number[]; propellant: number[]; mass: number[]; felt: number[] }
type Steps = readonly (readonly [from: number, count: number])[];

export interface FlightData {
  liftoff: string;
  pad: { lat: number; lon: number };
  /** Seconds after liftoff, as SpaceX published them. */
  times: Record<FlightEvent, number>;
  /** Of the round Earth that the path is laid over, metres. */
  radius: number;
  satellites: number;
  /** Which point of each stage the path is for: metres above its engines. */
  balance: Record<Stage, number>;
  /** From the booster's engines to the ship's while they are one rocket, metres. */
  stagesApart: number;
  /** Tonnes without propellant and satellites. Assumed: nobody has published them. */
  dry: Record<Stage, number>;
  engines: Record<Stage, Steps>;
  tracks: Record<'stack' | Stage, TrackData>;
}

export interface VehicleState {
  /** The lower end of its engines. */
  base: THREE.Vector3;
  /** Metres per second over the ground. */
  speed: THREE.Vector3;
  turn: THREE.Quaternion;
  /** Unit vector to the nose. */
  axis: THREE.Vector3;
  /** Engines that burn, and how hard: 0 to 1. */
  engines: number;
  throttle: number;
  /** Tonnes, computed; only while it climbs and, for the booster, on its way back. */
  propellant: number;
}

export const newVehicleState = (): VehicleState => ({
  base: new THREE.Vector3(), speed: new THREE.Vector3(), turn: new THREE.Quaternion(), axis: new THREE.Vector3(0, 1, 0), engines: 0, throttle: 0, propellant: 0,
});

/** Index of the last entry that is not after the time. */
function lastBefore(times: readonly number[], time: number): number {
  let [low, high] = [0, times.length - 1];
  while (low < high) {
    const middle = (low + high + 1) >> 1;
    if (times[middle] <= time) low = middle;
    else high = middle - 1;
  }
  return low;
}

const countAt = (steps: Steps, time: number): number => steps.reduce((count, [from, next]) => (time >= from ? next : count), 0);

const [turnA, turnB] = [new THREE.Quaternion(), new THREE.Quaternion()];
const NOSE = new THREE.Vector3(0, 1, 0);

/** Between two samples it follows the curve that has the right place and speed at both. */
function readTrack(track: TrackData, time: number, out: VehicleState): VehicleState {
  const last = track.time.length - 1;
  const i = Math.min(lastBefore(track.time, time), Math.max(0, last - 1));
  const j = Math.min(i + 1, last);
  const width = track.time[j] - track.time[i];
  const share = width > 0 ? THREE.MathUtils.clamp((time - track.time[i]) / width, 0, 1) : 0;
  const [s2, s3] = [share * share, share * share * share];
  const isMoving = time >= track.time[0] && time <= track.time[last];
  for (let k = 0; k < 3; k++) {
    const [a, b, va, vb] = [track.at[i * 3 + k], track.at[j * 3 + k], track.speed[i * 3 + k], track.speed[j * 3 + k]];
    out.base.setComponent(k, a * (2 * s3 - 3 * s2 + 1) + b * (3 * s2 - 2 * s3) + width * (va * (s3 - 2 * s2 + share) + vb * (s3 - s2)));
    out.speed.setComponent(k, isMoving ? va + (vb - va) * share : 0);
  }
  // The file's turns are rounded. Unless their length is exactly 1, slerp takes two that are close for the same one and stands still between them
  turnA.fromArray(track.turn, i * 4).normalize();
  turnB.fromArray(track.turn, j * 4).normalize();
  out.turn.slerpQuaternions(turnA, turnB, share);
  out.axis.copy(NOSE).applyQuaternion(out.turn);
  const between = (values: number[]) => values[i] + (values[j] - values[i]) * share;
  out.throttle = between(track.throttle);
  out.propellant = between(track.propellant);
  return out;
}

const place = new THREE.Vector3();

export class Flight {
  readonly liftoff: number;

  constructor(readonly data: FlightData) {
    this.liftoff = Date.parse(data.liftoff);
  }

  /** The real date of a moment, given in seconds after liftoff. */
  dateAt(time: number): Date {
    return new Date(this.liftoff + time * 1000);
  }

  /** Height above the ground at the pad, metres, over the curve of the Earth. */
  heightOf(at: THREE.Vector3): number {
    return place.copy(at).setY(at.y + this.data.radius).length() - this.data.radius;
  }

  /** Where one stage is, how it points and what its engines do. */
  stateOf(stage: Stage, time: number, out: VehicleState = newVehicleState()): VehicleState {
    const { tracks, times, balance, stagesApart, engines } = this.data;
    const isStacked = time < times.hotStaging;
    readTrack(isStacked ? tracks.stack : tracks[stage], time, out);
    // The stack's path is the booster's
    const above = isStacked && stage === 'ship' ? balance.booster - stagesApart : balance[stage];
    out.base.addScaledVector(out.axis, -above);
    out.engines = countAt(engines[stage], time);
    if (out.engines === 0) out.throttle = 0;
    // It is held down until every engine has its full thrust
    if (stage === 'booster' && time < 0) out.throttle = THREE.MathUtils.clamp((time - times.engineStart) / 2, 0, 1) * tracks.stack.throttle[0];
    if (stage === 'ship' && isStacked) out.throttle = 0;
    return out;
  }
}

let loading: Promise<Flight> | null = null;
export function loadFlight(): Promise<Flight> {
  loading ??= fetch('/data/starship-flight-16.json').then(async response => {
    if (!response.ok) throw new Error(`The flight did not load: ${response.status}`);
    return new Flight(await response.json() as FlightData);
  }).catch(error => {
    loading = null; // the next visit tries again
    throw error;
  });
  return loading;
}
