/** Keeps names, which are page elements, over the things they name in a 3D view of the ground. */

import * as THREE from 'three';
import { siteFrame } from './site-frame';

const LABEL_HEIGHT = 18;
const BELOW_TOOLBAR = 74;
const CHARACTER_WIDTH = 6.6;
const DECLUTTER_EVERY = 6; // frames
const FARTHEST_M = 30_000;
const point = new THREE.Vector3();
const ahead = new THREE.Vector3();

interface Placed { x: number; y: number; distance: number }

export interface Labelled {
  key: string;
  name: string;
  /** On the ground. */
  position: THREE.Vector3;
  /** Above the ground. */
  labelHeight: number;
}

/** Places names over the 3D view, and hides those that would cover a more important one. */
export class LabelBoard<Item extends Labelled> {
  private readonly elements = new Map<string, HTMLElement>();
  private readonly shown = new Set<string>();
  private compass: HTMLElement | null = null;
  private frame = 0;

  /** The lower the rank, the sooner a name gets its room. */
  constructor(private readonly rank: (item: Item) => number) {}

  register = (key: string) => (element: HTMLElement | null) => {
    if (element) this.elements.set(key, element);
    else this.elements.delete(key);
  };
  registerCompass = (element: HTMLElement | null) => { this.compass = element; };

  /** Called by the scene once the camera has settled for this frame. */
  update(items: readonly Item[], camera: THREE.Camera, width: number, height: number): void {
    if (this.compass) this.compass.style.transform = `rotate(${-siteFrame.heading}rad)`;
    camera.getWorldDirection(ahead);
    const placed = new Map<string, Placed>();
    for (const { key, position, labelHeight } of items) {
      point.set(position.x, position.y + labelHeight, position.z);
      const distance = point.distanceTo(camera.position);
      if (distance > FARTHEST_M || point.clone().sub(camera.position).dot(ahead) <= 0) continue;
      point.project(camera);
      const [x, y] = [((point.x + 1) / 2) * width, ((1 - point.y) / 2) * height - 14];
      if (x < 0 || x > width || y < 0 || y > height) continue;
      placed.set(key, { x, y: Math.max(y, BELOW_TOOLBAR), distance });
    }
    if (this.frame++ % DECLUTTER_EVERY === 0) this.declutter(items, placed);
    for (const [key, element] of this.elements) {
      const place = placed.get(key);
      const isShown = !!place && this.shown.has(key);
      element.style.visibility = isShown ? 'visible' : 'hidden';
      if (isShown) element.style.transform = `translate3d(${place.x.toFixed(1)}px, ${place.y.toFixed(1)}px, 0) translate(-50%, -100%)`;
    }
  }

  private declutter(items: readonly Item[], placed: Map<string, Placed>): void {
    const taken: [number, number, number, number][] = [];
    this.shown.clear();
    const ordered = items.filter(({ key }) => placed.has(key)).sort((a, b) => this.rank(a) - this.rank(b) || placed.get(a.key)!.distance - placed.get(b.key)!.distance);
    for (const item of ordered) {
      const { x, y } = placed.get(item.key)!;
      const half = (item.name.length * CHARACTER_WIDTH) / 2 + 8;
      const box: [number, number, number, number] = [x - half, y - LABEL_HEIGHT, x + half, y];
      if (taken.some(([x0, y0, x1, y1]) => box[0] < x1 && box[2] > x0 && box[1] < y1 && box[3] > y0)) continue;
      taken.push(box);
      this.shown.add(item.key);
    }
  }
}
