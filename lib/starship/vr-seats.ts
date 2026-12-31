/**
 * vr-seats.ts
 *
 * Where a visitor in VR stands during the flight. The film's own cameras swing
 * around, zoom and cut; done to somebody's eyes, that makes them ill. A seat
 * therefore never turns: the horizon stays level, and only the head looks around.
 * Beside something that flies, it flies along at the same speed.
 */

import * as THREE from 'three';
import { BOOSTER_MIDDLE, directionsOf, from, middleOf, SHIP_MIDDLE, STACK_MIDDLE, type Scene } from './director';
import type { Stage } from './flight';
import { upAt } from './globe';
import { onTowerTop } from './pad';

/** Metres between the eyes of most people. */
export const EYES_APART = 0.064;

export interface Place {
  eye: THREE.Vector3;
  /** Looking straight ahead, level. */
  front: THREE.Quaternion;
  /** What there is to see. */
  target: THREE.Vector3;
  /**
   * Metres between the eyes. What is hundreds of metres away looks flat to real ones, so where nothing stands close
   * by they are farther apart: everything then has as much depth as if it were that much nearer.
   */
  apart: number;
  /** Metres to the first thing that may stand in the way of the eyes. */
  nearest: number;
}

/** @param start the scene at its first moment: what follows from it does not change */
export type Seat = (now: Scene, start: Scene) => Place;

const [back, right, up] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
const basis = new THREE.Matrix4();

/** Faces the same way as `ahead`, with a level horizon. */
export function levelTurn(eye: THREE.Vector3, ahead: THREE.Vector3): THREE.Quaternion {
  upAt(eye, up);
  back.copy(ahead).negate().addScaledVector(up, ahead.dot(up)).normalize();
  right.crossVectors(up, back);
  return new THREE.Quaternion().setFromRotationMatrix(basis.makeBasis(right, up, back));
}

const MIDDLES: Record<Stage, number> = { booster: BOOSTER_MIDDLE, ship: SHIP_MIDDLE };

/** Stands still beside the pad and faces it. @param faces a place on pad axes */
export const standing = (eye: THREE.Vector3, faces: THREE.Vector3, stage: Stage, { apart, nearest, middle = MIDDLES[stage] }: { apart: number; nearest: number; middle?: number }): Seat => {
  const front = levelTurn(eye, faces.clone().sub(eye));
  return now => ({ eye: eye.clone(), front, target: middleOf(now[stage], middle), apart, nearest });
};

/** Flies along: metres ahead of the stage, above it and to its right. */
export const alongside = (stage: Stage, [ahead, above, aside]: readonly [number, number, number], apart: number, middle = MIDDLES[stage]): Seat => (now, start) => {
  const way = directionsOf(start[stage]);
  const offset = way.ahead.multiplyScalar(ahead).addScaledVector(way.up, above).addScaledVector(way.right, aside);
  const target = middleOf(now[stage], middle);
  const eye = target.clone().add(offset);
  return { eye, front: levelTurn(middleOf(start[stage], middle).add(offset), offset.negate()), target, apart, nearest: 3 };
};

/** Held to the ship: metres along its axis, away from its tiles, and across. The ship keeps its place in the picture. */
export const heldToShip = (at: readonly [number, number, number], looksAt: readonly [number, number, number], apart: number): Seat => ({ ship }) => {
  const place = ([along, lee, across]: readonly [number, number, number]) => new THREE.Vector3(-lee, along, across).applyQuaternion(ship.turn).add(ship.base);
  const [eye, target] = [place(at), place(looksAt)];
  return { eye, front: levelTurn(eye, target.clone().sub(eye)), target, apart, nearest: 0.6 };
};

/** On the roof of the launch tower, at its edge above the rocket. */
export function onRoof(stage: Stage, middle?: number): Seat {
  const eye = onTowerTop();
  eye.y += 1.7;
  return standing(eye, new THREE.Vector3(0, 0, 0), stage, { apart: EYES_APART, nearest: 0.4, middle });
}

export const SEATS = {
  pad: standing(from(192, 300, 38), new THREE.Vector3(0, 0, 0), 'booster', { apart: 0.6, nearest: 5, middle: STACK_MIDDLE }),
  roof: onRoof('booster', STACK_MIDDLE),
  maxQ: alongside('booster', [-30, 16, 128], 0.36, STACK_MIDDLE),
  staging: alongside('booster', [4, 10, 92], 0.3, STACK_MIDDLE),
  catch: standing(from(246, 210, 96), new THREE.Vector3(0, 0, 0), 'booster', { apart: 0.5, nearest: 5 }),
  satellites: heldToShip([41, 13, 8], [28, 4, 0], EYES_APART),
  entry: alongside('ship', [48, 6, 52], 0.2),
  hull: heldToShip([30, 6.6, 8.5], [4, 0, 6], EYES_APART),
  home: onRoof('ship'),
} satisfies Record<string, Seat>;
