/** One visit in VR: its clock, the visitor's head, and what stands in front of their eyes. */

import * as THREE from 'three';
import { newLook } from '@/lib/starship/director';
import { newVrPlayer, type VrShot } from '@/lib/starship/vr-cut';
import type { Fit } from '@/lib/vr/fit';
import { HeadTracker } from '@/lib/vr/head-tracker';
import { coverOf, eyePixels, eyesFor, VIEWERS, windowLens } from '@/lib/vr/optics';
import type { EyesPlan } from '../vr/eyes';
import { VrGuide } from './vr-guide';

/** Behind the lenses of a viewer, or as a window that is held up and moved around. */
export type VrMode = 'viewer' | 'window';

/** What a picture has to cover, and for two eyes how it is split. */
export interface VrLens { fov: number; aspect: number; pixelHeight: number; plan: EyesPlan | null }

/** Millimetres from the tray of a viewer to the middle of its lenses, less the frame of the phone below the screen. */
const LENS_HEIGHT = 35 - 4;
/** A small screen, or the bars of the browser, must not push the picture out of sight. */
const [LOWEST, HIGHEST] = [0.36, 0.64];
const STEEPEST = 1.45; // radians up or down with a finger

const UP = new THREE.Vector3(0, 1, 0);
const byHand = new THREE.Quaternion();
const tilt = new THREE.Euler(0, 0, 0, 'YXZ');

export class VrSession {
  readonly player = newVrPlayer();
  /** Turned with a finger. */
  readonly look = newLook();
  /** Only behind a viewer: elsewhere the page itself has room for words. */
  readonly guide: VrGuide | null;
  shot: VrShot | null = null;
  private readonly tracker = new HeadTracker();
  private hasFront = false;

  constructor(readonly mode: VrMode, readonly fit: Fit, font: string, leave: () => void) {
    this.guide = mode === 'viewer' ? new VrGuide(font, this.player, { recentre: () => this.recentre(), leave }) : null;
  }

  /** The phone tells how it is held. */
  get hasSensors(): boolean { return this.tracker.isAlive; }

  recentre(): void {
    this.tracker.recentre();
    Object.assign(this.look, newLook());
  }

  /** How the head is turned from straight ahead. */
  head(out: THREE.Quaternion): THREE.Quaternion {
    const { look, tracker } = this;
    look.pitch = THREE.MathUtils.clamp(look.pitch, -STEEPEST, STEEPEST);
    if (!tracker.isAlive) return out.setFromEuler(tilt.set(look.pitch, -look.yaw, 0));
    if (!this.hasFront) {
      this.hasFront = true;
      tracker.recentre();
    }
    return tracker.now(out).premultiply(byHand.setFromAxisAngle(UP, -look.yaw));
  }

  /** @param size of the picture in CSS pixels; @param mostPixels that the phone can draw in time for both eyes */
  lensFor({ width, height }: { width: number; height: number }, pixelRatio: number, mostPixels: number): VrLens {
    const aspect = width / height;
    if (this.mode === 'window') return { fov: windowLens(aspect), aspect, pixelHeight: height * pixelRatio, plan: null };
    const { viewer: id, pointsPerMm } = this.fit;
    const viewer = VIEWERS[id];
    const screen = { width: width / pointsPerMm, height: height / pointsPerMm };
    const lensHeight = THREE.MathUtils.clamp(LENS_HEIGHT, screen.height * LOWEST, screen.height * HIGHEST);
    const eyes = eyesFor(viewer, { ...screen, lensHeight });
    const pixels = eyePixels(eyes, { width: width * pixelRatio, height: height * pixelRatio }, mostPixels);
    const cover = coverOf(eyes);
    const coverHeight = 2 * Math.tan(THREE.MathUtils.degToRad(cover.fov / 2));
    return { ...cover, pixelHeight: (pixels.height / eyes.height) * coverHeight, plan: { eyes, viewer, ...pixels } };
  }

  close(): void {
    this.tracker.close();
    this.guide?.dispose();
  }
}
