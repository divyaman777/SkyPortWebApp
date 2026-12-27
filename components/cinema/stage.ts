/** Where a poster and its film are drawn: a canvas of its own beside the site's globe, its film lab, and its typeface. */

import * as THREE from 'three';
import type { Sheet } from '@/lib/share/formats';
import { Darkroom } from './darkroom';

export interface Stage {
  gl: THREE.WebGLRenderer;
  room: Darkroom;
  sheet: Sheet;
  aspect: number;
  font: string;
  close: () => void;
}

const STORY_ASPECT = 1080 / 1920;
const rad = THREE.MathUtils.degToRad;

/** A lens is given by what a story shows from top to bottom. A post is as wide as a story, and shows less above and below. */
export const sameWidth = (fov: number, aspect: number): number => 2 * THREE.MathUtils.radToDeg(Math.atan((Math.tan(rad(fov / 2)) * STORY_ASPECT) / aspect));

/** From the camera towards a place in the picture, given in half widths from its middle. */
export function placeInPicture({ x, y }: { x: number; y: number }, fov: number): THREE.Vector3 {
  const halfWidth = Math.tan(rad(fov / 2)) * STORY_ASPECT;
  return new THREE.Vector3(x * halfWidth, y * halfWidth, -1).normalize();
}

/** @param scale below 1 for a weaker device */
export function openStage(sheet: Sheet, font: string, scale: number): Stage {
  const [width, height] = [Math.round(sheet.width * scale), Math.round(sheet.height * scale)];
  const gl = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  gl.setPixelRatio(1);
  gl.setSize(width, height, false);
  gl.autoClear = false;
  const room = new Darkroom(gl, width, height);
  return {
    gl, room, sheet, font, aspect: width / height,
    close: () => {
      room.close();
      gl.dispose();
      gl.forceContextLoss(); // browsers allow only a few at a time
    },
  };
}
