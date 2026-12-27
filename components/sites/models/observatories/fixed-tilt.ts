/**
 * fixed-tilt.ts
 *
 * The Hobby-Eberly Telescope and its southern sister SALT. Their mirrors of 91
 * segments always lean by the same angle under a ball of triangles, and a
 * tower beside the dome checks the segments. HET was measured in the USGS
 * laser scan of 2018; SALT's heights were measured in a photo against the
 * published width of its dome.
 */

import * as THREE from 'three';
import type { Point } from '../assembly';
import { Kit, mix, type Outline } from '../kit';
import { polygon } from '../mounts';
import { steerable, type SteerableModel } from '../steerable';
import { BLACK, CONCRETE, DARK_GREY, GALVANISED, GLASS, LIGHT_GREY, matt, OFF_WHITE, painted, sheeted, WHITE, type Surface } from '../surfaces';
import { addArc, addArch, addRing, bearingPolygon, circle, onWall, OUTWARDS } from './dome-parts';
import { enclosure, newEnclosure, type EnclosureModel, type EnclosureParts, type EnclosureSizes } from './observatory';
import { addFloor, addSegments } from './optical';
import { centred, INTO_GROUND } from './round-dome';

const DEGREE = Math.PI / 180;

// ─── What both have in common ────────────────────────────────

interface TiltedTelescope {
  mirror: number;
  floor: number;
  /** Height of the middle of the mirror above the floor. */
  rise: number;
  /** Elevation at which it always looks. */
  tilt: number;
  steel: Surface;
  /** The lattice under the segments. */
  lattice: Surface;
}

/** Only the whole telescope turns; a tracker above the mirror follows the star. */
function tiltedTelescope({ mirror, floor, rise, tilt, steel, lattice }: TiltedTelescope): SteerableModel {
  const [fixed, turning, tipping] = [new Kit(), new Kit(), new Kit()];
  const [axis, top] = [floor + rise, 13.4];
  addRing(fixed, CONCRETE, [4.6, 5.8], [floor, floor + 0.5]);
  turning.box(steel, [0, floor + 1.1, 0], [10.8, 1, 9.6]);
  for (const x of [-5, 5]) {
    turning.truss(steel, [x, floor + 1.4, 4.4], [x, axis + 1.6, 1.6], { width: 0.6, depth: 1.2, bays: 4, chord: 0.2 });
    turning.truss(steel, [x, floor + 1.4, -4.4], [x, axis - 1.4, -0.6], { width: 0.6, depth: 1.2, bays: 3, chord: 0.2 });
  }
  addSegments(tipping, { mirror: mirror + 1.2, focal: 13.08, axle: 0, segments: { rings: 5, open: 0, pitch: 1.006 } });
  // The steel under the segments is a flat lattice in three directions
  for (const [y, width] of [[-0.55, 0.16], [-1.9, 0.14]] as const) {
    for (let k = 0; k < 3; k++) {
      tipping.at([0, 0, 0], (k * Math.PI) / 3, kit => {
        for (const offset of [-3.6, -1.8, 0, 1.8, 3.6]) kit.bar(lattice, [-Math.sqrt(31 - offset ** 2), y, offset], [Math.sqrt(31 - offset ** 2), y, offset], width);
      });
    }
  }
  circle(12, 5.2, -1.9).forEach((p, k) => tipping.bar(lattice, p, circle(12, 5.4, -0.55)[(k + 1) % 12], 0.13));
  // Six legs and the ring that carries the tracker with its instrument
  const [low, high] = [circle(6, 6, -0.4), circle(6, 3.2, top)];
  low.forEach((p, k) => {
    tipping.pipe(steel, p, high[k], 0.24, { sides: 12 });
    tipping.pipe(steel, p, high[(k + 1) % 6], 0.16, { sides: 10 });
  });
  addRing(tipping, steel, [3, 3.5], [top - 0.3, top + 0.4], 6);
  tipping.bar(steel, [-3.2, top + 0.7, 0.8], [3.2, top + 0.7, 0.8], 0.5).bar(steel, [-3.2, top + 0.7, -0.8], [3.2, top + 0.7, -0.8], 0.5);
  tipping.pipe(BLACK, [0.4, top - 1.3, 0], [0.4, top + 1.8, 0], 0.85, { sides: 24, isCapped: true });
  const model = steerable({ fixed: fixed.build(), turning: turning.build(), tipping: tipping.build(), axis, height: axis + top, radius: 7 });
  return { ...model, aim: azimuth => model.aim(azimuth, tilt) };
}

/** How far a point lies on one side of a plane. */
type Side = (p: Point) => number;
const beyond = (side: Side): Side => p => -side(p);

/** The part of a flat outline that lies on one side of a plane. */
function cutAt(outline: readonly Point[], side: Side): Point[] {
  return outline.flatMap((p, k) => {
    const q = outline[(k + 1) % outline.length];
    const [a, b] = [side(p), side(q)];
    const kept: Point[] = a >= 0 ? [p] : [];
    return a * b >= 0 ? kept : [...kept, mix(p, q, a / (a - b))];
  });
}

interface GeodesicShutter {
  /** The shutter lies on the positive side of both. */
  edges: readonly [Side, Side];
  /** Whether a triangle with this middle can be a part of it. */
  reaches?: (middle: Point) => boolean;
  /** Its places about the middle of the ball. */
  shut: THREE.Matrix4;
  opened: THREE.Matrix4;
}

interface GeodesicDome {
  radius: number;
  /** Height of its widest ring, where it ends. */
  middle: number;
  shutter: GeodesicShutter;
  panel: Surface;
  lining: Surface;
  strut: Surface;
  /** Round caps over the joints. */
  cap?: Surface;
}

/** The upper half of a ball of triangles, five to each edge of an icosahedron; those that cross the widest ring end at it. */
function geodesicTriangles(radius: number): Point[][] {
  const { position } = new THREE.IcosahedronGeometry(radius, 4).attributes;
  const triangles = Array.from({ length: position.count / 3 }, (_, i) => [0, 1, 2].map((k): Point => [position.getX(i * 3 + k), position.getY(i * 3 + k), position.getZ(i * 3 + k)]));
  const isAbove = ([, y]: Point) => y > radius * 0.01;
  const raised = (p: Point): Point => {
    const reach = Math.hypot(p[0], p[2]) / radius;
    return isAbove(p) ? p : [p[0] / reach, 0, p[2] / reach];
  };
  return triangles.filter(corners => corners.some(isAbove)).map(corners => corners.map(raised));
}

/** Half a ball of triangles, cut along both edges of the shutter in front of the telescope. */
function addGeodesicDome({ turning, shut, opened }: EnclosureParts, { radius, middle, shutter, panel, lining, strut, cap }: GeodesicDome): void {
  const { edges: [first, second], reaches = () => true } = shutter;
  const upright = new THREE.Matrix4().makeTranslation(0, middle, 0);
  const [closed, back] = [shutter.shut, shutter.opened].map(place => upright.clone().multiply(place));
  const isCut = (p: Point, q: Point) => [first, second].some(side => Math.abs(side(p)) < 1e-6 && Math.abs(side(q)) < 1e-6);
  const pane = (kit: Kit, place: THREE.Matrix4, corners: readonly Point[], isLined: boolean) => kit.within(place, () => {
    for (let k = 1; k + 1 < corners.length; k++) {
      kit.facet(panel, corners[0], corners[k], corners[k + 1]);
      if (isLined) kit.facet(lining, corners[0], corners[k + 1], corners[k]);
    }
    corners.forEach((p, k) => {
      const q = corners[(k + 1) % corners.length];
      // Neighbours share an edge: only one of them draws its strut
      if (!isCut(p, q) && p[0] + p[1] * 7 + p[2] * 13 < q[0] + q[1] * 7 + q[2] * 13) kit.bar(strut, p, q, 0.16, 0.1, { up: p, isOpen: true });
    });
  });
  const joints = new Map<string, Point>();
  for (const corners of geodesicTriangles(radius)) {
    corners.forEach(corner => joints.set(corner.map(v => v.toFixed(2)).join(), corner));
    if (!reaches(corners.reduce((sum, p) => mix(sum, p, 0.5)))) {
      pane(turning, upright, corners, true);
      continue;
    }
    const inside = cutAt(corners, first);
    for (const part of [cutAt(corners, beyond(first)), cutAt(inside, beyond(second))]) if (part.length > 2) pane(turning, upright, part, true);
    const covered = cutAt(inside, second);
    if (covered.length < 3) continue;
    pane(shut, closed, covered, false);
    pane(opened, back, covered, true);
  }
  if (!cap) return;
  for (const joint of joints.values()) {
    const isOnShutter = first(joint) > 0 && second(joint) > 0 && reaches(joint);
    const top = joint.map(v => v * 1.012) as unknown as Point;
    for (const [kit, place] of isOnShutter ? [[shut, closed], [opened, back]] as const : [[turning, upright]] as const) {
      kit.within(place, () => kit.pipe(cap, joint, top, 0.3, { sides: 8 }).disc(cap, top, new THREE.Vector3(...joint).normalize().toArray(), 0.3, 8));
    }
  }
}

// ─── Hobby-Eberly Telescope ──────────────────────────────────

interface GabledHall {
  /** Along the hall from the middle of the tower. */
  from: number;
  to: number;
  half: number;
  eaves: number;
  ridge: number;
  /** Of its long axis, counter-clockwise from the south as seen from above. */
  turn: number;
}

function addGabledHall(kit: Kit, wall: Surface, roof: Surface, { from, to, half, eaves, ridge, turn }: GabledHall): void {
  kit.at([0, 0, 0], turn, () => {
    for (const side of [-1, 1]) {
      const wallFace: Point[] = [[side * half, INTO_GROUND, side > 0 ? to : from], [side * half, INTO_GROUND, side > 0 ? from : to], [side * half, eaves, side > 0 ? from : to], [side * half, eaves, side > 0 ? to : from]];
      kit.quad(wall, wallFace[0], wallFace[1], wallFace[2], wallFace[3]);
      const [low, high] = [side * (half + 0.4), eaves - 0.12];
      if (side > 0) kit.quad(roof, [low, high, to + 0.4], [low, high, from], [0, ridge, from], [0, ridge, to + 0.4]);
      else kit.quad(roof, [low, high, from], [low, high, to + 0.4], [0, ridge, to + 0.4], [0, ridge, from]);
      kit.bar(WHITE, [low, high - 0.05, to + 0.42], [0, ridge - 0.05, to + 0.42], 0.08, 0.3);
    }
    kit.quad(wall, [-half, INTO_GROUND, to], [half, INTO_GROUND, to], [half, eaves, to], [-half, eaves, to]);
    kit.facet(wall, [-half, eaves, to], [half, eaves, to], [0, ridge - 0.05, to]);
  });
}

export function het(sizes: EnclosureSizes): EnclosureModel {
  const { diameter, height, mirror } = sizes;
  const parts = newEnclosure();
  const { fixed, turning } = parts;
  const radius = diameter / 2;
  const middle = height - radius;
  const drum = 9.4;
  const panel = sheeted('#cdd2d4', { width: 40, height: 40, seam: 0.01, metalness: 0.6, roughness: 0.36, dirt: 0.25 });
  const strut = painted('#e3e6e4');
  const lining = matt('#a7a596');
  const wall = sheeted('#e6eae8', { width: 1, height: 6, rib: 0.25, ribDepth: 0.4, dirt: 0.3 });
  const edge = radius * 0.44;
  const shutter: GeodesicShutter = {
    edges: [([x]) => edge + x, ([x]) => edge - x],
    reaches: ([, y, z]) => Math.atan2(y, -z) < 100 * DEGREE,
    shut: new THREE.Matrix4(),
    // It runs back over the top
    opened: new THREE.Matrix4().makeRotationX(80 * DEGREE).scale(new THREE.Vector3(1.02, 1.02, 1.02)),
  };
  addGeodesicDome(parts, { radius, middle, shutter, panel, lining, strut });
  // Two rows of nearly upright triangles below the widest ring
  const folds = 30;
  const row = (k: number, r: number, y: number, shift: number): Point => {
    const angle = ((k + shift) / folds) * 2 * Math.PI;
    return [Math.cos(angle) * r, y, Math.sin(angle) * r];
  };
  for (const [low, lowRadius, high, highRadius, shift] of [[drum, radius - 0.5, 12.6, radius - 0.1, 0], [12.6, radius - 0.1, middle, radius, 0.5]] as const) {
    for (let k = 0; k < folds; k++) {
      const [a, b] = [row(k, lowRadius, low, shift), row(k + 1, lowRadius, low, shift)];
      const [c, d] = [row(k + 0.5, highRadius, high, shift), row(k + 1.5, highRadius, high, shift)];
      turning.triangle(panel, b, a, c).triangle(panel, b, c, d).triangle(lining, a, b, c).triangle(lining, b, d, c);
      for (const [p, q] of [[a, c], [b, c], [a, b]] as const) turning.bar(strut, p, q, 0.16, 0.1, { isOpen: true });
    }
  }
  addRing(turning, LIGHT_GREY, [radius - 0.5, radius + 0.55], [middle - 0.25, middle + 0.35], 60);
  centred(turning, middle, kit => {
    const reach = Math.sqrt(radius ** 2 - edge ** 2);
    for (const side of [-1, 1]) addArch(kit, LIGHT_GREY, { x: side * (edge + 0.1), width: 0.35, inner: reach - 0.3, outer: reach + 0.35, angles: [2, 172] });
  });
  // The round building: tall frames of slats that open for the wind
  const [sides, out] = [20, radius + 0.35];
  fixed.prism(OFF_WHITE, polygon(sides, out - 0.25), INTO_GROUND, drum - 0.5, null);
  for (let k = 0; k < sides; k++) {
    fixed.at([0, 0, 0], ((k + 0.5) / sides) * 2 * Math.PI, kit => {
      const width = 2 * out * Math.tan(Math.PI / sides);
      kit.bar(WHITE, [width / 2, 0, out], [width / 2, drum - 0.5, out], 0.5, 0.4, { up: [0, 0, 1] });
      kit.bar(WHITE, [0, 0, out + 0.05], [0, drum - 0.5, out + 0.05], 0.14, 0.3, { up: [0, 0, 1] });
      for (let y = 1.2; y < drum - 0.6; y += 1.25) kit.bar(WHITE, [-width / 2, y, out + 0.08], [width / 2, y, out + 0.08], 0.36, 0.1);
    });
  }
  addRing(fixed, WHITE, [radius - 0.8, radius + 0.7], [drum - 0.5, drum - 0.05], 60);
  addFloor(fixed, radius, 1);
  // Workshop to the south-east, entrance to the south-west, and the tower that checks the mirrors
  addGabledHall(fixed, wall, sheeted('#dfe3e2', { width: 0.6, height: 9, seam: 0.05, metalness: 0.2 }), { from: 11, to: 28, half: 7.2, eaves: 7.3, ridge: 10.6, turn: 45 * DEGREE });
  addGabledHall(fixed, WHITE, sheeted('#dfe3e2', { width: 0.6, height: 9, seam: 0.05, metalness: 0.2 }), { from: 11, to: 27, half: 5.2, eaves: 3.6, ridge: 7.1, turn: -26.6 * DEGREE });
  fixed.at([0, 0, 0], -26.6 * DEGREE, kit => kit.window(LIGHT_GREY, [0, 1.8, 27], [0, 0, 1], 6.4, 3.6, { panes: 6, bars: 1 }));
  fixed.at([0, 0, 0], 45 * DEGREE, kit => kit.box(LIGHT_GREY, [3, 1.6, 28.02], [3.6, 3.4, 0.12]));
  const tower: Point = [13, 0, -5.2];
  fixed.pipe(WHITE, [tower[0], INTO_GROUND, tower[2]], [tower[0], 26.6, tower[2]], 0.85, { sides: 20 });
  for (let k = 0; k < 3; k++) {
    const angle = (k / 3) * 2 * Math.PI + 0.4;
    fixed.pipe(WHITE, [tower[0] + Math.cos(angle) * 2.2, INTO_GROUND, tower[2] + Math.sin(angle) * 2.2], [tower[0] + Math.cos(angle) * 0.9, 22, tower[2] + Math.sin(angle) * 0.9], 0.16);
  }
  const ball = Array.from({ length: 13 }, (_, k): [number, number] => [Math.cos((k / 12 - 0.5) * Math.PI) * 2.3, Math.sin((k / 12 - 0.5) * Math.PI) * 2.3]);
  fixed.shell(WHITE, ball, { sides: 28, centre: [tower[0], 28.6, tower[2]] });
  return enclosure(parts, sizes, () => tiltedTelescope({ mirror, floor: 1, rise: 6.4, tilt: 55 * DEGREE, steel: painted('#dfe2dd'), lattice: painted('#1f6a63') }));
}

// ─── Southern African Large Telescope ────────────────────────

/** Fifteen flat walls; the bearing of one corner was read from photos. */
const [SALT_SIDES, SALT_CORNER] = [15, -12.4];
const SALT_WALL = 12.8;
/** From the middle of the building to the middle of a wall. */
const SALT_FACE = SALT_WALL * Math.cos(Math.PI / SALT_SIDES);
/** Heights of the round ledge on top of the walls. */
const [SALT_LEDGE_LOW, SALT_LEDGE] = [15, 15.6];
/** From the outline on the map: east and south of the middle of the dome. */
const SALT_TOWER: Point = [12.8, 0, -7];
const ANNEXE_ROOF = 6.2;

function addSaltWalls(kit: Kit): void {
  const wall = sheeted('#eef0f0', { width: 2 * SALT_WALL * Math.sin(Math.PI / SALT_SIDES), height: 3.37, seam: 0.03, roughness: 0.5, dirt: 0.2 });
  const outline = bearingPolygon(SALT_SIDES, SALT_WALL, SALT_CORNER);
  kit.prism(wall, outline, INTO_GROUND, SALT_LEDGE_LOW, null);
  kit.prism(matt('#8f9497'), [...outline].reverse().map(([x, z]) => [x * 0.97, z * 0.97] as const), 1, SALT_LEDGE, null);
  addRing(kit, painted('#a3a8a8'), [SALT_WALL - 1.1, SALT_WALL + 0.32], [SALT_LEDGE_LOW, SALT_LEDGE], 60);
  const [frame, slats] = [painted('#b9bebf'), painted('#7f878a')];
  for (let k = 0; k < SALT_SIDES; k++) {
    const bearing = SALT_CORNER + ((k + 0.5) * 360) / SALT_SIDES;
    const isBehindAnnexe = bearing > 40 && bearing < 110;
    onWall(kit, bearing, () => {
      for (const y of isBehindAnnexe ? [14.2, 11.1, 8] : [14.2, 11.1, 8, 4.7]) {
        kit.window(frame, [0, y, -SALT_FACE], OUTWARDS, 2.25, 1.05, { panes: 2, bars: 4, pane: slats });
      }
    });
  }
}

/** The stair to the first floor, the double door beside it and the smaller doors, each on its own wall. */
function addSaltDoors(kit: Kit): void {
  const [out, white] = [-SALT_FACE, painted('#e3e6e6')];
  onWall(kit, 143.6, () => {
    const [near, far, high] = [out - 0.05, out - 1.3, 3.8];
    kit.door(white, LIGHT_GREY, [1.6, high, out], OUTWARDS, 1, 2.1);
    kit.deck(GALVANISED, DARK_GREY, [[0.6, near], [2.6, near], [2.6, far], [0.6, far]], high, { rails: [1, 2] });
    kit.stair(GALVANISED, DARK_GREY, [-2.4, 1.9, (near + far) / 2], [0.6, high, (near + far) / 2], 1);
    kit.deck(GALVANISED, DARK_GREY, [[-4.2, near], [-2.4, near], [-2.4, far], [-4.2, far]], 1.9, { rails: [2] });
    kit.stair(GALVANISED, DARK_GREY, [-7.3, -0.1, (near + far) / 2], [-4.2, 1.9, (near + far) / 2], 1);
    for (const x of [0.7, 2.5]) kit.bar(DARK_GREY, [x, -2, far], [x, high, far], 0.12);
    kit.bar(DARK_GREY, [0.7, 0.2, far], [2.5, high - 0.3, far], 0.08).bar(DARK_GREY, [2.5, 0.2, far], [0.7, high - 0.3, far], 0.08);
  });
  onWall(kit, 167.6, () => {
    for (const x of [-0.95, 0.95]) kit.box(white, [x, 1.3, out - 0.03], [1.85, 2.8, 0.1]);
    kit.chain(DARK_GREY, [[-2.7, 0, out - 0.3], [-2.7, 3.1, out - 0.3], [2.6, 3.1, out - 0.3], [2.6, 0, out - 0.3]], 0.12);
  });
  onWall(kit, -0.4, () => {
    kit.door(white, LIGHT_GREY, [-1.5, 0, out], OUTWARDS, 1.8, 2.2);
    kit.window(LIGHT_GREY, [-1.5, 1.3, out - 0.07], OUTWARDS, 0.9, 1.2);
  });
  onWall(kit, -72.4, () => kit.door(white, LIGHT_GREY, [0, 0, out], OUTWARDS, 0.9, 2.1));
}

/** The low building round the foot of the tower: the visitors' entrance under a flat wall, and a glazed one behind. */
function addSaltAnnexe(kit: Kit): void {
  const wall = sheeted('#eef0f0', { width: 2.1, height: 3.1, seam: 0.03, dirt: 0.2 });
  const round = bearingPolygon(12, 4.35, 97.5).slice(0, 9).map(([x, z]) => [x + SALT_TOWER[0], z + SALT_TOWER[2]] as const);
  const [foot, head] = [[12.3, 3.4], round[0]] as const;
  const length = Math.hypot(head[0] - foot[0], head[1] - foot[1]);
  const along = [(head[0] - foot[0]) / length, (head[1] - foot[1]) / length] as const;
  const onFront = (share: number, inwards: number) => [foot[0] + along[0] * length * share + along[1] * inwards, foot[1] + along[1] * length * share - along[0] * inwards] as const;
  const behind: Outline = [[5, -7], [6, 2]];
  const [recess, lintel] = [1.7, 3.05];
  kit.prism(wall, [foot, onFront(0.26, 0), onFront(0.26, recess), onFront(0.8, recess), onFront(0.8, 0), ...round, ...behind], INTO_GROUND, lintel, null);
  kit.prism(wall, [foot, ...round, ...behind], lintel, ANNEXE_ROOF, LIGHT_GREY);
  kit.underside(wall, [onFront(0.26, 0), onFront(0.8, 0), onFront(0.8, recess), onFront(0.26, recess)], lintel);
  kit.chain(DARK_GREY, [foot, ...round].map(([x, z]) => [x, ANNEXE_ROOF, z] as const), 0.16);
  kit.at([foot[0], 0, foot[1]], Math.atan2(-along[1], along[0]), () => {
    for (const share of [0.44, 0.56, 0.68]) kit.window(LIGHT_GREY, [share * length, 4.5, 0], [0, 0, 1], 0.5, 1.7);
    for (const share of [0.27, 0.79]) kit.bar(LIGHT_GREY, [share * length, 0, -0.15], [share * length, lintel, -0.15], 0.16);
    kit.window(LIGHT_GREY, [length * 0.6, 1.3, -recess], [0, 0, 1], length * 0.32, 2.5, { panes: 4, bars: 1 });
    for (const share of [0.32, 0.4]) kit.window(DARK_GREY, [share * length, 1.3, -recess], [0, 0, 1], 0.6, 1.9);
  });
  round.slice(0, -1).forEach(([x0, z0], k) => {
    const [x1, z1] = round[k + 1];
    const middle = [(x0 + x1) / 2, (z0 + z1) / 2] as const;
    const out: Point = [middle[0] - SALT_TOWER[0], 0, middle[1] - SALT_TOWER[2]];
    kit.window(LIGHT_GREY, [middle[0], 3.4 - k * 0.12, middle[1]], out, 0.6, 1.9);
    if (k % 3 === 0) kit.louvres(OFF_WHITE, DARK_GREY, [middle[0], 1, middle[1]], out, 0.8, 1.3, 7);
  });
  addNorthPorch(kit);
}

/** Glass under a brown canopy whose roof is a terrace. */
function addNorthPorch(kit: Kit): void {
  const [west, east] = [[2.7, -12.4], [10.7, -11]] as const;
  const length = Math.hypot(east[0] - west[0], east[1] - west[1]);
  const brown = painted('#4a4239');
  // Seen from outside, x runs from the east end to the west end
  kit.at([east[0], 0, east[1]], Math.atan2(east[1] - west[1], -(east[0] - west[0])), () => {
    const [glazed, roof] = [length * 0.72, 3];
    kit.prism(WHITE, [[glazed, 0], [length, 0], [length, -3], [glazed, -3]], INTO_GROUND, roof, null);
    kit.quad(GLASS, [0, 0, -0.1], [glazed, 0, -0.1], [glazed, roof, -0.1], [0, roof, -0.1]);
    for (let k = 0; k <= 6; k++) kit.bar(OFF_WHITE, [(glazed * k) / 6, 0, 0], [(glazed * k) / 6, roof, 0], k % 3 ? 0.07 : 0.18);
    for (const y of [1.75, 2.15]) kit.bar(OFF_WHITE, [0, y, 0], [glazed, y, 0], 0.08);
    kit.bar(CONCRETE, [0, -0.4, 0.1], [length, -0.4, 0.1], 0.6, 1);
    const canopy: Outline = [[-0.4, 0.7], [length + 0.3, 0.7], [length + 0.3, -2.6], [-0.4, -2.6]];
    kit.prism(brown, canopy, roof, roof + 0.65, LIGHT_GREY).underside(brown, canopy, roof);
    kit.railing(GALVANISED, [[-0.3, roof + 0.65, -1.5], [-0.3, roof + 0.65, 0.5], [length + 0.2, roof + 0.65, 0.5], [length + 0.2, roof + 0.65, -1]]);
  });
}

/** From its white ball a sensor looks down at the mirror and checks that the segments lie on one sphere. */
function addAlignmentTower(kit: Kit): void {
  const ribbed = sheeted('#e9ebea', { width: 60, height: 9.4, rib: 0.16, ribDepth: 0.5, seam: 0.05, dirt: 0.25 });
  const [step, neck, middle] = [18.9, 27.9, 29.75];
  const [x, , z] = SALT_TOWER;
  const centre: Point = [x, 0, z];
  kit.shell(ribbed, [[1.56, 0], [1.56, step]], { sides: 40, centre });
  kit.shell(LIGHT_GREY, [[1.72, step - 0.1], [1.72, step + 0.12], [1.27, step + 0.2]], { sides: 32, centre });
  kit.shell(ribbed, [[1.27, step], [1.27, neck]], { sides: 36, centre });
  // The ball stands on a ring that is carried by brackets round the tube
  const ball = Array.from({ length: 12 }, (_, k): [number, number] => {
    const angle = -38 + (128 * k) / 11;
    return [Math.cos(Math.max(angle, 0) * DEGREE) * 2.03 - (angle < 0 ? angle * angle * 4e-5 : 0), middle + Math.sin(angle * DEGREE) * 2.03];
  });
  kit.shell(WHITE, ball, { sides: 32, centre });
  kit.at([x, 0, z], 0, () => {
    addRing(kit, DARK_GREY, [1.75, 1.97], [neck + 0.05, neck + 0.5], 32);
    kit.disc(DARK_GREY, [0, neck + 0.52, 0], [0, -1, 0], 1.9, 32);
    kit.around(12, () => kit.bar(LIGHT_GREY, [1.2, neck - 0.35, 0], [1.9, neck + 0.2, 0], 0.08, 0.3));
    kit.bar(DARK_GREY, [0, middle + 2, 0], [0, middle + 2.7, 0], 0.04);
  });
  // A bridge joins it to the building below the dome
  const inwards = Math.atan2(x, z);
  kit.at([x, 0, z], inwards, () => {
    const [from, to] = [-2.6, -1.2];
    kit.box(ribbed, [0, 13.2, (from + to) / 2 - 0.2], [2, 3.6, to - from + 1]);
    kit.deck(GALVANISED, DARK_GREY, [[-1.4, -1], [1.5, -1], [1.5, -3], [-1.4, -3]], 15.1, { rails: [0, 1, 3] });
    kit.ladder(DARK_GREY, [1.3, 15.1, -2.7], [1.3, 17.6, -2.7], [1, 0, 0], true);
  });
}

/**
 * Its shutter is a slice of the ball that reaches from the widest ring to the
 * very top, 82 degrees wide in photos, and swings aside about the vertical.
 */
function saltShutter(): GeodesicShutter {
  const half = 41 * DEGREE;
  const [c, s] = [Math.cos(half), Math.sin(half)];
  const proud = new THREE.Vector3(1.025, 1.025, 1.025);
  return {
    edges: [([x, , z]) => -s * z - c * x, ([x, , z]) => -s * z + c * x],
    shut: new THREE.Matrix4().scale(proud),
    opened: new THREE.Matrix4().makeRotationY(-2 * half - 0.05).scale(proud),
  };
}

/** Beams along both sides and the foot of the shutter. */
function addSaltShutterFrame(kit: Kit, radius: number, bearing: number): void {
  const [silver, half] = [painted('#c3c4bd'), 41];
  kit.at([0, 0, 0], -bearing * DEGREE, () => {
    addArc(kit, silver, [radius - 0.35, radius + 0.42], [0.05, 0.55], [-half, half]);
    for (const side of [-half, half]) kit.at([0, 0, 0], -side * DEGREE, () => addArch(kit, silver, { x: 0, width: 0.42, inner: radius - 0.05, outer: radius + 0.48, angles: [2, 90] }));
  });
}

export function salt(sizes: EnclosureSizes): EnclosureModel {
  const { diameter, height, mirror } = sizes;
  const parts = newEnclosure();
  const { fixed, turning, shut, opened } = parts;
  const radius = diameter / 2;
  const middle = height - radius - 0.4;
  const silver = painted('#c3c4bd');
  addGeodesicDome(parts, {
    radius, middle, shutter: saltShutter(), lining: matt('#a4a6a4'), strut: silver, cap: painted('#b9bbb6'),
    panel: sheeted('#c6ccce', { width: 40, height: 40, seam: 0.01, metalness: 0.72, roughness: 0.32, dirt: 0.3 }),
  });
  centred(shut, middle, kit => addSaltShutterFrame(kit, radius, 0));
  centred(opened, middle, kit => addSaltShutterFrame(kit, radius, 85));
  addRing(turning, DARK_GREY, [radius - 1, radius - 0.35], [SALT_LEDGE, middle - 0.2], 60);
  addRing(turning, silver, [radius - 0.6, radius + 0.1], [middle - 0.22, middle + 0.12], 60);
  addSaltWalls(fixed);
  addSaltDoors(fixed);
  addSaltAnnexe(fixed);
  addAlignmentTower(fixed);
  addFloor(fixed, 12, 1);
  const lilac = painted('#d5d6e2');
  return enclosure(parts, sizes, () => tiltedTelescope({ mirror, floor: 1, rise: 8.6, tilt: 53 * DEGREE, steel: lilac, lattice: lilac }));
}
