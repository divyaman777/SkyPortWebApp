/** Outlines of nose cones, from their base (height 0) to the tip. */

import type { Profile } from './kit';

type Curve = [radius: number, height: number][];

/** Arc of a circle that is upright at the base and ends in a round tip of radius `tip`. */
export function bluntOgive(radius: number, length: number, tip: number, steps = 20): Curve {
  const shape = (sharpLength: number) => {
    const arc = (radius ** 2 + sharpLength ** 2) / (2 * radius);
    return { arc, centre: Math.sqrt(Math.max(0, (arc - tip) ** 2 - (arc - radius) ** 2)) };
  };
  // The sharp ogive that comes out `length` tall once its tip is rounded off
  let [short, long] = [radius, length * 4 + radius * 4];
  for (let k = 0; k < 40; k++) {
    const middle = (short + long) / 2;
    if (shape(middle).centre + tip < length) short = middle;
    else long = middle;
  }
  const { arc, centre } = shape(short);
  const touch = (centre * arc) / (arc - tip);
  const side: Curve = Array.from({ length: steps + 1 }, (_, k) => {
    const y = (touch * k) / steps;
    return [Math.sqrt(arc ** 2 - y ** 2) + radius - arc, y];
  });
  const start = Math.asin(Math.min(1, (touch - centre) / tip));
  const cap: Curve = Array.from({ length: 8 }, (_, k) => {
    const angle = start + ((Math.PI / 2 - start) * (k + 1)) / 8;
    return [tip * Math.cos(angle), centre + tip * Math.sin(angle)];
  });
  return [...side, ...cap];
}

/** A straight cone with a round tip. */
export function roundedCone(radius: number, length: number, tip: number): Curve {
  // Angle at which a ball of radius `tip`, touching the top, meets the straight side
  let [low, high] = [0, Math.PI / 2];
  for (let k = 0; k < 40; k++) {
    const angle = (low + high) / 2;
    const [r, y] = [tip * Math.cos(angle), length - tip + tip * Math.sin(angle)];
    if (r + y * Math.tan(angle) > radius) high = angle;
    else low = angle;
  }
  const cap: Curve = Array.from({ length: 8 }, (_, k) => {
    const angle = low + ((Math.PI / 2 - low) * k) / 7;
    return [tip * Math.cos(angle), length - tip + tip * Math.sin(angle)];
  });
  return [[radius, 0], ...cap];
}

/** Two cones of different slope and a round tip, as on many Russian and Chinese fairings. */
export function doubleCone(radius: number, length: number, tip: number): Curve {
  const [knee, share] = [radius * 0.72, 0.5];
  return [[radius, 0], ...roundedCone(knee, length * (1 - share), tip).map(([r, y]) => [r, y + length * share] as [number, number])];
}

export const raised = (profile: Profile, by: number): Profile => profile.map(([r, y]) => [r, y + by] as const);
