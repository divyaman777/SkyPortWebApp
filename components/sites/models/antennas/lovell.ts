/**
 * The Lovell Telescope at Jodrell Bank. Published: bowl 76.2 m across with its
 * focus 22.9 m above the middle, axle 50.5 m above the ground, outer rail
 * 107.5 m across, wheel girder of 38.5 m radius. The rest was measured in
 * photographs taken square to the front and the side.
 */

import { ring, type Point } from '../assembly';
import { Kit, mix } from '../kit';
import { addCabin, polygon, rectangle } from '../mounts';
import { addMirror, panelRings, surfaceAt, type Bowl } from '../reflector';
import { steerable, type SteerableModel } from '../steerable';
import { CONCRETE, DARK_GREY, GALVANISED, GLASS, LIGHT_GREY, OFF_WHITE, painted, RAIL_STEEL, sheeted } from '../surfaces';

const SIZES = { radius: 38.1, focal: 22.9, axle: 50.5, height: 89, outerRail: 53.3, innerRail: 44.4, wheel: 38.5 };
const STEEL = painted('#e3e8e6');
/** Half the distance between the towers. */
const TOWER = 43.5;

const onCircle = (angle: number, r: number, y: number): Point => [Math.cos(angle) * r, y, Math.sin(angle) * r];

function rails(): Kit {
  const kit = new Kit();
  for (const r of [SIZES.outerRail, SIZES.innerRail]) {
    kit.shell(CONCRETE, [[r + 1.7, -1], [r + 1.7, 0.35], [r - 1.7, 0.35], [r - 1.7, -1]], { sides: 128 });
    for (const side of [-0.6, 0.6]) kit.shell(RAIL_STEEL, [[r + side + 0.08, 0.35], [r + side + 0.08, 0.55], [r + side - 0.08, 0.55], [r + side - 0.08, 0.35]], { sides: 128 });
  }
  kit.pipe(CONCRETE, [0, -1, 0], [0, 1.2, 0], 7, { sides: 40, isCapped: true });
  return kit;
}

function bowl(): Kit {
  const kit = new Kit();
  const { radius, focal, wheel } = SIZES;
  const shape: Bowl = { radius, focal, vertex: 4.4 };
  addMirror(kit, shape, { panels: panelRings(radius, 12, 96, { seam: 0.03 }), color: '#eceeec', back: '#a4ada9', sides: 128 });
  const rim = surfaceAt(shape, radius);
  // A band of sheets closes the rim
  kit.shell(sheeted('#d5dbd8', { width: 3.1, height: 4.2 }), [[radius - 0.6, rim - 4], [radius + 0.35, rim - 3.9], [radius + 0.35, rim + 0.15], [radius, rim + 0.15]], { sides: 128 });

  // The old bowl of 1957: an upright wall of lattice down to a ring at the axle's height, and ribs to the middle
  const spokes = 32;
  const [ringTop, ringLow] = [1.6, -5.6];
  const at = (k: number, r: number, y: number) => onCircle((k / spokes) * 2 * Math.PI, r, y);
  const under = (r: number) => ringLow - 5.2 * (1 - (r / radius) ** 2);
  const back = (r: number) => surfaceAt(shape, r) - 0.7;
  const bar = (a: Point, b: Point, w: number) => kit.bar(STEEL, a, b, w, w, { isOpen: true });
  for (let k = 0; k < spokes; k++) {
    bar(at(k, radius - 0.5, rim - 3.8), at(k, radius - 1, ringTop), 0.42);
    bar(at(k, radius - 1, ringTop), at(k, radius - 1, ringLow), 0.36);
    bar(at(k, radius - 1, ringTop), at(k + 1, radius - 1, ringTop), 0.42);
    bar(at(k, radius - 1, ringLow), at(k + 1, radius - 1, ringLow), 0.42);
    bar(at(k, radius - 1, k % 2 ? ringTop : ringLow), at(k + 1, radius - 1, k % 2 ? ringLow : ringTop), 0.3);
    const middle = (rim - 3.8 + ringTop) / 2;
    bar(at(k, radius - 0.75, middle), at(k + 1, radius - 0.75, middle), 0.26);
    bar(at(k, radius - 0.5, rim - 3.8), at(k + 1, radius - 0.75, middle), 0.24);
    bar(at(k + 1, radius - 0.5, rim - 3.8), at(k, radius - 0.75, middle), 0.24);
    bar(at(k, radius - 0.75, middle), at(k + 1, radius - 1, ringTop), 0.24);
    bar(at(k + 1, radius - 0.75, middle), at(k, radius - 1, ringTop), 0.24);
    const steps = [7, 14, 21.5, 29.5, 37.1];
    steps.forEach((r, i) => {
      bar(at(k, r, back(r)), at(k + 1, r, back(r)), 0.26);
      bar(at(k, r, under(r)), at(k + 1, r, under(r)), 0.24);
      bar(at(k, r, back(r)), at(k, r, under(r)), 0.24);
      const next = steps[i + 1];
      if (!next) return;
      bar(at(k, r, back(r)), at(k, next, back(next)), 0.3);
      bar(at(k, r, under(r)), at(k, next, under(next)), 0.3);
      bar(at(k, r, i % 2 ? back(r) : under(r)), at(k, next, i % 2 ? under(next) : back(next)), 0.24);
    });
  }

  // The bicycle wheel: two half circles of lattice that carry a third of the bowl's weight
  const parts = 26;
  const rimAt = (share: number, r: number, x: number): Point => [x * (1 - 0.18 * Math.sin(share * Math.PI)), -Math.sin(share * Math.PI) * r + 1, -Math.cos(share * Math.PI) * r];
  for (const x of [-9.4, 9.4]) {
    for (let k = 0; k < parts; k++) {
      const [a, b] = [k / parts, (k + 1) / parts];
      kit.bar(STEEL, rimAt(a, wheel, x), rimAt(b, wheel, x), 0.8, 0.7, { isOpen: true });
      kit.bar(DARK_GREY, rimAt(a, wheel + 0.42, x), rimAt(b, wheel + 0.42, x), 0.3, 0.14, { isOpen: true });
      bar(rimAt(a, wheel - 4.6, x), rimAt(b, wheel - 4.6, x), 0.5);
      bar(rimAt(a, wheel, x), rimAt(a, wheel - 4.6, x), 0.34);
      bar(rimAt(a, k % 2 ? wheel : wheel - 4.6, x), rimAt(b, k % 2 ? wheel - 4.6 : wheel, x), 0.32);
      if (x < 0) {
        const [other, otherNext] = [rimAt(a, wheel, -x), rimAt(b, wheel, -x)];
        bar(rimAt(a, wheel, x), other, 0.36);
        bar(rimAt(a, wheel - 4.6, x), rimAt(a, wheel - 4.6, -x), 0.3);
        bar(rimAt(a, wheel, x), k % 2 ? otherNext : mix(other, otherNext, 0), 0.24);
        bar(rimAt(b, wheel, x), other, 0.26);
      }
    }
    // Triangles inside the wheel
    const inner = 9;
    for (let k = 0; k <= inner; k++) {
      const share = k / inner;
      const node = (i: number) => rimAt(i / inner, wheel - 4.6, x);
      const mid = (i: number) => rimAt((i + 0.5) / inner, wheel * 0.52, x);
      if (k < inner) {
        bar(node(k), mid(k), 0.36);
        bar(node(k + 1), mid(k), 0.36);
        bar(mid(k), [x, 1, 0], 0.4);
        if (k + 1 < inner) bar(mid(k), mid(k + 1), 0.34);
      }
      if (share === 0 || share === 1) bar(node(k), [x, 1, 0], 0.5);
    }
  }
  // Trunnions, and the girder that joins them through the bowl
  for (const side of [-1, 1]) {
    kit.pipe(LIGHT_GREY, [side * (radius - 1), 0, 0], [side * (TOWER + 2), 0, 0], 1.5, { sides: 24, isCapped: true });
    for (const z of [-2.4, 2.4]) kit.truss(STEEL, [side * 9.4, -2, z], [side * (radius - 1), -2, z], { width: 1, depth: 6.4, bays: 8, chord: 0.44 });
  }
  // The mast at the focus, with a cabin for the receivers
  const foot = shape.vertex;
  kit.truss(STEEL, [0, foot, 0], [0, foot + focal * 0.88, 0], { width: 3, endWidth: 1.6, bays: 9, chord: 0.24 });
  for (const [x, , z] of ring(4, 9.5, 0, Math.PI / 4)) kit.pipe(GALVANISED, [x, surfaceAt(shape, 9.5), z], [x * 0.07, foot + focal * 0.72, z * 0.07], 0.05, { sides: 5 });
  kit.pipe(OFF_WHITE, [0, foot + focal * 0.88, 0], [0, foot + focal * 1.08, 0], 1.35, { sides: 20, isCapped: true });
  kit.deck(GALVANISED, STEEL, rectangle(4.2, 4.2), foot + focal * 0.86);
  return kit;
}

function towers(): Kit {
  const kit = new Kit();
  const base = 6.6;
  const foot = 1.9;
  const top = SIZES.axle - 13;
  const reach = Math.sqrt(SIZES.outerRail ** 2 - TOWER ** 2);
  const cladding = sheeted('#d3dad7', { width: 1.5, height: 3.4 });
  for (const side of [-1, 1]) {
    // A slim lattice tower, held front and back by two long legs
    kit.truss(STEEL, [side * (TOWER + 1.5), foot, 0], [side * (TOWER + 0.4), top, 0], { width: 12, depth: 11, endWidth: 7, endDepth: 6.6, bays: 9, chord: 0.62, web: 0.34, isCrossed: true, up: [0, 0, 1] });
    for (const z of [-1, 1]) {
      for (const x of [-2.4, 2.4]) kit.bar(STEEL, [side * TOWER + x, foot, z * reach], [side * (TOWER + 0.4) + x * 0.9, top + 6, z * 3.6], 0.75, 0.9);
      const rungs = 9;
      for (let k = 1; k < rungs; k++) {
        const [a, b] = [-2.4, 2.4].map(x => mix([side * TOWER + x, foot, z * reach], [side * (TOWER + 0.4) + x * 0.9, top + 6, z * 3.6], k / rungs));
        const next = mix([side * TOWER + (k % 2 ? 2.4 : -2.4), foot, z * reach], [side * (TOWER + 0.4) + (k % 2 ? 2.2 : -2.2), top + 6, z * 3.6], (k + 1) / rungs);
        kit.bar(STEEL, a, b, 0.3, 0.3, { isOpen: true }).bar(STEEL, k % 2 ? a : b, next, 0.26, 0.26, { isOpen: true });
        if (k % 3 === 0) kit.bar(STEEL, mix(a, b, 0.5), [side * (TOWER + 1), a[1], z * 4], 0.34, 0.34, { isOpen: true });
      }
      // Wheels under every leg
      for (const [x, along] of [[side * TOWER, z * reach], [side * (TOWER + 1.5) - 3.5, z * 6], [side * (TOWER + 1.5) + 3.5, z * 6]] as const) {
        const angle = Math.atan2(along, x);
        kit.at([x, 0, along], -angle, () => {
          kit.box(STEEL, [0, 1.7, 0], [2.2, 0.9, 6]);
          for (const w of [-2, -0.7, 0.7, 2]) kit.pipe(RAIL_STEEL, [-0.75, 1, w], [0.75, 1, w], 0.5, { sides: 16, isCapped: true });
        });
      }
    }
    // Motor rooms on top, twenty metres tall
    const x = side * (TOWER + 0.6);
    kit.prism(cladding, rectangle(7.4, 8.4, [x, 0]), top, SIZES.axle - 4, null).prism(cladding, rectangle(6.6, 6.6, [x, 0]), SIZES.axle - 4, SIZES.axle + 6.6, LIGHT_GREY);
    kit.plate(LIGHT_GREY, rectangle(7.4, 8.4, [x, 0]), SIZES.axle - 4).underside(LIGHT_GREY, rectangle(7.4, 8.4, [x, 0]), top);
    for (const z of [-1, 1]) for (const y of [top + 2, top + 5.2, SIZES.axle + 2]) {
      for (const dx of [-1.6, 1.6]) kit.window(OFF_WHITE, [x + dx, y, z * (y > SIZES.axle ? 3.3 : 4.2)], [0, 0, z], 1.3, 1.1, { panes: 2, pane: GLASS });
    }
    for (const y of [top + 2, top + 5.2]) for (const z of [-2, 0, 2]) kit.window(OFF_WHITE, [x + side * 3.7, y, z], [side, 0, 0], 1.2, 1.1, { panes: 2, pane: GLASS });
    kit.railing(STEEL, rectangle(6.4, 6.4, [x, 0]).map(([px, pz]) => [px, SIZES.axle + 6.6, pz]), { isClosed: true });
    // The long braces down to the middle of the base
    for (const z of [-5, 5]) kit.bar(STEEL, [side * (TOWER - 4.6), 26, z], [side * 11, base, z], 0.4, 0.4, { isOpen: true });
  }
  // The base: lattice girders from tower to tower and round to the feet of the legs
  for (const z of [-9, 9]) kit.truss(STEEL, [-TOWER, (base + foot) / 2, z], [TOWER, (base + foot) / 2, z], { width: 1.6, depth: base - foot, bays: 24, chord: 0.4, web: 0.26 });
  for (const side of [-1, 1]) for (const z of [-1, 1]) {
    kit.truss(STEEL, [side * TOWER, (base + foot) / 2, z * reach], [side * TOWER, (base + foot) / 2, z * 6], { width: 1.6, depth: base - foot, bays: 8, chord: 0.4, web: 0.26 });
    kit.truss(STEEL, [side * TOWER, (base + foot) / 2, z * reach], [side * 9, (base + foot) / 2, z * 9], { width: 1.4, depth: base - foot, bays: 11, chord: 0.36, web: 0.24 });
  }
  kit.deck(GALVANISED, STEEL, rectangle(70, 3, [0, 9]), base + 0.2, { rails: [0, 2] });
  addCabin(kit, [-21, base + 0.2, 9], [6.5, 4.2, 4], { windows: 2 });
  // The pivot and its room
  kit.prism(cladding, polygon(8, 5.4), 1.2, 9, LIGHT_GREY);
  for (const [x, , z] of ring(8, 5, 5, Math.PI / 8)) kit.window(OFF_WHITE, [x, 5, z], [x / 5, 0, z / 5], 1.1, 3.2, { panes: 2, bars: 1 });
  for (const x of [-8.6, 8.6]) for (const z of [-6, 6]) kit.bar(STEEL, [x, 1.2, z], [x, 11.4, z * 0.4], 0.7);
  kit.box(STEEL, [0, 11.2, 0], [19, 0.9, 5.4]);
  return kit;
}

export const buildLovell = (): SteerableModel =>
  steerable({ fixed: rails().build(), turning: towers().build(), tipping: bowl().build(), axis: SIZES.axle, height: SIZES.height, radius: SIZES.outerRail });
