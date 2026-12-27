/** Round domes: the ball, its lining, and shutters that run over the top or part sideways. */

import type { Kit } from '../kit';
import { LIGHT_GREY, matt, painted, type Surface } from '../surfaces';
import { addArch, addBall, lowerBall, type Slit } from './dome-parts';
import type { EnclosureParts } from './observatory';

export const DOOR = painted('#6d777c');
const INSIDE = matt('#8f9497');
/** How far walls reach into sloping ground. */
export const INTO_GROUND = -7;

export const centred = (kit: Kit, height: number, build: (kit: Kit) => void) => kit.at([0, height, 0], 0, build);

export interface RoundDome {
  radius: number;
  /** Height of the middle of the ball, and of its lower edge. */
  middle: number;
  foot: number;
  slit: Slit;
  skin: Surface;
  /** Turn of one upright seam of the skin about the vertical, from the east towards the south, radians. */
  firstSeam?: number;
}

/** Ball, lower edge and lining. */
export function addRoundDome({ turning, opened }: EnclosureParts, { radius, middle, foot, slit, skin, firstSeam = 0 }: RoundDome): void {
  centred(turning, middle, kit => {
    addBall(kit, skin, radius, slit, { firstSeam });
    kit.shell(skin, lowerBall(radius, foot - middle), { sides: 96, start: firstSeam });
  });
  centred(opened, middle, kit => {
    const lining = radius - 0.45;
    addBall(kit, INSIDE, lining, slit, { isInside: true });
    kit.shell(INSIDE, lowerBall(lining, foot - middle), { sides: 72, isInside: true });
    // Ribs that carry the skin
    for (const x of [-0.42, -0.62, 0.42, 0.62]) {
      const r = Math.sqrt(1 - x * x) * (lining - 0.15);
      addArch(kit, LIGHT_GREY, { x: x * lining, width: 0.3, inner: r - 0.45, outer: r, angles: [2, 178] });
    }
  });
}

/** A shutter that runs up and over the top on rails along both edges of the slit. */
export function addShutter({ shut, opened }: EnclosureParts, { radius, middle, slit }: RoundDome, skin: Surface, { lift = 0.35, segments = 1 }: { lift?: number; segments?: number } = {}): void {
  const [low, high] = [slit.from - 2, slit.to + 3];
  const seams = (kit: Kit, from: number, to: number) => {
    addArch(kit, skin, { x: 0, width: slit.width + 0.5, inner: Math.sqrt(radius ** 2 - (slit.width / 2) ** 2) - 0.1, outer: radius + lift, angles: [from, to] });
    for (let k = 1; k < segments; k++) {
      const at = from + ((to - from) * k) / segments;
      addArch(kit, LIGHT_GREY, { x: 0, width: slit.width + 0.4, inner: radius + lift - 0.05, outer: radius + lift + 0.12, angles: [at - 0.4, at + 0.4] });
    }
  };
  centred(shut, middle, kit => seams(kit, low, high));
  centred(opened, middle, kit => seams(kit, high - 6, Math.min(176, high - 6 + (high - low))));
}

/** Two curved shutters that meet in the middle and slide apart. */
export function addPartingShutters({ shut, opened }: EnclosureParts, { radius, middle, slit }: RoundDome, skin: Surface, { lift, angles }: { lift: number; angles: readonly [number, number] }): void {
  const half = slit.width / 2;
  const width = half + 0.45;
  const inner = Math.sqrt(radius ** 2 - half ** 2) - 0.1;
  for (const [kit, offset] of [[shut, 0], [opened, half + 0.3]] as const) {
    centred(kit, middle, () => {
      for (const side of [-1, 1]) addArch(kit, skin, { x: side * (width / 2 + offset), width: width - 0.03, inner, outer: radius + lift, angles });
    });
  }
}
