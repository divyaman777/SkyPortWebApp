/**
 * Everything painted on one rocket shares a single picture, so that lettering
 * and flags cost one draw call and stay sharp at arm's length.
 */

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { revolve, type Kit } from './kit';
import type { Draw } from './logos';

interface Marking { key: string; width: number; height: number; draw: Draw }
interface Placement extends Marking {
  matrix: THREE.Matrix4;
  /** Radius of the body at the marking's lower and upper edge. */
  radius: number;
  topRadius: number;
  heading: number;
}
interface Spot { x: number; y: number; w: number; h: number }

const SHEET = 2048;
const MARGIN = 4;
/** Best sharpness, for small markings: a letter of 1.5 m gets 390 dots. */
const DOTS_PER_METRE = 260;
const LARGEST = 1000;
/** Clear of the paint below, metres. Its facets must be finer than the body's, degrees, or the two would cut into each other. */
const LIFT = 0.006;
const FACET = 2;

/** Rows of markings, tallest first; null if the sheet is too small for them at this size. */
function pack(markings: readonly Marking[], shrink: number): Map<string, Spot> | null {
  const sized = markings.map(marking => {
    const dots = Math.min(DOTS_PER_METRE, LARGEST / Math.max(marking.width, marking.height)) * shrink;
    return { key: marking.key, w: Math.ceil(marking.width * dots), h: Math.ceil(marking.height * dots) };
  }).sort((a, b) => b.h - a.h);
  const spots = new Map<string, Spot>();
  let [x, y, row] = [MARGIN, MARGIN, 0];
  for (const { key, w, h } of sized) {
    if (x + w + MARGIN > SHEET) [x, y, row] = [MARGIN, y + row + MARGIN * 2, 0];
    if (x + w + MARGIN > SHEET || y + h + MARGIN > SHEET) return null;
    spots.set(key, { x, y, w, h });
    x += w + MARGIN * 2;
    row = Math.max(row, h);
  }
  return spots;
}

export class Markings {
  private readonly placements: Placement[] = [];
  private frame = new THREE.Matrix4();

  /** Markings placed inside `build` stand on a body somewhere else, such as a booster. */
  within(matrix: THREE.Matrix4, build: () => void): void {
    const outer = this.frame;
    this.frame = outer.clone().multiply(matrix);
    build();
    this.frame = outer;
  }

  /** `width` runs around the body, `base` is the height of the lower edge. */
  place(key: string, draw: Draw, [width, height]: readonly [number, number], at: { radius: number; topRadius?: number; heading: number; base: number }): void {
    const matrix = this.frame.clone().multiply(new THREE.Matrix4().makeTranslation(0, at.base, 0));
    this.placements.push({ key, draw, width, height, matrix, radius: at.radius, topRadius: at.topRadius ?? at.radius, heading: at.heading });
  }

  /** Paints the sheet and lays the markings on the rocket. */
  addTo(kit: Kit): void {
    if (!this.placements.length) return;
    const distinct = [...new Map(this.placements.map(placement => [placement.key, placement])).values()];
    let [shrink, spots] = [1, pack(distinct, 1)];
    while (!spots) spots = pack(distinct, (shrink *= 0.88));

    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = SHEET;
    const pen = canvas.getContext('2d')!;
    for (const { key, draw } of distinct) {
      const { x, y, w, h } = spots.get(key)!;
      pen.save();
      pen.translate(x, y);
      pen.beginPath();
      pen.rect(0, 0, w, h);
      pen.clip();
      draw(pen, w, h);
      pen.restore();
    }
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 8;
    const material = new THREE.MeshStandardMaterial({
      name: 'markings', map, transparent: true, roughness: 0.5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    });
    const patches = this.placements.map(({ key, matrix, width, height, radius, topRadius, heading }) => {
      const { x, y, w, h } = spots.get(key)!;
      const span = (width / Math.max(radius, topRadius)) * (180 / Math.PI);
      const geometry = revolve([[radius + LIFT, 0], [topRadius + LIFT, height]], { heading, span, segments: Math.ceil((360 / span) * Math.max(2, span / FACET)) });
      const uv = geometry.attributes.uv as THREE.BufferAttribute;
      const columns = uv.count / 2;
      for (let k = 0; k < uv.count; k++) {
        const [across, up] = [(k % columns) / (columns - 1), Math.floor(k / columns)];
        uv.setXY(k, (x + across * w) / SHEET, 1 - (y + (1 - up) * h) / SHEET);
      }
      geometry.deleteAttribute('color');
      return geometry.applyMatrix4(matrix);
    });
    kit.addMesh(new THREE.Mesh(mergeGeometries(patches), material));
  }
}
