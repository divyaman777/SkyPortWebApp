/**
 * satellite.ts
 *
 * One of the flat satellites, as it lies in the stack: on one side the solar
 * array, folded up, on the other the antennas that will look down to the Earth.
 * SpaceX has published neither its plans nor its size. It is as wide as the slot
 * lets through, and drawn from what photos of the smaller ones before it show.
 */

import * as THREE from 'three';
import { Dice } from '@/lib/dice';

/** Metres. */
const SIZE = { width: 6.4, height: 0.42, length: 3.1 };
const PIXELS_PER_METRE = 160;

type Ink = CanvasRenderingContext2D;
/** Everything on a side is drawn in metres. */
function side(width: number, height: number, draw: (ink: Ink) => void): THREE.MeshStandardMaterial {
  const canvas = document.createElement('canvas');
  Object.assign(canvas, { width: Math.round(width * PIXELS_PER_METRE), height: Math.round(height * PIXELS_PER_METRE) });
  const ink = canvas.getContext('2d')!;
  ink.scale(PIXELS_PER_METRE, PIXELS_PER_METRE);
  draw(ink);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return new THREE.MeshStandardMaterial({ map, roughness: 0.42, metalness: 0.35 });
}

const fill = (ink: Ink, colour: string, x: number, y: number, w: number, h: number): void => {
  ink.fillStyle = colour;
  ink.fillRect(x, y, w, h);
};
function rivets(ink: Ink, from: readonly [number, number], to: readonly [number, number], apart = 0.11): void {
  const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
  const count = Math.round(Math.hypot(dx, dy) / apart);
  ink.fillStyle = 'rgba(38, 41, 46, 0.75)';
  for (let k = 0; k <= count; k++) {
    ink.beginPath();
    ink.arc(from[0] + (dx * k) / count, from[1] + (dy * k) / count, 0.009, 0, 2 * Math.PI);
    ink.fill();
  }
}

/** The metal frame that holds a stack together. */
const RAIL = 0.13;
function frame(ink: Ink, width: number, height: number): void {
  fill(ink, '#9da2a8', 0, 0, width, height);
  fill(ink, '#c3c7cb', 0, 0, width, 0.018);
  fill(ink, '#c3c7cb', 0, 0, 0.018, height);
  fill(ink, '#3c4046', RAIL, RAIL, width - 2 * RAIL, height - 2 * RAIL);
  const middle = RAIL / 2;
  for (const y of [middle, height - middle]) rivets(ink, [middle, y], [width - middle, y]);
  for (const x of [middle, width - middle]) rivets(ink, [x, middle], [x, height - middle]);
}

/** Folded wings: rows of dark cells, each with its fine silver wires. */
function solarSide(ink: Ink, width: number, height: number): void {
  const dice = new Dice(24);
  frame(ink, width, height);
  const [columns, rows, gap] = [2, 9, 0.035];
  const [w, h] = [(width - 2 * RAIL - gap * (columns + 1)) / columns, (height - 2 * RAIL - gap * (rows + 1)) / rows];
  for (let column = 0; column < columns; column++) for (let row = 0; row < rows; row++) {
    const [x, y] = [RAIL + gap + column * (w + gap), RAIL + gap + row * (h + gap)];
    fill(ink, '#0b1020', x, y, w, h);
    const [across, down] = [8, 4];
    const [cw, ch] = [w / across, h / down];
    for (let i = 0; i < across; i++) for (let k = 0; k < down; k++) {
      const shade = dice.roll();
      fill(ink, `rgb(${17 + shade * 9}, ${25 + shade * 12}, ${50 + shade * 24})`, x + i * cw + 0.006, y + k * ch + 0.006, cw - 0.012, ch - 0.012);
      for (const wire of [0.3, 0.7]) fill(ink, 'rgba(176, 186, 202, 0.5)', x + (i + wire) * cw - 0.002, y + k * ch + 0.006, 0.004, ch - 0.012);
    }
    fill(ink, '#b58a45', x, y + h, w, gap * 0.45); // the tape that the wing is hinged with
  }
}

/** Four antennas of many small ones, two dishes, and the thruster at the end. */
function antennaSide(ink: Ink, width: number, height: number): void {
  frame(ink, width, height);
  const inside = { x: RAIL + 0.08, y: RAIL + 0.08, w: width - 2 * RAIL - 0.16 };
  const [tileW, tileH] = [(inside.w - 0.08) / 2, 1.72];
  for (let column = 0; column < 2; column++) for (let row = 0; row < 2; row++) {
    const [x, y] = [inside.x + column * (tileW + 0.08), inside.y + row * (tileH + 0.08)];
    fill(ink, '#d6d8d8', x, y, tileW, tileH);
    ink.strokeStyle = 'rgba(96, 102, 108, 0.4)';
    ink.lineWidth = 0.006;
    ink.beginPath();
    for (let k = 1; k < 12; k++) { ink.moveTo(x + (tileW * k) / 12, y); ink.lineTo(x + (tileW * k) / 12, y + tileH); }
    for (let k = 1; k < 16; k++) { ink.moveTo(x, y + (tileH * k) / 16); ink.lineTo(x + tileW, y + (tileH * k) / 16); }
    ink.stroke();
    rivets(ink, [x + 0.04, y + 0.04], [x + tileW - 0.04, y + 0.04], 0.2);
    rivets(ink, [x + 0.04, y + tileH - 0.04], [x + tileW - 0.04, y + tileH - 0.04], 0.2);
  }
  const below = inside.y + 2 * (tileH + 0.08);
  const room = height - RAIL - below - 0.08;
  fill(ink, '#22252a', inside.x, below, inside.w, room);
  for (const share of [0.24, 0.76]) {
    const [x, y, r] = [inside.x + inside.w * share, below + room * 0.42, Math.min(0.46, room * 0.34)];
    const shine = ink.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r);
    shine.addColorStop(0, '#eceded');
    shine.addColorStop(1, '#8f959b');
    ink.fillStyle = shine;
    ink.beginPath();
    ink.arc(x, y, r, 0, 2 * Math.PI);
    ink.fill();
    fill(ink, '#4a4f55', x - 0.05, y - 0.05, 0.1, 0.1);
  }
  fill(ink, '#b58a45', inside.x + inside.w * 0.42, below + room * 0.2, inside.w * 0.16, room * 0.44); // foil around the tank
  fill(ink, '#15171a', inside.x + inside.w * 0.44, below + room * 0.74, inside.w * 0.12, room * 0.16);
}

/** From the side: two rails, and between them the edges of the folded wings. */
function edge(ink: Ink, width: number, height: number): void {
  fill(ink, '#2b2e33', 0, 0, width, height);
  for (let y = height * 0.3; y < height * 0.7; y += 0.034) fill(ink, '#59606a', 0, y, width, 0.012);
  for (const y of [0, height * 0.76]) fill(ink, '#aeb3b8', 0, y, width, height * 0.24);
  for (let x = 0; x < width - 0.1; x += width / Math.round(width / 0.78)) fill(ink, '#8d9399', x, 0, 0.09, height);
  for (const y of [height * 0.12, height * 0.88]) rivets(ink, [0.05, y], [width - 0.05, y], 0.13);
}

/** `count` of them in one drawing. */
export function buildSatellites(count: number): THREE.InstancedMesh<THREE.BoxGeometry, THREE.MeshStandardMaterial[]> {
  const { width, height, length } = SIZE;
  const long = side(width, height, ink => edge(ink, width, height));
  const short = side(length, height, ink => edge(ink, length, height));
  const solar = side(length, width, ink => solarSide(ink, length, width));
  const antennas = side(length, width, ink => antennaSide(ink, length, width));
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(length, height, width), [long, long, solar, antennas, short, short], count);
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  return mesh;
}
