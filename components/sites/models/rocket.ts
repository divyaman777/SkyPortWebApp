/** Builds a rocket from its published sizes: see lib/sites/rocket-shapes.ts. */

import * as THREE from 'three';
import { SHUTTLE, type Band, type Boosters, type Flag, type RocketPaint, type RocketShape } from '@/lib/sites/rocket-shapes';
import { Assembly, DARK, paint, ring, STEEL, type Point } from './assembly';

const PAINTS: Record<RocketPaint, THREE.MeshStandardMaterial> = {
  white: paint('#f1f2f0', { roughness: 0.42 }),
  soot: paint('#8f8b86', { roughness: 0.7 }),
  black: paint('#1b1d1f', { roughness: 0.55 }),
  grey: paint('#8e959a', { roughness: 0.55, metalness: 0.15 }),
  pale: paint('#d9dcdb', { roughness: 0.5 }),
  steel: paint('#c4c8ca', { roughness: 0.24, metalness: 0.95 }),
  foam: paint('#b4642c', { roughness: 0.95 }),
  ochre: paint('#d69a45', { roughness: 0.9 }),
  orange: paint('#d9661f', { roughness: 0.55 }),
  red: paint('#c3272b', { roughness: 0.5 }),
  brick: paint('#a63d2f', { roughness: 0.6 }),
  blue: paint('#2a6fbd', { roughness: 0.5 }),
  navy: paint('#1f2f63', { roughness: 0.5 }),
  green: paint('#5d7f55', { roughness: 0.6 }),
  bronze: paint('#a86c3c', { roughness: 0.38, metalness: 0.65 }),
  silver: paint('#b7bdc0', { roughness: 0.35, metalness: 0.7 }),
  yellow: paint('#e0b12e', { roughness: 0.55 }),
  sky: paint('#6fb1dd', { roughness: 0.5 }),
};
const NOZZLE = paint('#4b4742', { roughness: 0.42, metalness: 0.75, bothSides: true });
const HEAT_TILES = paint('#16181a', { roughness: 0.85 });

const SEGMENTS = 56;
const SEAM_WIDTH = 0.07;
const [EAST, SOUTH] = [Math.PI / 2, 0]; // directions a cylinder patch is centred on

// ─── Decals ──────────────────────────────────────────────────

const decals = new Map<string, THREE.MeshStandardMaterial>();

function decal(key: string, width: number, height: number, draw: (context: CanvasRenderingContext2D) => void): THREE.MeshStandardMaterial {
  let material = decals.get(key);
  if (!material) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    draw(canvas.getContext('2d')!);
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 8;
    material = new THREE.MeshStandardMaterial({ map, transparent: true, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -2 });
    decals.set(key, material);
  }
  return material;
}

/** A piece of a cylinder that hugs the body, `width` metres wide. */
function patch(build: Assembly, material: THREE.Material, bodyDiameter: number, width: number, height: number, base: number, direction: number): void {
  const radius = (bodyDiameter / 2) * 1.004;
  const angle = Math.min(Math.PI * 1.2, width / radius);
  build.at(material, new THREE.CylinderGeometry(radius, radius, height, 20, 1, true, direction - angle / 2, angle), [0, base + height / 2, 0]);
}

const LETTER_PIXELS = 96;
/** Letters stacked one under the other, as painted on many rockets. */
function lettering(text: string, color: string): THREE.MeshStandardMaterial {
  return decal(`${text}${color}`, LETTER_PIXELS, LETTER_PIXELS * text.length, context => {
    context.fillStyle = color;
    context.font = `bold ${LETTER_PIXELS * 0.92}px Helvetica, Arial, sans-serif`;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    [...text].forEach((letter, k) => context.fillText(letter, LETTER_PIXELS / 2, LETTER_PIXELS * (k + 0.54), LETTER_PIXELS * 0.86));
  });
}

type Stripes = readonly string[];
const stripes = (context: CanvasRenderingContext2D, colors: Stripes, w: number, h: number) => colors.forEach((color, k) => {
  context.fillStyle = color;
  context.fillRect(0, (k * h) / colors.length, w, h / colors.length + 1);
});
function star(context: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, points = 5, inner = 0.4): void {
  context.fillStyle = color;
  context.beginPath();
  for (let k = 0; k < points * 2; k++) {
    const [angle, reach] = [(k * Math.PI) / points - Math.PI / 2, k % 2 ? r * inner : r];
    context.lineTo(x + Math.cos(angle) * reach, y + Math.sin(angle) * reach);
  }
  context.fill();
}
const disc = (context: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) => {
  context.fillStyle = color;
  context.beginPath();
  context.arc(x, y, r, 0, 2 * Math.PI);
  context.fill();
};

const FLAGS: Record<Flag, (context: CanvasRenderingContext2D, w: number, h: number) => void> = {
  us: (c, w, h) => {
    stripes(c, Array.from({ length: 13 }, (_, k) => (k % 2 ? '#ffffff' : '#b22234')), w, h);
    c.fillStyle = '#3c3b6e';
    c.fillRect(0, 0, w * 0.4, (h * 7) / 13);
    for (let row = 0; row < 5; row++) for (let k = 0; k < 6; k++) star(c, w * (0.035 + k * 0.066), h * (0.06 + row * 0.105), h * 0.028, '#ffffff');
  },
  cn: (c, w, h) => {
    stripes(c, ['#de2910'], w, h);
    star(c, w / 6, h / 4, h * 0.15, '#ffde00');
    [[1 / 3, 0.1], [0.4, 0.2], [0.4, 0.35], [1 / 3, 0.45]].forEach(([x, y]) => star(c, x * w, y * h, h * 0.05, '#ffde00'));
  },
  in: (c, w, h) => { stripes(c, ['#ff9933', '#ffffff', '#138808'], w, h); disc(c, w / 2, h / 2, h * 0.14, '#000080'); disc(c, w / 2, h / 2, h * 0.11, '#ffffff'); disc(c, w / 2, h / 2, h * 0.03, '#000080'); },
  jp: (c, w, h) => { stripes(c, ['#ffffff'], w, h); disc(c, w / 2, h / 2, h * 0.3, '#bc002d'); },
  ru: (c, w, h) => stripes(c, ['#ffffff', '#0039a6', '#d52b1e'], w, h),
  kr: (c, w, h) => {
    stripes(c, ['#ffffff'], w, h);
    disc(c, w / 2, h / 2, h * 0.25, '#cd2e3a');
    c.fillStyle = '#0047a0';
    c.beginPath();
    c.arc(w / 2, h / 2, h * 0.25, 0.5, Math.PI + 0.5);
    c.fill();
  },
  il: (c, w, h) => {
    stripes(c, ['#ffffff'], w, h);
    c.fillStyle = '#0038b8';
    c.fillRect(0, h * 0.1, w, h * 0.14);
    c.fillRect(0, h * 0.76, w, h * 0.14);
    star(c, w / 2, h / 2, h * 0.17, '#0038b8', 6, 0.58);
  },
  ir: (c, w, h) => stripes(c, ['#239f40', '#ffffff', '#da0000'], w, h),
};
const flagMaterial = (country: Flag) => decal(`flag-${country}`, 192, 128, context => FLAGS[country](context, 192, 128));

// ─── Parts ───────────────────────────────────────────────────

/** Rounded profile of a nose cone, from its widest point up. */
function ogive(length: number, radius: number, steps = 14, sharpness = 1.9): [number, number][] {
  return Array.from({ length: steps + 1 }, (_, k) => {
    const t = k / steps;
    return [radius * (1 - t ** sharpness) ** (1 / 1.35), length * t];
  });
}

const at = (profile: readonly (readonly [number, number])[], base: number): [number, number][] => profile.map(([r, y]) => [r, y + base]);

function seam(build: Assembly, diameter: number, height: number): void {
  const r = diameter / 2;
  build.lathe(DARK, [[r, height - SEAM_WIDTH / 2], [r * 1.003, height], [r, height + SEAM_WIDTH / 2]], [0, 0, 0], SEGMENTS);
}

function band(build: Assembly, diameter: number, [height, width, color]: Band, centre: Point = [0, 0, 0]): void {
  const r = (diameter / 2) * 1.003;
  build.lathe(PAINTS[color], [[r, height], [r, height + width]], centre, SEGMENTS);
}

/** Bell nozzles in rings: one in the middle and the rest around it. */
function addEngines(build: Assembly, count: number, diameter: number, nozzle: number, centre: Point = [0, 0, 0]): void {
  if (count === 0) return;
  const rings = count === 1 ? [1] : count <= 5 ? [count] : count === 7 ? [1, 6] : count === 9 ? [1, 8] : [3, 10, 20];
  const outer = diameter / 2;
  rings.forEach((amount, k) => {
    const radius = amount === 1 ? 0 : (outer * 0.72 * (k + (rings[0] === 1 ? 0 : 1))) / (rings.length - (rings[0] === 1 ? 1 : 0));
    const bell = Math.min(outer * 0.46, amount === 1 && rings.length === 1 ? outer * 0.5 : (radius * Math.PI) / amount * 0.86 || outer * 0.2);
    ring(amount, radius, 0, Math.PI / 4).forEach(([x, , z]) => {
      build.lathe(NOZZLE, [[bell, 0], [bell * 0.86, nozzle * 0.35], [bell * 0.55, nozzle * 0.8], [bell * 0.3, nozzle * 1.15]], [centre[0] + x, centre[1], centre[2] + z], 20);
    });
  });
}

/** Leans its tip towards the core, as the strap-on boosters of many rockets do. */
const shearTowards = (angle: number, share: number, base: number): THREE.Matrix4 => {
  const [x, z] = [Math.cos(angle) * share, Math.sin(angle) * share];
  return new THREE.Matrix4().set(1, x, 0, -x * base, 0, 1, 0, 0, 0, z, 1, -z * base, 0, 0, 0, 1);
};

function addBoosters(build: Assembly, { count, length, diameter, paint: color, tip, tipPaint = color, base = 0, start = 0, bands = [] }: Boosters, coreDiameter: number): void {
  const r = diameter / 2;
  const reach = coreDiameter / 2 + r + 0.12;
  for (let k = 0; k < count; k++) {
    const angle = THREE.MathUtils.degToRad(start) + (k / count) * 2 * Math.PI;
    const [dx, dz] = [Math.cos(angle), Math.sin(angle)];
    const centre: Point = [dx * reach, base, dz * reach];
    if (tip === 'soyuz') {
      // Tapered blocks whose tips meet the core
      const lean = shearTowards(angle, -(reach - coreDiameter / 2 - 0.25) / length, 0).setPosition(dx * reach, base, dz * reach);
      build.add(PAINTS[color], new THREE.LatheGeometry([[r * 0.96, 0.8], [r, 2.2], [r * 0.86, 7], [r * 0.5, 14.5], [0.18, length]].map(([x, y]) => new THREE.Vector2(x, y)), 40), lean);
      build.add(PAINTS.black, new THREE.LatheGeometry([[r * 1.005, 1.1], [r * 1.005, 1.5]].map(([x, y]) => new THREE.Vector2(x, y)), 40), lean);
      addEngines(build, 4, diameter * 0.8, 0.9, centre);
      continue;
    }
    const nose = Math.min(length * 0.2, diameter * 1.9);
    const nozzle = Math.min(1.4, diameter * 0.35);
    const straight = length - nose;
    build.lathe(PAINTS[color], [[r, nozzle], [r, straight]], centre, 40);
    build.lathe(DARK, [[0, nozzle], [r, nozzle]].reverse() as [number, number][], centre, 40);
    const lean = tip === 'slanted' ? shearTowards(angle, -(r * 0.92) / nose, 0) : new THREE.Matrix4();
    lean.setPosition(centre[0], base + straight, centre[2]);
    build.add(PAINTS[tipPaint], new THREE.LatheGeometry(ogive(nose, r, 12, 1.5).map(([x, y]) => new THREE.Vector2(x, y)), 40), lean);
    bands.forEach(([height, width, bandColor]) => band(build, diameter, [height, width, bandColor], centre));
    seamAt(build, diameter, centre, straight);
    addEngines(build, 1, diameter * 1.1, nozzle, centre);
    // Struts to the core
    for (const y of [straight * 0.12, straight * 0.94]) {
      build.beam(STEEL, [dx * (coreDiameter / 2 - 0.05), base + y, dz * (coreDiameter / 2 - 0.05)], [dx * (reach - r + 0.1), base + y, dz * (reach - r + 0.1)], 0.3);
    }
  }
}
function seamAt(build: Assembly, diameter: number, centre: Point, height: number): void {
  const r = diameter / 2;
  build.lathe(DARK, [[r, height - SEAM_WIDTH / 2], [r * 1.004, height], [r, height + SEAM_WIDTH / 2]], centre, 40);
}

function addNose(build: Assembly, { length, diameter, paint: color, kind = 'fairing' }: RocketShape['nose'], base: number, below: number): void {
  const r = diameter / 2;
  const skin = PAINTS[color];
  if (kind === 'orion') return addOrion(build, base, length, diameter);
  if (kind === 'apollo') return addApollo(build, base, length, diameter);
  if (kind === 'crew') return addCrewShroud(build, base, length, diameter, below);
  const shoulder = diameter > below + 0.05 ? Math.min(length * 0.16, (diameter - below) * 1.1) : 0; // widens from the stage below
  const cap = kind === 'pointed' ? Math.min(length, diameter * 1.75) : Math.min(length * 0.72, diameter * 1.15);
  const straight = length - cap;
  build.lathe(skin, [[below / 2, base], [r, base + shoulder], ...at(ogive(cap, r, 16, kind === 'pointed' ? 1.55 : 2), base + straight)], [0, 0, 0], SEGMENTS);
  // The two halves of the shell part along this line
  for (const z of [-1, 1]) build.beam(PAINTS.grey, [0, base + shoulder, z * r * 1.0005], [0, base + straight, z * r * 1.0005], 0.06);
  if (straight > shoulder + 1) seam(build, diameter, base + straight);
}

/** NASA's Orion spacecraft under its launch abort tower. */
function addOrion(build: Assembly, base: number, length: number, diameter: number): void {
  const r = diameter / 2;
  const tower = length * 0.46;
  const cover = length * 0.3;
  const module = length - tower - cover;
  build.lathe(PAINTS.white, [[r, base], [r, base + module]], [0, 0, 0], SEGMENTS);
  build.lathe(PAINTS.white, [[r, base + module], [r * 0.93, base + module + cover * 0.3], [r * 0.62, base + module + cover * 0.72], [r * 0.24, base + module + cover]], [0, 0, 0], SEGMENTS);
  build.lathe(PAINTS.white, [[r * 0.2, base + module + cover], [r * 0.17, base + length - 1.8], [0.02, base + length]], [0, 0, 0], 24);
  seam(build, diameter, base + module);
  ring(4, r * 0.24, base + module + cover + tower * 0.16, Math.PI / 4).forEach(([x, y, z]) => build.tube(NOZZLE, [x, y, z], [x * 1.5, y - 0.9, z * 1.5], 0.16, 0.28, 12));
}

/** The Apollo spacecraft: service module, command module under its cover, escape tower. */
function addApollo(build: Assembly, base: number, length: number, diameter: number): void {
  const r = diameter / 2;
  const [service, command] = [length * 0.29, length * 0.21];
  const top = base + service + command;
  build.lathe(PAINTS.silver, [[r, base], [r, base + service]], [0, 0, 0], SEGMENTS);
  build.lathe(PAINTS.white, [[r, base + service], [r * 0.52, top - 0.7], [r * 0.22, top]], [0, 0, 0], SEGMENTS);
  seam(build, diameter, base + service);
  const motor = base + length - 5.6;
  build.lattice(PAINTS.white, [0, top - 0.6, 0], motor - top + 0.6, 1.5, 0.7, 4, 0.12);
  build.lathe(PAINTS.white, [[0.34, motor], [0.34, base + length - 0.9], [0.02, base + length]], [0, 0, 0], 20);
}

/** Shenzhou's shroud, with four folded grid fins and an escape tower. */
function addCrewShroud(build: Assembly, base: number, length: number, diameter: number, below: number): void {
  const r = diameter / 2;
  const tower = length * 0.36;
  const body = length - tower;
  build.lathe(PAINTS.white, [[below / 2, base], [r, base + 1], [r, base + body * 0.7], [r * 0.6, base + body * 0.92], [0.4, base + body]], [0, 0, 0], SEGMENTS);
  build.lathe(PAINTS.white, [[0.38, base + body], [0.38, base + length - 1.6], [0.5, base + length - 1.5], [0.02, base + length]], [0, 0, 0], 20);
  ring(4, r + 0.1, base + body * 0.34, Math.PI / 4).forEach(([x, y, z]) => build.box(PAINTS.grey, [x, y, z], [1.7, 1.9, 0.14], Math.atan2(x, z)));
  seam(build, diameter, base + body * 0.36);
}

/** A waffle of thin walls, folded against the body. */
function addGridFins(build: Assembly, { count, height, size }: NonNullable<RocketShape['gridFins']>, diameter: number): void {
  const r = diameter / 2 + size * 0.09;
  ring(count, r, height, Math.PI / 4).forEach(([x, y, z]) => {
    const turn = Math.atan2(x, z);
    const place = (u: number, v: number): Point => [x + Math.cos(turn) * u, y + v, z - Math.sin(turn) * u];
    const cells = 5;
    for (let k = 0; k <= cells; k++) {
      const offset = (k / cells - 0.5) * size;
      build.beam(DARK, place(offset, -size * 0.6), place(offset, size * 0.6), size * 0.045);
      build.beam(DARK, place(-size / 2, offset * 1.2), place(size / 2, offset * 1.2), size * 0.045);
    }
  });
}

function addLegs(build: Assembly, { count, length, paint: color }: NonNullable<RocketShape['legs']>, diameter: number): void {
  const r = diameter / 2;
  ring(count, 1, 0, 0).forEach(([x, , z]) => {
    const turn = Math.atan2(x, z);
    build.box(PAINTS[color], [x * (r + 0.13), 1.4 + length * 0.42, z * (r + 0.13)], [diameter * 0.3, length * 0.84, 0.42], turn);
    build.box(PAINTS[color], [x * (r + 0.1), 1.2 + length * 0.9, z * (r + 0.1)], [diameter * 0.16, length * 0.22, 0.34], turn);
  });
}

function addFins(build: Assembly, { count, size, paint: color }: NonNullable<RocketShape['fins']>, diameter: number, base: number): void {
  const outline = new THREE.Shape([[0, 0], [size, 0], [size, size * 0.42], [0, size * 1.25]].map(([x, y]) => new THREE.Vector2(x, y)));
  for (let k = 0; k < count; k++) {
    const angle = (k / count) * 2 * Math.PI + (count === 4 ? Math.PI / 4 : 0);
    const geometry = new THREE.ExtrudeGeometry(outline, { depth: size * 0.07, bevelEnabled: false });
    const place = new THREE.Matrix4().makeRotationY(-angle).multiply(new THREE.Matrix4().makeTranslation(diameter / 2 - 0.05, base, -size * 0.035));
    build.add(PAINTS[color], geometry, place);
  }
}

/** The upper stage that comes back: black tiles on one side, two flaps at each end. */
function addShip(build: Assembly, base: number, height: number, noseLength: number, diameter: number): void {
  const r = (diameter / 2) * 1.004;
  const top = height - noseLength;
  build.at(HEAT_TILES, new THREE.CylinderGeometry(r, r, top - base, 40, 1, true, EAST - Math.PI / 2, Math.PI), [0, (base + top) / 2, 0]);
  const points = ogive(Math.min(noseLength, diameter * 1.75), r, 16, 1.55).map(([x, y]) => new THREE.Vector2(x, y + top + noseLength - Math.min(noseLength, diameter * 1.75)));
  build.add(HEAT_TILES, new THREE.LatheGeometry([new THREE.Vector2(r, top), ...points], 40, EAST - Math.PI / 2, Math.PI));
  for (const side of [-1, 1]) {
    build.box(HEAT_TILES, [0.5, base + 6.5, side * (diameter / 2 + 2)], [0.5, 12, 4.4]);
    build.box(HEAT_TILES, [1.2, top + 4.6, side * (diameter / 2 + 0.9)], [0.45, 6.2, 3.4]);
  }
}

// ─── The rocket ──────────────────────────────────────────────

/** The rocket standing on its engines at the origin. */
export function buildRocket(shape: RocketShape): THREE.Group {
  const build = new Assembly();
  const { height, nozzle, engines, sections, nose } = shape;
  const known = sections.reduce((sum, [length]) => sum + (length === 'rest' ? 0 : length), 0);
  const rest = height - nozzle - nose.length - known;

  let y = nozzle;
  let below = sections[0][1];
  build.lathe(DARK, [[below / 2, y], [0, y]], [0, 0, 0], SEGMENTS);
  for (const [stated, diameter, color, topDiameter = diameter] of sections) {
    const length = stated === 'rest' ? rest : stated;
    const collar: [number, number][] = Math.abs(diameter - below) > 0.02 ? [[below / 2, y]] : [];
    build.lathe(PAINTS[color], [...collar, [diameter / 2, y + (collar.length ? 0.01 : 0)], [topDiameter / 2, y + length]], [0, 0, 0], SEGMENTS);
    if (y > nozzle) seam(build, below, y);
    y += length;
    below = topDiameter;
  }
  addNose(build, nose, y, below);

  const core = sections[0][1];
  const widthAt = (level: number): number => {
    let top = nozzle;
    for (const [stated, diameter] of sections) {
      top += stated === 'rest' ? rest : stated;
      if (level < top) return diameter;
    }
    return nose.diameter;
  };
  shape.bands?.forEach(item => band(build, widthAt(item[0]), item));
  shape.quarters?.forEach(([level, width, color, isShifted]) => {
    const diameter = widthAt(level);
    for (const turn of [0, Math.PI]) patch(build, PAINTS[color], diameter, (diameter * Math.PI) / 4, width, level, turn + (isShifted ? Math.PI / 2 : 0));
  });
  if (shape.boosters) addBoosters(build, shape.boosters, core);
  addEngines(build, engines, core, nozzle);
  if (shape.gridFins) addGridFins(build, shape.gridFins, core);
  if (shape.legs) addLegs(build, shape.legs, core);
  if (shape.fins) addFins(build, shape.fins, core, nozzle);
  if (shape.ship) addShip(build, shape.ship.base, height, nose.length, core);
  else build.box(PAINTS.pale, [0, nozzle + (y - nozzle) * 0.45, -(core / 2 + 0.05)], [core * 0.07, (y - nozzle) * 0.84, 0.16]); // cable duct

  if (shape.lettering) {
    const { text, base, size, paint: color } = shape.lettering;
    const ink = `#${PAINTS[color].color.getHexString()}`;
    for (const direction of [SOUTH, SOUTH + Math.PI]) patch(build, lettering(text, ink), widthAt(base), size, size * text.length, base, direction);
  }
  if (shape.flag) {
    const diameter = widthAt(shape.flag.height);
    const width = diameter * 0.62;
    for (const direction of [SOUTH, SOUTH + Math.PI]) patch(build, flagMaterial(shape.flag.country), diameter, width, (width * 2) / 3, shape.flag.height, direction);
  }
  return build.build();
}

// ─── Space Shuttle ───────────────────────────────────────────

const TANK_TO_BOOSTER = 6.36; // between their axes: 250.5 inches
const BELLY_GAP = 1.1;
const ORBITER_BASE = 3.4;

/** Tank and boosters as they stood on the launch platform. The orbiter's place is on the south side, as at Launch Complex 39. */
export function buildShuttleStack(): THREE.Group {
  const build = new Assembly();
  const { height, tank, booster } = SHUTTLE;
  const [r, base] = [tank.diameter / 2, height - tank.length];
  build.lathe(PAINTS.foam, [[0, base], [r * 0.55, base + 0.7], [r * 0.9, base + 2], [r, base + 3.6], [r, height - 14.5], ...at(ogive(14.5, r, 18, 1.55), height - 14.5)], [0, 0, 0], SEGMENTS);
  for (const side of [-1, 1]) {
    const centre: Point = [side * TANK_TO_BOOSTER, 0, 0];
    const b = booster.diameter / 2;
    const body = booster.length - 5.2;
    build.lathe(NOZZLE, [[b * 0.98, 0], [b * 0.6, 2]], centre, 32);
    build.lathe(PAINTS.white, [[b * 1.36, 0.7], [b, 3.4], [b, body], [b * 0.9, body + 1.4], [b * 0.36, body + 4.6], [0.02, booster.length]], centre, 40);
    for (const share of [0.28, 0.5, 0.72]) seamAt(build, booster.diameter, centre, booster.length * share);
    band(build, booster.diameter, [body - 3, 0.7, 'black'], centre);
    build.beam(PAINTS.white, [side * r * 0.98, body - 1, 0], [side * (TANK_TO_BOOSTER - b), body - 1, 0], 0.5);
    build.beam(PAINTS.white, [side * r * 0.98, base + 3.4, 0], [side * (TANK_TO_BOOSTER - b), base + 3.4, 0], 0.4);
  }
  // Struts from the tank to the orbiter, and the oxygen pipe
  build.beam(PAINTS.foam, [0, base + 31, r * 0.9], [0, base + 29.6, r + BELLY_GAP + 0.6], 0.3);
  for (const x of [-2, 2]) build.beam(PAINTS.pale, [x, base + 4, r * 0.8], [x, base + 3, r + BELLY_GAP + 0.4], 0.4);
  build.tube(PAINTS.foam, [-1.9, base + 3, r * 0.94], [-1.9, height - 13, r * 0.94], 0.24, 0.24, 10);

  return build.build();
}

/** Nose up, belly to the tank. */
export function orbiterPose(orbiter: THREE.Object3D): { quaternion: THREE.Quaternion; position: THREE.Vector3 } {
  const [nose, back, span] = [new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0)];
  const quaternion = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(nose, back, span));
  const trial = orbiter.clone(true);
  trial.position.set(0, 0, 0);
  trial.quaternion.copy(quaternion);
  const { min } = new THREE.Box3().setFromObject(trial);
  return { quaternion, position: new THREE.Vector3(0, ORBITER_BASE - min.y, SHUTTLE.tank.diameter / 2 + BELLY_GAP - min.z) };
}
