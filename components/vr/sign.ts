/** Words that stand in the space around a visitor, as if on a pane of glass. Sizes are angles, so letters are as easy to read at any distance. */

import * as THREE from 'three';
import { wrapWords } from '@/lib/share/formats';

/** Metres. Nearer, the eyes would have to squint; farther, the words would sink into what is behind them. */
export const SIGN_DISTANCE = 2.4;
const PIXELS_PER_DEGREE = 22;
const radians = THREE.MathUtils.degToRad;
const across = (degrees: number): number => 2 * SIGN_DISTANCE * Math.tan(radians(degrees / 2));

const [LINE, SPACE] = [1.32, 0.5];
const INK = { title: '#ffffff', text: '#dfe8f1' };

export interface Lines {
  title?: string;
  text?: string;
  /** Degrees from the top of a letter to its bottom. */
  titleSize?: number;
  textSize?: number;
}

export type Plate = 'none' | 'button';

export class Sign {
  readonly mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private readonly canvas = document.createElement('canvas');
  private readonly texture = new THREE.CanvasTexture(this.canvas);
  private written = '';

  /** @param size degrees; @param font loaded already, or the canvas quietly takes another one */
  constructor(private readonly font: string, private readonly size: { width: number; height: number }, private readonly plate: Plate = 'none') {
    this.canvas.width = Math.round(size.width * PIXELS_PER_DEGREE);
    this.canvas.height = Math.round(size.height * PIXELS_PER_DEGREE);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    const material = new THREE.MeshBasicMaterial({ map: this.texture, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, premultipliedAlpha: true });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(across(size.width), across(size.height)), material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 2;
  }

  /** @param heading degrees to the left of straight ahead; `up`: above the horizon */
  place(heading: number, up: number): void {
    const [h, u] = [radians(heading), radians(up)];
    this.mesh.position.set(-Math.sin(h) * Math.cos(u), Math.sin(u), -Math.cos(h) * Math.cos(u)).multiplyScalar(SIGN_DISTANCE);
    this.mesh.rotation.set(u, h, 0, 'YXZ');
  }

  /** @param strength 0 = gone, 1 = clear */
  show(strength: number): void {
    this.mesh.visible = strength > 0.001;
    this.mesh.material.opacity = strength;
  }

  write({ title = '', text = '', titleSize = 2.7, textSize = 1.75 }: Lines): void {
    const words = `${title}\n${text}\n${titleSize}\n${textSize}`;
    if (words === this.written) return;
    this.written = words;
    const { canvas, plate, font } = this;
    const ink = canvas.getContext('2d')!;
    const { width, height } = canvas;
    ink.clearRect(0, 0, width, height);
    if (plate === 'button') {
      ink.beginPath();
      ink.roundRect(4, 4, width - 8, height - 8, (height - 8) / 2);
      ink.fillStyle = 'rgba(12, 18, 27, 0.78)';
      ink.fill();
    }
    ink.textAlign = 'center';
    ink.textBaseline = 'middle';
    // A soft dark edge keeps the letters readable in front of white steam
    Object.assign(ink, { shadowColor: 'rgba(0, 0, 0, 0.85)', shadowBlur: PIXELS_PER_DEGREE * 0.55 });
    const room = width - PIXELS_PER_DEGREE * 2;
    const rows: { words: string; size: number; font: string; colour: string }[] = [];
    for (const [part, degrees, weight, colour] of [[title, titleSize, 500, INK.title], [text, textSize, 500, INK.text]] as const) {
      if (!part) continue;
      const size = degrees * PIXELS_PER_DEGREE;
      ink.font = `${weight} ${size}px ${font}`;
      rows.push(...wrapWords(ink, part, room).map(line => ({ words: line, size, font: ink.font, colour })));
    }
    const gap = title && text ? textSize * PIXELS_PER_DEGREE * SPACE : 0;
    let y = (height - rows.reduce((sum, { size }) => sum + size * LINE, gap)) / 2;
    rows.forEach((row, k) => {
      if (k > 0 && rows[k - 1].font !== row.font) y += gap;
      Object.assign(ink, { font: row.font, fillStyle: row.colour });
      for (let twice = 0; twice < 2; twice++) ink.fillText(row.words, width / 2, y + (row.size * LINE) / 2);
      y += row.size * LINE;
    });
    this.texture.needsUpdate = true;
  }

  /** Whether somebody looks at it. @param gaze from between the eyes */
  isSeenBy(gaze: THREE.Vector3): boolean {
    if (!this.mesh.visible) return false;
    local.copy(gaze).applyQuaternion(turn.copy(this.mesh.quaternion).invert());
    const { width, height } = this.size;
    return local.z < 0 && Math.abs(local.x / local.z) < Math.tan(radians(width / 2)) && Math.abs(local.y / local.z) < Math.tan(radians(height / 2));
  }

  dispose(): void {
    this.texture.dispose();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}

const local = new THREE.Vector3();
const turn = new THREE.Quaternion();
