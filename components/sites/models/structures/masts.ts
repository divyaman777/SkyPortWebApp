/** Lightning towers and water towers. The ones in Florida and at Wallops have the sizes a laser scan measured (scripts/sites/structures.mjs). */

import type { Point } from '../assembly';
import { Kit } from '../kit';
import { CONCRETE, DARK_GREY, GALVANISED, glass, painted, WHITE } from '../surfaces';
import { addFramework, taperingLegs, uprightLegs } from './framework';

const RED = painted('#a8372c');
const LAMP = glass('#b9c3c4');
const range = (count: number, valueAt: (k: number) => number) => Array.from({ length: count }, (_, k) => valueAt(k));

export interface LightningTowerSpec {
  kind: 'lightning-tower';
  height: number;
  isRedWhite?: boolean;
  /** Length of the rod on its top. */
  mast?: number;
  /** Width at the ground, for one whose lower half spreads like the foot of a trumpet. */
  base?: number;
  style?: 'lc-39b' | 'cape' | 'pole';
}

/** Three legs, a ring every 9.55 m, walkways round every fourth, and a white mast of glass fibre. */
function lc39bTower(kit: Kit, height: number): void {
  const [storey, steelTop] = [9.55, 145.8];
  const levels = [0, ...range(15, k => 10.3 + k * storey).filter(y => y < 144), steelTop];
  const legsAt = (y: number): Point[] => taperingLegs(3, steelTop, 14.6, 3.95)(y);
  addFramework(kit, GALVANISED, { legsAt, levels, leg: 0.62, beam: 0.4, brace: 0.34, bracing: 'peaks', isTubular: true });
  // Lighter ties halfway up each storey
  addFramework(kit, GALVANISED, { legsAt, levels: levels.slice(0, -1).map((y, k) => (y + levels[k + 1]) / 2), leg: 0.62, beam: 0.18, bracing: 'none', isTubular: true });
  for (const y of [39, 77.2, 115.4, 138]) {
    const corners = legsAt(y).map(([x, , z]) => [x * 1.16, z * 1.16] as const).reverse();
    kit.deck(GALVANISED, GALVANISED, corners, y);
  }
  kit.ladder(GALVANISED, [legsAt(0)[0][0], 0, 0.7], [legsAt(steelTop)[0][0], steelTop, 0.7], [1, 0, 0], true);
  kit.shell(GALVANISED, [[2.5, steelTop], [2.5, 154]], { sides: 24 }).shell(GALVANISED, [[2.6, 154], [1.2, 154.05]], { sides: 24, isInside: false });
  for (const y of range(4, k => steelTop + 1.6 + k * 2.1)) kit.shell(GALVANISED, [[2.5, y], [2.72, y], [2.72, y + 0.2], [2.5, y + 0.2]], { sides: 24 });
  kit.shell(WHITE, [[1.18, 154], [1.12, 178.2], [1.9, 178.3], [1.9, 178.9], [0, 179]], { sides: 24 });
  kit.pipe(GALVANISED, [0, 178, 0], [0, height, 0], 0.05);
  legsAt(0).forEach(([x, , z]) => kit.box(CONCRETE, [x, 0.4, z], [3.4, 1.6, 3.4]));
}

/** Three legs too, but slimmer: the four around each of the pads 40 and 41 at Cape Canaveral are all alike. */
function capeTower(kit: Kit, height: number): void {
  const steelTop = 82.6;
  const legsAt = taperingLegs(3, steelTop, 7.34, 2.5);
  addFramework(kit, GALVANISED, { legsAt, levels: [0, ...range(13, k => 5.65 + k * 6.08), steelTop], leg: 0.42, beam: 0.24, brace: 0.2, bracing: 'peaks', isTubular: true });
  for (const y of [42.1, 72.9, steelTop]) kit.deck(GALVANISED, GALVANISED, legsAt(y).map(([x, , z]) => [x * 1.25, z * 1.25] as const).reverse(), y);
  const [foot, top] = [legsAt(0)[0], legsAt(steelTop)[0]];
  kit.ladder(GALVANISED, [foot[0] - 0.3, 0, 0], [top[0] - 0.3, steelTop, 0], [-1, 0, 0]);
  kit.shell(WHITE, [[1.02, steelTop], [0.98, height - 1.2], [1.5, height - 1.1], [1.5, height - 0.8], [0, height - 0.7]], { sides: 24 });
  kit.pipe(GALVANISED, [0, height - 0.8, 0], [0, height, 0], 0.04);
  legsAt(0).forEach(([x, , z]) => kit.box(CONCRETE, [x, 0.2, z], [2.4, 1.2, 2.4]));
}

function pole(kit: Kit, height: number): void {
  kit.shell(GALVANISED, [[0.75, 0], [0.75, 0.25], [0.52, 0.3], [0.16, height - 5]], { sides: 20 });
  kit.pipe(GALVANISED, [0, height - 5, 0], [0, height, 0], 0.07, { endRadius: 0.03 });
  kit.shell(CONCRETE, [[1.3, -1], [1.3, 0.35], [0, 0.35]], { sides: 24 });
}

/** Four legs that spread below the waist, half way up, and hardly taper above it. */
function flaredLegs(height: number, base: number): (y: number) => Point[] {
  const [waist, waistReach] = [height * 0.5, base * 0.21 * Math.SQRT2];
  const lower = taperingLegs(4, waist, (base / 2) * Math.SQRT2, waistReach, Math.PI / 4);
  const upper = taperingLegs(4, height - waist, waistReach, base * 0.15 * Math.SQRT2, Math.PI / 4);
  return y => (y <= waist ? lower(y) : upper(y - waist).map(([x, , z]): Point => [x, y, z]));
}

export function buildLightningTower({ height, isRedWhite, mast = height * 0.16, base, style }: LightningTowerSpec): Kit {
  const kit = new Kit();
  if (style) {
    ({ 'lc-39b': lc39bTower, cape: capeTower, pole })[style](kit, height);
    return kit;
  }
  const steelTop = height - mast;
  const foot = Math.max(1.6, height * 0.04);
  const storeys = Math.round(steelTop / 5.6);
  const legsAt = base ? flaredLegs(steelTop, base) : taperingLegs(4, steelTop, foot * Math.SQRT2, Math.max(0.5, foot * 0.24) * Math.SQRT2, Math.PI / 4);
  const sections = isRedWhite ? 7 : 1;
  for (let k = 0; k < sections; k++) {
    const levels = range(storeys + 1, s => (steelTop * s) / storeys).filter((_, s) => s >= Math.round((storeys * k) / sections) && s <= Math.round((storeys * (k + 1)) / sections));
    addFramework(kit, isRedWhite ? (k % 2 ? WHITE : RED) : GALVANISED, { legsAt, levels, leg: 0.28, beam: 0.14, brace: 0.13, bracing: 'crossed' });
  }
  kit.ladder(GALVANISED, [0, 0, 0.3], [0, steelTop, 0.3], [0, 0, 1], false);
  const ledge = base ? 1.12 : 1.6;
  kit.deck(GALVANISED, GALVANISED, legsAt(steelTop).map(([x, , z]) => [x * ledge, z * ledge] as const).reverse(), steelTop);
  kit.pipe(WHITE, [0, steelTop, 0], [0, height, 0], 0.3, { endRadius: 0.09, sides: 14, isCapped: true });
  legsAt(0).forEach(([x, , z]) => kit.box(CONCRETE, [x, 0.15, z], [1.8, 0.9, 1.8]));
  return kit;
}

export interface WaterTowerSpec { kind: 'water-tower'; height: number; style?: 'lc-39' | 'wallops' }

const sphere = (centre: number, radius: number, squash = 1): [number, number][] =>
  range(25, k => -Math.PI / 2 + (k / 24) * Math.PI).map(a => [Math.max(0, Math.cos(a) * radius), centre + Math.sin(a) * radius * squash]);

/** A ball of 300,000 gallons on five legs, with the pipe that empties it in the middle. */
function lc39WaterTower(kit: Kit, height: number): void {
  const centre = 73.6;
  const levels = [0, 15.2, 29.9, 44.5, 59.2, centre];
  const legsAt = taperingLegs(5, centre, 10.4, 6.9);
  addFramework(kit, WHITE, { legsAt, levels: levels.slice(0, 5), leg: 0.75, beam: 0.5, brace: 0.09, bracing: 'crossed', isTubular: true });
  legsAt(59.2).forEach((foot, k) => {
    const [head, next] = [legsAt(centre)[k], (k + 1) % 5];
    kit.pipe(WHITE, foot, head, 0.375, { sides: 14 });
    kit.pipe(WHITE, foot, legsAt(centre - 2)[next], 0.045).pipe(WHITE, legsAt(59.2)[next], legsAt(centre - 2)[k], 0.045);
  });
  kit.shell(WHITE, sphere(centre, 6.75), { sides: 56 }).inTheOpen(WHITE);
  kit.shell(WHITE, [[2.6, 0], [2.6, 5.2], [1.25, 7], [1.25, 62], [2, 67.4]], { sides: 32 });
  kit.shell(WHITE, [[6.9, centre - 0.9], [8, centre - 0.9], [8, centre - 0.75], [6.7, centre - 0.75]], { sides: 40 });
  kit.railing(WHITE, taperingLegs(20, 1, 7.95, 7.95)(centre - 0.75).map(([x, , z]) => [x, centre - 0.75, z] as Point), { isClosed: true });
  kit.shell(WHITE, [[1.8, 80.2], [1.8, 81.4], [0, height]], { sides: 24 });
  kit.ladder(WHITE, [10.8, 0, 0], [7.6, centre - 0.8, 0], [1, 0, 0], true);
  legsAt(0).forEach(([x, , z]) => kit.shell(CONCRETE, [[1.2, -1], [1.2, 0.5], [0, 0.5]], { sides: 20, centre: [x, 0, z] }));
}

/** A drum with a domed top on four braced legs. */
function wallopsWaterTower(kit: Kit): void {
  const half = (y: number) => 8.3 - y * 0.0465;
  const legsAt = (y: number) => uprightLegs(half(y) * 2, half(y) * 2)(y);
  addFramework(kit, WHITE, { legsAt, levels: [0, 12.3, 25.2, 38.7, 52.7, 67.3], leg: 1, beam: 0.55, brace: 0.3, bracing: 'crossed', isTubular: true });
  legsAt(67.3).forEach((foot, k) => kit.pipe(WHITE, foot, legsAt(79)[k], 0.5, { sides: 14 }));
  kit.shell(WHITE, [[0, 70.5], [3.4, 71.4], [5.3, 74], [5.95, 77.2], [5.95, 82], [5.4, 84], [3.8, 85.3], [0, 86]], { sides: 56 }).inTheOpen(WHITE);
  kit.shell(WHITE, [[5.9, 78.4], [6.9, 78.4], [6.9, 78.6], [5.9, 78.6]], { sides: 48 });
  kit.railing(WHITE, taperingLegs(20, 1, 6.85, 6.85)(0).map(([x, , z]) => [x, 78.6, z] as Point), { isClosed: true });
  kit.shell(WHITE, [[1, 0], [1, 71.5]], { sides: 24 });
  kit.ladder(WHITE, [half(0) + 0.6, 0, 0], [6, 78.6, 0], [1, 0, 0], true);
  legsAt(0).forEach(([x, , z]) => kit.box(CONCRETE, [x, 0.2, z], [3, 1.2, 3]));
}

export function buildWaterTower({ height, style }: WaterTowerSpec): Kit {
  const kit = new Kit();
  if (style === 'lc-39') lc39WaterTower(kit, height);
  else if (style === 'wallops') wallopsWaterTower(kit);
  else {
    const radius = height * 0.085;
    const centre = height - radius - 1.4;
    const levels = range(6, k => (centre * k) / 5.6);
    const legsAt = taperingLegs(6, centre, radius * 1.45, radius * 1.02);
    addFramework(kit, WHITE, { legsAt, levels, leg: 0.7, beam: 0.4, brace: 0.12, bracing: 'crossed', isTubular: true });
    legsAt(levels[5]).forEach((foot, k) => kit.pipe(WHITE, foot, legsAt(centre)[k], 0.35, { sides: 12 }));
    kit.shell(WHITE, sphere(centre, radius), { sides: 56 }).inTheOpen(WHITE);
    kit.shell(WHITE, [[1.1, 0], [1.1, centre - radius * 0.9]], { sides: 24 });
    kit.shell(WHITE, [[1.2, centre + radius - 0.2], [1.2, centre + radius + 0.9], [0, height]], { sides: 20 });
    kit.ladder(WHITE, [radius * 1.5, 0, 0], [radius * 1.05, centre, 0], [1, 0, 0], true);
    legsAt(0).forEach(([x, , z]) => kit.box(CONCRETE, [x, 0.2, z], [2, 1, 2]));
  }
  return kit;
}

export interface LightTowerSpec { kind: 'light-tower'; height: number; base?: number; color?: string }

/** A lattice with a bank of floodlights at the top, turned to the rocket on its +x side. */
export function buildLightTower({ height, base = height * 0.13, color }: LightTowerSpec): Kit {
  const kit = new Kit();
  const steel = color ? painted(color) : GALVANISED;
  const lamps = height * 0.87;
  const storeys = Math.max(3, Math.round(lamps / 4.5));
  const legsAt = taperingLegs(4, lamps, (base / 2) * Math.SQRT2, 0.6 * Math.SQRT2, Math.PI / 4);
  addFramework(kit, steel, { legsAt, levels: range(storeys + 1, k => (lamps * k) / storeys), leg: 0.2, beam: 0.1, brace: 0.09, bracing: 'crossed' });
  kit.ladder(steel, [0, 0, 0.25], [0, lamps, 0.25], [0, 0, 1]);
  const [wide, rows] = [height * 0.15, 4];
  kit.deck(steel, steel, [[-0.9, wide / 2], [1, wide / 2], [1, -wide / 2], [-0.9, -wide / 2]], lamps);
  for (const z of [-wide / 2, wide / 2]) kit.bar(steel, [0.6, lamps, z], [0.6, height, z], 0.14);
  for (let row = 0; row < rows; row++) {
    const y = lamps + 0.7 + ((height - lamps - 0.9) * row) / (rows - 1);
    kit.bar(steel, [0.6, y, -wide / 2], [0.6, y, wide / 2], 0.1);
    for (let k = 0; k < 7; k++) {
      const z = (k / 6 - 0.5) * wide * 0.92;
      kit.pipe(DARK_GREY, [0.7, y + 0.1, z], [1.05, y, z], 0.18, { endRadius: 0.3, sides: 12 });
      kit.disc(LAMP, [1.06, y, z], [0.96, -0.28, 0], 0.29, 12);
    }
  }
  legsAt(0).forEach(([x, , z]) => kit.box(CONCRETE, [x, 0.1, z], [1.4, 0.8, 1.4]));
  return kit;
}
