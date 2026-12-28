/** What a visitor would hear where the camera is. */

import * as THREE from 'three';
import type { Shot } from './director';
import type { Flight, Stage } from './flight';
import type { Loudness } from './flight-sound';
import { airPressure, heightAt } from './globe';

const SOUND_SPEED = 343; // m/s in the warm air over the coast
const HEARD_THROUGH_THE_HULL = 0.16;

function heardFrom(shot: Shot, stage: Stage): { power: number; distance: number } {
  const { engines, throttle, base } = shot[stage];
  return { power: throttle * Math.sqrt(engines / 33), distance: base.distanceTo(shot.eye) };
}

const smooth = THREE.MathUtils.smoothstep;

export function loudnessAt(shot: Shot, { data: { times } }: Flight, glow: number, out: Loudness): Loudness {
  const { mission } = shot;
  const air = Math.sqrt(airPressure(heightAt(shot.eye)));
  Object.assign(out, { engines: 0, nearness: 0, crackle: 0 });
  for (const stage of ['booster', 'ship'] as const) {
    const { power, distance } = heardFrom(shot, stage);
    if (power <= 0) continue;
    const nearness = 1 / (1 + distance / 700);
    const inAir = power * air * nearness ** 0.6;
    out.engines = Math.max(out.engines, inAir, power * HEARD_THROUGH_THE_HULL);
    out.nearness = Math.max(out.nearness, nearness * air);
    out.crackle = Math.max(out.crackle, inAir * smooth(power, 0.15, 0.8));
  }
  out.water = shot.isOnSite ? smooth(mission, times.waterOn, times.waterOn + 2) * (1 - smooth(mission, 4, 14)) : 0;
  const speed = Math.max(shot.booster.speed.length() * Number(mission < 40_000), shot.ship.speed.length() * Number(mission > 40_000));
  const isAloft = mission > 40_000 ? mission < times.shipCatch - 8 : mission > times.boostbackEnd && mission < times.boosterCatch - 8;
  out.wind = Math.max(isAloft ? 0.55 * air * smooth(speed, 60, 320) : 0, 0.75 * glow);
  return out;
}

/**
 * When the bang of a falling stage reaches the pad: it leaves the stage as that
 * becomes slower than sound, and travels down from there.
 */
export function boomReachesPad(flight: Flight, stage: Stage, from: number, to: number): number | null {
  for (let time = from; time < to; time += 0.1) {
    const { speed, base } = flight.stateOf(stage, time);
    if (speed.length() < SOUND_SPEED) return time === from ? null : time + base.length() / SOUND_SPEED;
  }
  return null;
}
