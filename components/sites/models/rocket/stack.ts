/** Builds any rocket from its entry in lib/sites/rocket-shapes.ts: stages, boosters, nose, ducts and markings. */

import * as THREE from 'three';
import { ENGINES, type EngineGroup, type EngineSpec } from '@/lib/sites/rocket-engines';
import type { Boosters, Emblem, Fin, Flag, Lettering, RocketPaint, RocketShape, Strip } from '@/lib/sites/rocket-shapes';
import { addCrewShroud } from './crew-shroud';
import { addEngines } from './engines';
import { around, spread, type Kit, type Point, type Profile } from './kit';
import { EMBLEMS, FLAGS, text, turned } from './logos';
import type { Markings } from './markings';
import { bluntOgive, doubleCone, raised, roundedCone } from './noses';
import {
  addBand, addCover, addDuct, addFeedLine, addFin, addGridFin, addHeatShield, addJoint, addSplitLine, addStrut, addTruss, addVents, FINISHES, riveted, type Finish,
} from './parts';

/** One section of the body, where it ended up. */
export interface Level {
  base: number; top: number; radius: number; topRadius: number; paint: RocketPaint;
  /** How far ribs stand out from it: paint goes on top of them. */
  proud: number;
}

export interface Bench {
  kit: Kit;
  marks: Markings;
  shape: RocketShape;
  levels: Level[];
}

const SEGMENTS = 80;
const RIB = { depth: 0.03, sunk: 0.012, clear: 0.022 };

export function levelsOf({ height, nozzle, sections, nose }: RocketShape): Level[] {
  const known = sections.reduce((sum, [length]) => sum + (length === 'rest' ? 0 : length), 0);
  const rest = height - nozzle - nose.length - known;
  let base = nozzle;
  return sections.map(([stated, diameter, paint, topDiameter = diameter, wall]) => {
    const level = { base, top: base + (stated === 'rest' ? rest : stated), radius: diameter / 2, topRadius: topDiameter / 2, paint, proud: wall === 'ribbed' ? RIB.clear : 0 };
    base = level.top;
    return level;
  });
}

/** Radius of the body at a height, up to where the nose begins. */
export function radiusAt(levels: readonly Level[], height: number, beyond: number): number {
  const level = levels.find(({ top }) => height < top);
  if (!level) return beyond;
  const share = Math.max(0, (height - level.base) / (level.top - level.base));
  return level.radius + (level.topRadius - level.radius) * share + level.proud;
}

/** Where the engines pass through the heat shield. */
const cuffsOf = (groups: readonly EngineGroup[], depth: number): { place: Point; radius: number }[] =>
  groups.flatMap(({ engine, count, radius = 0, start = 0, drop = 0 }) => {
    const spec: EngineSpec = ENGINES[engine];
    const throat = spec.exit / 2 / Math.sqrt(spec.ratio);
    const share = Math.min(1, (depth + drop) / spec.bell);
    const width = throat + (spec.exit / 2 - throat) * Math.sqrt(1 - share);
    const chambers: readonly Point[] = spec.chambers ? spread(spec.chambers.count, spec.chambers.start).map(heading => around(spec.chambers!.radius, heading)) : [[0, 0, 0]];
    return spread(count, start).flatMap(heading => {
      const [x, , z] = around(radius, heading);
      return chambers.map(([dx, , dz]) => ({ place: [x + dx, 0, z + dz] as const, radius: width }));
    });
  });

/** Stages, one on the other. `special` gives sections, by their place in the list, a surface that is no plain paint. */
export function addBody({ kit, shape, levels }: Bench, special: Record<number, Finish> = {}): void {
  levels.forEach(({ base, top, radius, topRadius, paint }, k) => {
    const wall = shape.sections[k][4];
    const finish = special[k] ?? (wall === 'riveted' ? riveted(FINISHES[paint]) : FINISHES[paint]);
    const below = levels[k - 1];
    if (wall === 'truss') {
      addTruss(kit, finish[1], [radius - 0.06, topRadius - 0.06], base, top - base, 16, 0.045);
      // The dome of the stage below and the engine bay of the one above
      kit.revolve('blanket', '#6e6a62', [...bluntOgive(radius * 0.93, (top - base) * 0.42, radius * 0.5, 8)].map(([r, y]) => [r, y + base] as const), { segments: 40 });
      kit.revolve('blanket', '#3a3835', [[0, top - 0.02], [topRadius * 0.96, top - 0.02]], { segments: 40 });
      return;
    }
    if (wall === 'ribbed') kit.ribs(finish[0], finish[1], [radius - RIB.sunk, topRadius - RIB.sunk], base, top - base, Math.round(radius * 32), RIB.depth);
    const shelf: Profile = below && Math.abs(below.topRadius - radius) > 0.01 ? [[below.topRadius, base]] : [];
    kit.revolve(finish[0], finish[1], [...shelf, [radius, base], [topRadius, top]], { segments: SEGMENTS });
    if (below && shape.sections[k - 1][4] !== 'truss') addJoint(kit, Math.min(below.topRadius, radius) + Math.max(below.proud, levels[k].proud), base, special[k - 1] ? '#6f6a65' : FINISHES[paint][1]);
  });
  addHeatShield(kit, levels[0].radius, shape.nozzle, cuffsOf(shape.engines, shape.nozzle));
  addEngines(kit, shape.engines, 0);
}

/** How a nose narrows: the length of that part in diameters, its rounded tip in radii, and its curve. */
const NOSES = {
  ogive: { cap: 1.25, tip: 0.42, curve: bluntOgive },
  pointed: { cap: 1.75, tip: 0.08, curve: bluntOgive },
  cone: { cap: 1.4, tip: 0.12, curve: roundedCone },
  'double-cone': { cap: 1.3, tip: 0.32, curve: doubleCone },
};

function noseOutline({ kind, length, diameter, tip, cap: stated }: RocketShape['nose'], below: number): { outline: Profile; shoulder: number; straight: number } {
  const r = diameter / 2;
  const shoulder = r > below + 0.03 ? Math.min(length * 0.2, (r - below) * 2.2) : 0; // widens from the stage below
  const nose = NOSES[kind && kind in NOSES ? kind as keyof typeof NOSES : 'ogive'];
  const cap = Math.min(length - shoulder, stated ?? diameter * nose.cap);
  const straight = length - cap;
  const wall: Profile = shoulder ? [[below, 0], [r, shoulder]] : [[r, 0]];
  return { outline: [...wall, ...raised(nose.curve(r, cap, tip ?? r * nose.tip), straight)], shoulder, straight };
}

/** The shell around the payload: two halves that fall away in space. */
export function addFairing(bench: Bench): void {
  const { kit, shape, levels } = bench;
  const { nose } = shape;
  if (nose.kind === 'crew') return addCrewShroud(bench);
  const last = levels[levels.length - 1];
  const { outline, shoulder, straight } = noseOutline(nose, last.topRadius);
  const base = last.top;
  const [name, hex] = FINISHES[nose.paint];
  kit.revolve(name, hex, raised(outline, base), { segments: SEGMENTS });
  addJoint(kit, last.topRadius, base, hex);
  if (straight > shoulder + 0.8) addJoint(kit, nose.diameter / 2, base + straight, hex);
  for (const heading of [90, 270]) addSplitLine(kit, raised(outline, base), heading, hex);
  if (straight > shoulder + 0.6) addVents(kit, nose.diameter / 2, base + shoulder + Math.min(0.6, (straight - shoulder) * 0.12), 12, nose.diameter * 0.018, hex);
}

const inkOf = (paint: RocketPaint): string => FINISHES[paint][1];

export function addLettering(marks: Markings, radius: (height: number) => number, { text: words, base, size, paint, run = 'stacked', pitch = size * 1.08, headings = [0, 180] }: Lettering): void {
  const letters = [...words];
  for (const heading of headings) {
    if (run === 'stacked') {
      letters.forEach((letter, k) => {
        if (letter === ' ') return;
        const foot = base + (letters.length - 1 - k) * pitch;
        // A dash between letters that stand on each other is upright
        marks.place(`${letter}-${paint}-${size}`, text(letter === '-' ? '|' : letter, inkOf(paint)), [size * 0.92, size], { radius: radius(foot), topRadius: radius(foot + size), heading, base: foot });
      });
      continue;
    }
    const long = letters.length * size * 0.78;
    const box = run === 'across' ? [long, size] as const : [size, long] as const;
    const draw = text(words, inkOf(paint));
    marks.place(`${words}-${paint}-${size}-${run}`, run === 'across' ? draw : turned(draw), box, { radius: radius(base), topRadius: radius(base + box[1]), heading, base });
  }
}

export function addFlag(marks: Markings, radius: (height: number) => number, country: Flag, height: number, width: number, headings: readonly number[]): void {
  const tall = (width * 2) / 3;
  for (const heading of headings) {
    marks.place(`flag-${country}-${width.toFixed(1)}`, FLAGS[country], [width, tall], { radius: radius(height), topRadius: radius(height + tall), heading, base: height });
  }
}

function addEmblem(marks: Markings, radius: (height: number) => number, { name, base, width, height, headings = [0, 180] }: Emblem): void {
  for (const heading of headings) marks.place(name, EMBLEMS[name], [width, height], { radius: radius(base), topRadius: radius(base + height), heading, base });
}

/** Marks for the tracking cameras: two rows of squares by turns, or one row of dashes. */
function addStrip(kit: Kit, radius: number, { heading, from, to, width, paint, pattern }: Strip): void {
  const [name, hex] = FINISHES[paint];
  const isChecked = pattern === 'checks';
  const [across, up] = [THREE.MathUtils.radToDeg((isChecked ? width / 2 : width) / radius), isChecked ? width / 2 : width * 3.4];
  const count = Math.floor((to - from) / up);
  for (let k = 0; k < count; k++) {
    if (!isChecked && k % 2) continue;
    const middle = isChecked ? heading + (k % 2 ? 0.5 : -0.5) * across : heading;
    kit.revolve(name, hex, [[radius + 0.005, from + k * up], [radius + 0.005, from + (k + 1) * up]], { segments: Math.ceil(720 / across), heading: middle, span: across });
  }
}

const finShape = ({ root, tip, span, sweep }: Fin) => ({ root, tip, span, sweep, thickness: Math.max(0.07, root * 0.055) });

/** Leans the tip of a nose cone towards the core. */
const leanTowardsCore = (perMetre: number): THREE.Matrix4 => new THREE.Matrix4().set(1, 0, 0, 0, 0, 1, 0, 0, 0, -perMetre, 1, 0, 0, 0, 0, 1);

/** One strap-on booster standing at the origin; the core is on its north side. */
function addBooster(kit: Kit, marks: Markings, boosters: Boosters): void {
  const { length, diameter, paint, tip, tipPaint = paint, engines, nozzle, skirt = diameter, bands = [], joints = [], strips = [], lettering = [], fin, tipLength = diameter * 2 } = boosters;
  const [r, foot] = [diameter / 2, skirt / 2];
  const [name, hex] = FINISHES[paint];
  const straight = length - tipLength;
  const flare: Profile = skirt > diameter ? [[foot, nozzle], [foot, nozzle + 0.25], [r, nozzle + (foot - r) * 3.2 + 0.25]] : [[r, nozzle]];
  kit.revolve(name, hex, [...flare, [r, straight]], { segments: 48 });
  addHeatShield(kit, foot, nozzle, cuffsOf(engines, nozzle));
  addEngines(kit, engines, 0);
  const outline = tip === 'cone' || tip === 'leaning' ? roundedCone(r, tipLength, r * 0.24) : bluntOgive(r, tipLength, r * (tip === 'ogive' ? 0.3 : 0.18));
  const [tipName, tipHex] = FINISHES[tipPaint];
  kit.within(new THREE.Matrix4().makeTranslation(0, straight, 0).multiply(leanTowardsCore(tip === 'slanted' ? (r * 0.82) / tipLength : tip === 'leaning' ? (r * 0.62) / tipLength : 0)), () => {
    kit.revolve(tipName, tipHex, outline, { segments: 48 });
  });
  addJoint(kit, r, straight, tipHex, 48);
  joints.forEach(height => addJoint(kit, r, height, hex, 48));
  bands.forEach(([height, width, color]) => addBand(kit, r, height, width, color, r, 48));
  strips.forEach(strip => addStrip(kit, r, strip));
  lettering.forEach(line => addLettering(marks, () => r, line));
  if (fin) addFin(kit, FINISHES[paint], 0, r, nozzle + 0.05, finShape(fin));
  addDuct(kit, FINISHES[paint], 118, r, nozzle + (skirt > diameter ? 1.4 : 0.5), straight - 0.3, r * 0.22, r * 0.09);
}

export function addBoosters({ kit, marks, shape, levels }: Bench): void {
  const { boosters } = shape;
  if (!boosters) return;
  const { count, diameter, base = 0, start = 90, length, tipLength = diameter * 2, skirt = diameter, gap = 0.16 } = boosters;
  const core = levels[0].radius;
  const reach = core + Math.max(diameter / 2, skirt / 2 - 0.05) + gap;
  for (const heading of spread(count, start)) {
    const centre = around(reach, heading, base);
    const place = new THREE.Matrix4().makeRotationY(THREE.MathUtils.degToRad(heading)).setPosition(...centre);
    kit.within(place, () => marks.within(place, () => addBooster(kit, marks, boosters)));
    if (!gap) continue;
    // Thrust goes in at the top; the lower struts only keep it in line
    const [low, high] = [base + length * 0.1, base + length - tipLength * 1.06];
    for (const side of [-1, 1]) {
      addStrut(kit, '#d4d6d6', around(core - 0.04, heading + side * 16, low), around(reach - diameter * 0.34, heading + side * 5, low), 0.05);
      addStrut(kit, '#d4d6d6', around(core - 0.04, heading + side * 12, high + 0.4), around(reach - diameter * 0.36, heading + side * 4, high), 0.065);
    }
    kit.box('riveted', '#d4d6d6', around(core + 0.08, heading, high + 0.3), [diameter * 0.3, 0.7, 0.24], heading);
  }
}

/** Main ducts, painted like the wall they run on, unless the rocket lists its own. */
function addDucts({ kit, shape, levels }: Bench): void {
  if (shape.ducts) {
    for (const { heading, from, to, width, depth, paint, isPipe } of shape.ducts) {
      const radius = Math.max(radiusAt(levels, from, 0), radiusAt(levels, to - 0.01, 0));
      const finish = FINISHES[paint ?? levels.find(({ top }) => from < top)?.paint ?? 'white'];
      if (isPipe) addFeedLine(kit, finish, heading, radius, from, to, width / 2);
      else addDuct(kit, finish, heading, radius, from, to, width, depth);
    }
    return;
  }
  levels.forEach(({ base, top, radius, topRadius, paint }, k) => {
    if (top - base < 3 || Math.abs(radius - topRadius) > 0.02 || shape.sections[k][4]) return;
    addDuct(kit, FINISHES[paint], 180, radius, base + 0.35, top - 0.35, radius * 0.2, radius * 0.07);
    if (radius > 1) addDuct(kit, FINISHES[paint], 66, radius, base + 0.35, top - 0.35, radius * 0.1, radius * 0.05);
  });
}

/** The parts that any rocket may have, in the order they are listed in its entry. */
export function addFittings(bench: Bench): void {
  const { kit, marks, shape, levels } = bench;
  const [core, noseRadius] = [levels[0].radius, shape.nose.diameter / 2];
  const at = (height: number) => radiusAt(levels, height, noseRadius);
  addDucts(bench);
  shape.bands?.forEach(([height, width, paint]) => {
    const [low, high] = [at(height), at(height + width)];
    const isStep = Math.abs(low - high) < 0.03; // half on ribs, half beside them
    addBand(kit, isStep ? Math.max(low, high) : low, height, width, paint, isStep ? Math.max(low, high) : high);
  });
  if (shape.gridFins) {
    const { count, height, size } = shape.gridFins;
    for (const heading of spread(count, 45)) addGridFin(kit, heading, at(height), height - size * 0.7, { width: size, height: size * 1.4, depth: size * 0.14, cells: 7, hex: '#3b3c3e' });
  }
  if (shape.fins) {
    const { count, size, paint } = shape.fins;
    for (const heading of spread(count, 45)) addFin(kit, FINISHES[paint], heading, core, shape.nozzle, { root: size * 1.25, tip: size * 0.5, span: size, sweep: size * 0.75, thickness: size * 0.08 });
  }
  if (shape.legs) {
    const { count, length, paint } = shape.legs;
    const row = (share: number, halfWidth: number, depth: number) => ({ height: shape.nozzle + 0.2 + share * length, body: core, halfWidth: halfWidth * core, depth: depth * core });
    for (const heading of spread(count, 45)) {
      addCover(kit, FINISHES[paint], heading, [row(0, 0.46, 0.16), row(0.07, 0.52, 0.23), row(0.22, 0.5, 0.24), row(0.64, 0.3, 0.2), row(0.92, 0.14, 0.13), row(1, 0.08, 0.03)], 0.24);
      addCover(kit, FINISHES[paint], heading, [row(0.32, 0.11, 0.2), row(0.39, 0.13, 0.31), row(0.88, 0.11, 0.26), row(0.98, 0.06, 0.1)], 0.45);
    }
  }
  shape.strips?.forEach(strip => addStrip(kit, at(strip.from), strip));
  shape.emblems?.forEach(emblem => addEmblem(marks, at, emblem));
  shape.lettering?.forEach(lettering => addLettering(marks, at, lettering));
  if (shape.flag) addFlag(marks, at, shape.flag.country, shape.flag.height, shape.flag.width ?? noseRadius * 1.05, shape.flag.headings ?? [0, 180]);
}
