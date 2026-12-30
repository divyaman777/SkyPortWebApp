/**
 * room.ts
 *
 * On phones the 3D views fill the whole screen, and bars and sheets lie over
 * them. The room is the part that stays uncovered. A camera takes it as its
 * picture and draws on beyond its edges, so that what is looked at stays in the
 * middle of what can be seen, at the same size, while a sheet slides up and down.
 */

import type { PerspectiveCamera } from 'three';

/** What is covered on each side, in CSS pixels. */
export interface Insets { top: number; right: number; bottom: number; left: number }
/** A part of the window, in CSS pixels. */
export interface Area { left: number; top: number; width: number; height: number }

const NOTHING: Insets = { top: 0, right: 0, bottom: 0, left: 0 };
const SMALLEST_PX = 120; // a taller sheet covers the view rather than squeezing it
const EASE_PER_SECOND = 11;

/** Each covering part under its own name: the largest on each side counts. */
const covers = new Map<string, Partial<Insets>>();
let goal = NOTHING;
let current = NOTHING;

export function insetsOf(parts: Iterable<Partial<Insets>>): Insets {
  const insets = { ...NOTHING };
  for (const part of parts) {
    for (const side of Object.keys(insets) as (keyof Insets)[]) insets[side] = Math.max(insets[side], part[side] ?? 0);
  }
  return insets;
}

export function cover(name: string, insets: Partial<Insets> | null): void {
  if (insets) covers.set(name, insets);
  else covers.delete(name);
  goal = insetsOf(covers.values());
}

export const isCovered = (): boolean => covers.size > 0;

const smaller = (first: number, second: number, length: number): [number, number] => {
  const share = Math.min(1, Math.max(0, length - SMALLEST_PX) / Math.max(1, first + second));
  return [first * share, second * share];
};

export function areaWithin({ width, height }: { width: number; height: number }, insets: Insets): Area {
  const [left, right] = smaller(insets.left, insets.right, width);
  const [top, bottom] = smaller(insets.top, insets.bottom, height);
  return { left, top, width: width - left - right, height: height - top - bottom };
}

/** Moves the room towards what is uncovered now. Call once a frame, or without `delta` to jump there. */
export function advanceRoom(delta = Infinity): void {
  const share = 1 - Math.exp(-EASE_PER_SECOND * delta);
  const next = { ...goal };
  for (const side of Object.keys(next) as (keyof Insets)[]) {
    const step = (goal[side] - current[side]) * share;
    next[side] = Math.abs(goal[side] - current[side]) < 0.3 ? goal[side] : current[side] + step;
  }
  current = next;
}

/** The room as it is drawn in this frame. */
export const roomIn = (size: { width: number; height: number }): Area => areaWithin(size, current);
/** The room once every sheet has come to rest. */
export const nextRoomIn = (size: { width: number; height: number }): Area => areaWithin(size, goal);

/** Makes `room` the camera's picture, moved by a shift in pixels, while it goes on filling the canvas. */
export function aimAtRoom(camera: PerspectiveCamera, size: { width: number; height: number }, room: Area, shiftX = 0, shiftY = 0): void {
  const isWhole = room.width === size.width && room.height === size.height;
  if (isWhole && !shiftX && !shiftY) {
    if (!camera.view?.enabled) return;
    camera.aspect = size.width / size.height;
    camera.clearViewOffset();
    return;
  }
  camera.setViewOffset(room.width, room.height, -room.left - shiftX, -room.top - shiftY, size.width, size.height);
}
