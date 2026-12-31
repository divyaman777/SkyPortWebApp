/**
 * vr-cut.ts
 *
 * The flight as it is told in VR: eight places to be, for as long as it takes to
 * look around there. It has a clock of its own; the film's clock follows from it.
 */

import * as THREE from 'three';
import type { Caption } from '../ride/captions';
import { smoothSteps } from '../ride/curves';
import { RidePlayer } from '../ride/ride-player';
import { type Director, type Scene, type Shot } from './director';
import { TAKES, type TakeId } from './film';
import { newVehicleState } from './flight';
import { SEATS, type Place, type Seat } from './vr-seats';

interface Part {
  name: string;
  seat: Seat;
  /** The film from the start of a take, or some seconds after it. */
  from: TakeId;
  after?: number;
  seconds: number;
  /** Film seconds in each second. */
  pace?: number;
  /** Where its words stand, beside or above what there is to see: degrees to the left of where the visitor looks, and above the horizon. */
  words: readonly [aside: number, up: number];
  title: string;
  text: string;
}

const ORDER: Part[] = [
  { name: 'Launch', seat: SEATS.pad, from: 'stack', seconds: 42, words: [0, -17], title: 'Starship Flight 16', text: '124 metres of rocket, 300 metres in front of you. Nobody may stand here: people watch from eight kilometres away.' },
  { name: 'From the tower', seat: SEATS.roof, from: 'ignition', after: 4, seconds: 20, words: [0, -8], title: 'Once more, from the tower', text: 'You are on its roof, 150 metres up. Look down.' },
  { name: 'Max Q', seat: SEATS.maxQ, from: 'max-q', seconds: 12, words: [24, 15], title: 'Max Q', text: 'The hardest moment for the hull: already fast, and the air is still thick.' },
  { name: 'Hot staging', seat: SEATS.staging, from: 'cutoff', seconds: 25, words: [22, 17], title: 'Hot staging', text: 'The ship lights its engines while it still stands on the booster.' },
  { name: 'Booster catch', seat: SEATS.catch, from: 'landing-burn', seconds: 40, words: [0, 26], title: 'The booster comes back', text: 'Look up. It comes down out of the sky, into the arms of the tower.' },
  { name: 'Starlink satellites', seat: SEATS.satellites, from: 'satellites', seconds: 33, pace: 0.5, words: [0, 16], title: '24 Starlink satellites', text: 'They leave one by one and fly past you. Time runs about 12 times as fast.' },
  { name: 'Re-entry', seat: SEATS.entry, from: 'plasma', seconds: 12.5, words: [0, 24], title: 'Re-entry', text: 'The air in front of the ship is squeezed until it glows.' },
  { name: 'On the hull', seat: SEATS.hull, from: 'flap', seconds: 11.5, words: [0, 10], title: 'On the hull', text: 'Four flaps keep the ship at the right angle.' },
  { name: 'Ship catch', seat: SEATS.home, from: 'landing-flip', seconds: 36, words: [0, -8], title: 'Home', text: 'You are on the roof of the same tower, 22 and a half hours later.' },
];

export interface VrScene extends Part {
  /** On VR's own clock. */
  start: number;
  /** On the film's. */
  film: number;
  pace: number;
}

export const VR_SCENES: VrScene[] = [];
for (const part of ORDER) {
  const last = VR_SCENES.at(-1);
  const take = TAKES.find(({ id }) => id === part.from)!;
  VR_SCENES.push({ pace: 1, ...part, start: last ? last.start + last.seconds : 0, film: take.start + (part.after ?? 0) });
}
export const VR_SECONDS = VR_SCENES.at(-1)!.start + VR_SCENES.at(-1)!.seconds;
export const newVrPlayer = (): RidePlayer => new RidePlayer(VR_SECONDS);

export const vrSceneAt = (time: number): VrScene => VR_SCENES.findLast(({ start }) => time >= start) ?? VR_SCENES[0];
export function filmTimeAt(time: number): number {
  const scene = vrSceneAt(time);
  return scene.film + Math.min(scene.seconds, Math.max(0, time - scene.start)) * scene.pace;
}

const BLINK_SECONDS = 0.5;
/** 1 = the picture as it is, 0 = black: nobody is moved from one place to the next with open eyes. */
export function vrLightAt(time: number): number {
  const { start, seconds } = vrSceneAt(time);
  const inside = time - start;
  return smoothSteps(inside, 0, BLINK_SECONDS) * (1 - smoothSteps(inside, seconds - BLINK_SECONDS, seconds));
}

const WORDS = { from: 1, seconds: 8.5 };
export interface VrCaption extends Caption { words: Part['words'] }
export const VR_CAPTIONS: VrCaption[] = VR_SCENES.map(({ start, seconds, title, text, words }) => ({
  words,
  from: start + WORDS.from, to: start + Math.min(WORDS.from + WORDS.seconds, seconds - BLINK_SECONDS), title, text,
}));

export interface VrShot extends Shot { place: Place }

/** Takes the pictures of the flight from the visitor's seat. */
export class VrDirector {
  private readonly starts = new Map<VrScene, Scene>();

  constructor(private readonly director: Director) {}

  private startOf(scene: VrScene): Scene {
    let start = this.starts.get(scene);
    if (!start) this.starts.set(scene, start = this.director.sceneAt(scene.film, { booster: newVehicleState(), ship: newVehicleState() }));
    return start;
  }

  /**
   * @param head how the head is turned from straight ahead
   * @param fov degrees from bottom to top
   */
  at(time: number, head: THREE.Quaternion, fov: number): VrShot {
    const scene = vrSceneAt(time);
    const now = this.director.sceneAt(filmTimeAt(time));
    const place = scene.seat(now, this.startOf(scene));
    return { ...this.director.shotOf(now, { eye: place.eye, target: place.target, turn: place.front.clone().multiply(head), fov }), place };
  }
}
