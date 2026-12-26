/** What stands where at a landing place. Scene axes: x = east, y = up, z = south, in metres from the main craft. */

import * as THREE from 'three';
import { LANDED_MODELS, type LandedModel } from '@/lib/landing/landed-models';
import type { LandingGround, LoadedLanding, SkyPlace } from '@/lib/landing/landing-data';
import { getBody } from '@/lib/solar/bodies';
import type { Labelled } from '../sites/label-board';
import type { Framing } from '../sites/stage';

export interface LandedItem extends Labelled {
  /** The craft's id. */
  key: string;
  model?: LandedModel;
  /** File in public/models/ of what is shown. */
  file?: string;
  /** Metres: its widest side and its height. */
  size?: LandedModel['size'];
  /** Stands as the ground slopes, with its front in the right direction. */
  quaternion: THREE.Quaternion;
}

const FEET_APART_M = 4;
const PIN_VIEW: Omit<Framing, 'target'> = { radius: 60, elevation: 0.5 };
const LOW_VIEW = 0.16;
const UP = new THREE.Vector3(0, 1, 0);
const FRONT = new THREE.Vector3(1, 0, 0); // of a model

function slopeAt(ground: LandingGround, east: number, north: number): THREE.Quaternion {
  const half = FEET_APART_M / 2;
  const rise = (de: number, dn: number) => (ground.heightAt(east + de, north + dn) - ground.heightAt(east - de, north - dn)) / FEET_APART_M;
  return new THREE.Quaternion().setFromUnitVectors(UP, new THREE.Vector3(-rise(half, 0), 1, rise(0, half)).normalize());
}

/** A front whose real direction is not known looks towards the Sun, so that it can be seen. */
function headingOf(model: LandedModel | undefined, sun: SkyPlace): THREE.Quaternion {
  const azimuth = THREE.MathUtils.degToRad(model?.heading ?? sun.azimuth);
  return new THREE.Quaternion().setFromUnitVectors(FRONT, new THREE.Vector3(Math.sin(azimuth), 0, -Math.cos(azimuth)));
}

/** `isLandingDay`: before parts of it flew home. */
export function buildLandedStage({ details, ground }: LoadedLanding, isLandingDay: boolean): LandedItem[] {
  return details.craft.map(({ id, at: [east, north] }) => {
    const model = LANDED_MODELS[id];
    const shown = (!isLandingDay && model?.leftBehind) || model;
    return {
      key: id,
      name: getBody(id)?.name ?? id,
      model,
      file: shown?.file,
      size: shown?.size,
      position: new THREE.Vector3(east, ground.heightAt(east, north), -north),
      labelHeight: shown?.size[1] ?? 0,
      quaternion: slopeAt(ground, east, north).multiply(headingOf(model, details.sun)),
    };
  });
}

export function framingOf({ position, size }: LandedItem): Framing {
  if (!size) return { target: position.clone(), ...PIN_VIEW };
  const [across, tall] = size;
  return { target: position.clone().setY(position.y + tall * 0.45), radius: Math.max(across, tall) * 0.62, elevation: LOW_VIEW };
}
