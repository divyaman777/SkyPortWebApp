/**
 * lettering.ts
 *
 * The words of a poster. One word as wide as the picture stands inside the
 * scene, so that a planet or a solar wing passes in front of it. One or two
 * quiet lines and the address are printed on top. All capitals are spaced
 * letter by letter, because not every browser can space the letters of a canvas.
 */

import * as THREE from 'three';
import { SITE_NAME, wrapWords, type ShareFormat, type Sheet } from '@/lib/share/formats';
import { newPaper, type Ink } from '@/lib/tonight/paper';

export interface PosterWords {
  /** Above the giant word. */
  hook: string;
  word: string;
  /** At the foot: when and where. */
  lines: string[];
  /** What the visitor wants to say. */
  own: string;
}

const SMALLEST = 74;
const WORD_SPACING = 0.16; // of the letters' size
const LINE_SPACING = 0.24;
const LINE_SIZE = 30;
const ROW_HEIGHT = 1.08;
const WORD_WEIGHT = 300;
const CAPITAL_HEIGHT = 0.72; // of the letters' size
/** Of the largest letters, if a word takes two rows. */
const SMALLER_IN_TWO = 0.7;
const BELOW_HOOK = 36;

const lettersOf = (text: string): string[] => [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(text)].map(({ segment }) => segment);
export const capitals = (text: string): string => text.toLocaleUpperCase('en');

function widthOf(ink: Ink, text: string, spacing: number): number {
  const letters = lettersOf(text);
  return letters.reduce((sum, letter) => sum + ink.measureText(letter).width, 0) + spacing * (letters.length - 1);
}

function setLine(ink: Ink, text: string, middle: number, base: number, spacing: number): void {
  let x = middle - widthOf(ink, text, spacing) / 2;
  for (const letter of lettersOf(text)) {
    ink.fillText(letter, x, base);
    x += ink.measureText(letter).width + spacing;
  }
}

/** The size at which it fills the width; a long name takes two rows rather than small letters. */
export function fitWord(ink: Ink, word: string, width: number, font: string, largest: number): { size: number; rows: string[] } {
  const sizeOf = (rows: string[]) => {
    ink.font = `${WORD_WEIGHT} 100px ${font}`;
    return Math.min(rows.length === 1 ? largest : largest * SMALLER_IN_TWO, ...rows.map(row => (100 * width) / widthOf(ink, row, 100 * WORD_SPACING)));
  };
  const whole = { size: sizeOf([word]), rows: [word] };
  const parts = word.split(' ');
  if (parts.length === 1 || whole.size > SMALLEST * 1.6) return whole;
  const splits = parts.slice(1).map((_, k) => [parts.slice(0, k + 1).join(' '), parts.slice(k + 1).join(' ')]);
  const best = splits.map(rows => ({ size: sizeOf(rows), rows })).reduce((a, b) => (b.size > a.size ? b : a));
  return best.size > whole.size ? best : whole;
}

const TITLE_VERTEX = /* glsl */ `
  uniform float uRise;
  varying vec2 vUv;
  void main() { vUv = uv - vec2(0.0, uRise); gl_Position = vec4(position.xy, 0.0, 1.0); }
`;
const TITLE_FRAGMENT = /* glsl */ `
  uniform sampler2D uWord;
  uniform float uPower;
  uniform float uShown;
  uniform float uHasShade;
  uniform sampler2D uSolid; // how deep the solid things of a scene lie
  uniform float uDepth;     // and how deep the word stands among them, 0 = in front of everything
  varying vec2 vUv;
  void main() {
    vec4 word = texture2D(uWord, vUv);
    float cover = word.a * uShown;
    if (uDepth > 0.0) {
      vec2 aside = 0.35 / vec2(textureSize(uSolid, 0));
      vec4 depths = vec4(texture2D(uSolid, vUv + aside).r, texture2D(uSolid, vUv - aside).r, texture2D(uSolid, vUv + aside * vec2(1.0, -1.0)).r, texture2D(uSolid, vUv + aside * vec2(-1.0, 1.0)).r);
      cover *= dot(step(uDepth, depths), vec4(0.25));
    }
    gl_FragColor = vec4(vec3(1.0, 0.985, 0.96) * uPower * mix(1.0, word.r, uHasShade), cover);
  }
`;

/** The row of the picture on which its last line of letters stands, and how large they may get. Two lines of them move down, clear of the line above. */
export interface TitlePlace { foot: number; largest: number; hook: number }

/** At the head of the picture, and the line above it. */
export const HOOK_ROWS: Record<ShareFormat, number> = { story: 310, post: 112 };
export const OVER_IT_ALL: Record<ShareFormat, TitlePlace> = { story: { foot: 520, largest: 240, hook: HOOK_ROWS.story }, post: { foot: 318, largest: 236, hook: HOOK_ROWS.post } };

const SHADE = { color: 'rgba(8, 14, 24, 0.75)', blur: 0.3 }; // of the letters' size
const placeOnScreen = new THREE.Vector3();

/** The giant word as a part of the scene, somewhere behind what the picture is about. A soft shade around the letters keeps them legible on white clouds. */
export class Title {
  private readonly scene = new THREE.Scene();
  private readonly eye = new THREE.Camera();
  private readonly material: THREE.ShaderMaterial;
  private readonly quad: THREE.Mesh;
  private readonly ink: Ink;
  private readonly texture: THREE.CanvasTexture;
  private word = '';

  constructor(private readonly gl: THREE.WebGLRenderer, private readonly sheet: Sheet, private readonly font: string, private readonly place: TitlePlace, private readonly hasShade = false) {
    const [canvas, ink] = newPaper(sheet);
    this.ink = ink;
    this.texture = new THREE.CanvasTexture(canvas);
    this.texture.generateMipmaps = false;
    this.texture.minFilter = THREE.LinearFilter;
    this.material = new THREE.ShaderMaterial({
      vertexShader: TITLE_VERTEX, fragmentShader: TITLE_FRAGMENT, transparent: true, depthTest: false, depthWrite: false,
      uniforms: { uWord: { value: this.texture }, uPower: { value: 1 }, uShown: { value: 1 }, uRise: { value: 0 }, uHasShade: { value: Number(hasShade) }, uSolid: { value: null }, uDepth: { value: 0 } },
    });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.material);
    this.quad.frustumCulled = false;
    this.scene.add(this.quad);
  }

  write(word: string): void {
    if (word === this.word) return;
    this.word = word;
    const { ink, font, place: { foot, largest, hook }, sheet: { width, height, side } } = this;
    ink.clearRect(0, 0, width, height);
    const { size, rows } = fitWord(ink, capitals(word), width - 2 * side, font, largest);
    ink.font = `${WORD_WEIGHT} ${size}px ${font}`;
    ink.fillStyle = '#ffffff';
    ink.textBaseline = 'alphabetic';
    Object.assign(ink, this.hasShade ? { shadowColor: SHADE.color, shadowBlur: size * SHADE.blur } : { shadowColor: 'transparent', shadowBlur: 0 });
    const first = Math.max(foot - (rows.length - 1) * size * ROW_HEIGHT, hook + BELOW_HOOK + size * CAPITAL_HEIGHT);
    rows.forEach((row, k) => setLine(ink, row, width / 2, first + k * size * ROW_HEIGHT, size * WORD_SPACING));
    this.texture.needsUpdate = true;
  }

  /** @param power as bright as something in the scene; @param rise share of the picture's height */
  draw(power: number, shown = 1, rise = 0): void {
    if (shown <= 0) return;
    const { uPower, uShown, uRise } = this.material.uniforms;
    uPower.value = power;
    uShown.value = shown;
    uRise.value = rise;
    this.gl.render(this.scene, this.eye);
  }

  /**
   * Stands in a scene that has been drawn: in front of its clouds, and behind solid things that are closer.
   * @param distance in the units of the scene; @param solid how deep its solid things lie
   */
  drawAt(distance: number, { projectionMatrix }: THREE.Camera, solid: THREE.Texture, power: number, shown = 1): void {
    const { uSolid, uDepth } = this.material.uniforms;
    uSolid.value = solid;
    uDepth.value = placeOnScreen.set(0, 0, -distance).applyMatrix4(projectionMatrix).z * 0.5 + 0.5;
    this.draw(power, shown);
    uDepth.value = 0;
  }

  close(): void {
    this.texture.dispose();
    this.material.dispose();
    this.quad.geometry.dispose();
  }
}

export interface Print { font: string; sheet: Sheet }

const LINE_WEIGHT = 500;

/** The row for a line at the foot, counted from the lowest one. */
export const footRow = (k: number, { sheet: { bottom } }: Print): number => bottom - 74 - k * LINE_SIZE * 1.7;

/** A line in small capitals across the middle, narrower if it would not fit. */
function spreadLine(ink: Ink, text: string, base: number, { font, sheet: { width, side } }: Print): void {
  const room = width - 2 * side;
  const upper = capitals(text);
  ink.font = `${LINE_WEIGHT} ${LINE_SIZE}px ${font}`;
  const bare = widthOf(ink, upper, 0);
  if (bare > room * 0.92) ink.font = `${LINE_WEIGHT} ${(LINE_SIZE * room * 0.92) / bare}px ${font}`;
  const gaps = Math.max(1, lettersOf(upper).length - 1);
  setLine(ink, upper, width / 2, base, Math.min(LINE_SIZE * LINE_SPACING, Math.max(0, (room - widthOf(ink, upper, 0)) / gaps)));
}

/** White, and legible on a bright planet as well. */
function onPicture(ink: Ink, print: () => void): void {
  ink.save();
  ink.textBaseline = 'alphabetic';
  ink.textAlign = 'left';
  ink.fillStyle = '#ffffff';
  ink.shadowColor = 'rgba(0, 0, 0, 0.6)';
  ink.shadowBlur = 24;
  print();
  ink.restore();
}

export const printLine = (ink: Ink, text: string, row: number, print: Print): void => onPicture(ink, () => spreadLine(ink, text, row, print));
export const printHook = printLine;

/** The address, and a line that a licence asks for. */
export function printAddress(ink: Ink, credit: string | null, { font, sheet: { width, bottom } }: Print): void {
  onPicture(ink, () => {
    ink.globalAlpha = 0.9;
    ink.font = `500 27px ${font}`;
    setLine(ink, SITE_NAME, width / 2, bottom, 3.4);
    if (!credit) return;
    ink.globalAlpha = 0.65;
    ink.font = `400 15px ${font}`;
    setLine(ink, credit, width / 2, bottom + 32, 0.4);
  });
}

const OWN_SIZE = 46;

/** What the visitor wants to say, in letters as they typed them. */
export function printOwn(ink: Ink, own: string, row: number, { font, sheet: { width, side } }: Print): void {
  if (!own) return;
  onPicture(ink, () => {
    ink.font = `400 ${OWN_SIZE}px ${font}`;
    ink.textAlign = 'center';
    const rows = wrapWords(ink, own, width - 2 * side);
    rows.forEach((text, k) => ink.fillText(text, width / 2, row - 16 - (rows.length - 1 - k) * OWN_SIZE * 1.25));
  });
}

export function printFoot(ink: Ink, { lines, own }: Pick<PosterWords, 'lines' | 'own'>, print: Print): void {
  lines.forEach((line, k) => printLine(ink, line, footRow(lines.length - 1 - k, print), print));
  printOwn(ink, own, footRow(lines.length, print), print);
}
