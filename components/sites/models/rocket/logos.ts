/** Lettering and flags as they are painted on rockets, drawn into the sheet of markings. */

import * as THREE from 'three';
import type { EmblemName, Flag } from '@/lib/sites/rocket-shapes';

export type Pen = CanvasRenderingContext2D;
/** Fills a box of w × h pixels whose corner is at the pen's origin. */
export type Draw = (pen: Pen, w: number, h: number) => void;

const SANS = 'Helvetica, "Helvetica Neue", Arial, sans-serif';
const HAN = '"PingFang SC", "Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans KR", "Noto Sans CJK SC", "Noto Sans SC", "Microsoft YaHei", "Heiti SC", sans-serif';
const HAN_CHARACTERS = /[\u3400-\u9fff\uac00-\ud7af]/;

export function text(words: string, color: string, weight = 'bold'): Draw {
  return (pen, w, h) => {
    pen.fillStyle = color;
    pen.textAlign = 'center';
    pen.textBaseline = 'alphabetic';
    const face = HAN_CHARACTERS.test(words) ? HAN : SANS;
    pen.font = `${weight} 100px ${face}`;
    const { width, actualBoundingBoxAscent: up, actualBoundingBoxDescent: down } = pen.measureText(words);
    // Fill the box in height, and in width only as far as the letters stay readable
    const tall = (h * 0.94) / (up + down);
    const wide = Math.min((w * 0.96) / width, tall * 1.25);
    pen.save();
    pen.translate(w / 2, h * 0.97 - down * tall);
    pen.scale(wide, tall);
    pen.fillText(words, 0, 0);
    pen.restore();
  };
}

type Stroke = (pen: Path2D) => void;
/** Letters made of strokes in a box from 0 to 1. */
function strokes(color: string, weight: number, cap: CanvasLineCap, ...paths: Stroke[]): Draw {
  return (pen, w, h) => {
    pen.save();
    pen.scale(w, h);
    pen.strokeStyle = color;
    pen.lineWidth = weight;
    pen.lineCap = cap;
    pen.lineJoin = 'miter';
    for (const path of paths) {
      const line = new Path2D();
      path(line);
      pen.stroke(line);
    }
    pen.restore();
  };
}
const polyline = (...points: [number, number][]): Stroke => path => points.forEach(([x, y], k) => (k ? path.lineTo(x, y) : path.moveTo(x, y)));

/** SpaceX's own letters: an A without a bar, an E of three bars, an X with a long arc. */
const SPACEX_LETTERS: Record<string, Stroke[]> = {
  S: [polyline([0.98, 0.1], [0.1, 0.1], [0.1, 0.5], [0.9, 0.5], [0.9, 0.9], [0.02, 0.9])],
  P: [polyline([0.1, 0.99], [0.1, 0.1], [0.9, 0.1], [0.9, 0.6], [0.24, 0.6])],
  A: [polyline([0.06, 0.97], [0.5, 0.12], [0.94, 0.97])],
  C: [polyline([0.98, 0.1], [0.1, 0.1], [0.1, 0.9], [0.98, 0.9])],
  E: [polyline([0.02, 0.1], [0.98, 0.1]), polyline([0.02, 0.5], [0.98, 0.5]), polyline([0.02, 0.9], [0.98, 0.9])],
  X: [polyline([0.04, 0.08], [0.36, 0.42]), polyline([0.6, 0.62], [0.94, 0.94]), path => { path.moveTo(0.04, 0.94); path.quadraticCurveTo(0.4, 0.4, 0.98, 0.06); }],
};
export const spacexLetter = (letter: string, color: string): Draw => strokes(color, 0.17, 'butt', ...SPACEX_LETTERS[letter]);

/** NASA's 'worm' of 1975, back on rockets since 2020. */
export const nasaWorm: Draw = (pen, w, h) => {
  const n: Stroke = path => { path.moveTo(0.1, 1); path.lineTo(0.1, 0.3); path.bezierCurveTo(0.1, 0.02, 0.32, 0.02, 0.4, 0.24); path.lineTo(0.6, 0.76); path.bezierCurveTo(0.68, 0.98, 0.9, 0.98, 0.9, 0.7); path.lineTo(0.9, 0); };
  const a: Stroke = path => { path.moveTo(0.08, 1); path.lineTo(0.38, 0.2); path.bezierCurveTo(0.44, 0.04, 0.56, 0.04, 0.62, 0.2); path.lineTo(0.92, 1); };
  const s: Stroke = path => { path.moveTo(0.98, 0.1); path.lineTo(0.3, 0.1); path.bezierCurveTo(0, 0.1, 0, 0.5, 0.3, 0.5); path.lineTo(0.7, 0.5); path.bezierCurveTo(1, 0.5, 1, 0.9, 0.7, 0.9); path.lineTo(0.02, 0.9); };
  const letter = w / 4.3;
  [n, a, s, a].forEach((path, k) => {
    pen.save();
    pen.translate(k * letter * 1.1, 0);
    strokes('#e4002b', 0.19, 'butt', path)(pen, letter, h);
    pen.restore();
  });
};

/** NASA's emblem of 1959, the 'meatball'. */
export const nasaMeatball: Draw = (pen, w, h) => {
  pen.save();
  pen.translate(w / 2, h / 2);
  const r = Math.min(w * 0.42, h * 0.48);
  pen.fillStyle = '#0b3d91';
  pen.beginPath();
  pen.arc(0, 0, r, 0, 2 * Math.PI);
  pen.fill();
  pen.fillStyle = '#ffffff';
  for (const [x, y] of [[-0.45, -0.5], [0.1, -0.72], [0.35, -0.42], [-0.2, -0.45], [-0.55, 0.42], [0.2, 0.62], [0.48, 0.45], [-0.12, 0.5], [0.62, -0.2]]) {
    pen.fillRect(x * r, y * r, r * 0.05, r * 0.05);
  }
  pen.strokeStyle = '#ffffff';
  pen.lineWidth = r * 0.035;
  pen.beginPath();
  pen.ellipse(0, 0, r * 0.9, r * 0.33, -0.9, 0, 2 * Math.PI);
  pen.stroke();
  // The red wing, seen edge on
  pen.fillStyle = '#fc3d21';
  pen.beginPath();
  pen.moveTo(-r * 1.18, r * 0.42);
  pen.quadraticCurveTo(-r * 0.1, r * 0.02, r * 1.18, -r * 0.92);
  pen.quadraticCurveTo(r * 0.55, r * 0.02, -r * 0.05, r * 0.16);
  pen.lineTo(-r * 0.85, r * 0.8);
  pen.quadraticCurveTo(-r * 0.4, r * 0.3, -r * 0.1, r * 0.1);
  pen.closePath();
  pen.fill();
  pen.fillStyle = '#ffffff';
  pen.font = `bold ${r * 0.62}px Georgia, "Times New Roman", serif`;
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  pen.fillText('NASA', 0, r * 0.04, r * 1.62);
  pen.restore();
};

const roundel = (ringColor: string, inside: Draw): Draw => (pen, w, h) => {
  pen.save();
  pen.strokeStyle = ringColor;
  pen.lineWidth = w * 0.025;
  for (const share of [0.485, 0.42]) {
    pen.beginPath();
    pen.arc(w / 2, h / 2, w * share, 0, 2 * Math.PI);
    pen.stroke();
  }
  inside(pen, w, h);
  pen.restore();
};

/** The arrowhead of the China Aerospace Science and Technology Corporation. */
const cascArrow: Draw = (pen, w, h) => {
  for (const [side, color] of [[-1, '#1a2a5e'], [1, '#3f8fc9']] as const) {
    pen.fillStyle = color;
    pen.beginPath();
    pen.moveTo(w / 2, h * 0.13);
    pen.quadraticCurveTo(w * (0.5 + side * 0.12), h * 0.45, w * (0.5 + side * 0.31), h * 0.72);
    pen.quadraticCurveTo(w * (0.5 + side * 0.12), h * 0.6, w / 2, h * 0.56);
    pen.closePath();
    pen.fill();
  }
};

/** A red flame with a silver cut, wrapped round half of Vulcan's first stage. Across: how far to the side it is seen from the front. */
const vulcanFlame: Draw = (pen, w, h) => {
  const HALF_WRAP = 88;
  const x = (seen: number) => w * (0.5 + THREE.MathUtils.radToDeg(Math.asin(seen)) / (2 * HALF_WRAP));
  const fill = (color: string, points: readonly (readonly [number, number])[]) => {
    const curve = new THREE.SplineCurve(points.map(([seen, down]) => new THREE.Vector2(x(seen), down * h)));
    pen.fillStyle = color;
    pen.beginPath();
    curve.getPoints(120).forEach(({ x: px, y: py }) => pen.lineTo(px, py));
    pen.closePath();
    pen.fill();
  };
  fill('#7f8487', [[-0.9, 0.18], [-0.55, 0.2], [-0.3, 0.33], [-0.2, 0.4], [-0.4, 0.36], [-0.75, 0.25], [-0.9, 0.18]]);
  fill('#c01f33', [[0.8, 0], [0.2, 0.03], [-0.3, 0.1], [-0.47, 0.19], [-0.33, 0.29], [-0.1, 0.36], [-0.12, 0.42], [-0.5, 0.48], [-0.92, 0.52], [-0.4, 0.47], [0.4, 0.41], [0.98, 0.36], [0.96, 0.2], [0.7, 0.1], [0.8, 0]]);
  fill('#c01f33', [[-0.95, 0.56], [-0.3, 0.5], [0.5, 0.45], [0.99, 0.41], [0.99, 0.62], [0.7, 0.79], [0.3, 0.88], [-0.3, 0.92], [-0.75, 0.96], [-0.95, 1], [-0.97, 0.78], [-0.95, 0.56]]);
};

export const EMBLEMS: Record<EmblemName, Draw> = {
  casc: roundel('#1a2a5e', cascArrow),
  'long-march': roundel('#2b3038', (pen, w, h) => {
    pen.translate(w * 0.26, h * 0.3);
    pen.transform(1, 0, -0.2, 1, w * 0.04, 0);
    text('LM', '#2b3038')(pen, w * 0.48, h * 0.4);
  }),
  ula: (pen, w, h) => {
    pen.save();
    pen.transform(1, 0, -0.18, 1, h * 0.12, 0);
    text('ULA', '#1d3f7d')(pen, w * 0.94, h * 0.8);
    pen.restore();
    pen.fillStyle = '#1d3f7d';
    pen.beginPath();
    pen.moveTo(0, h * 0.97);
    pen.quadraticCurveTo(w * 0.55, h * 0.8, w, h * 0.95);
    pen.quadraticCurveTo(w * 0.55, h * 0.87, 0, h * 0.97);
    pen.fill();
  },
  esa: (pen, w, h) => {
    pen.fillStyle = '#1b2f52';
    pen.beginPath();
    pen.arc(h * 0.5, h * 0.5, h * 0.42, 0, 2 * Math.PI);
    pen.fill();
    pen.strokeStyle = '#eceeed';
    pen.lineWidth = h * 0.09;
    pen.beginPath();
    pen.arc(h * 0.5, h * 0.5, h * 0.22, 0.15, 1.8 * Math.PI);
    pen.moveTo(h * 0.28, h * 0.5);
    pen.lineTo(h * 0.72, h * 0.5);
    pen.stroke();
    pen.save();
    pen.translate(h * 1.05, h * 0.06);
    text('esa', '#1b2f52')(pen, w - h * 1.1, h * 0.9);
    pen.restore();
  },
  nasa: nasaMeatball,
  'vulcan-flame': vulcanFlame,
};

/** Draws lying on its side, reading from the ground up. */
export const turned = (draw: Draw): Draw => (pen, w, h) => {
  pen.save();
  pen.translate(0, h);
  pen.rotate(-Math.PI / 2);
  draw(pen, h, w);
  pen.restore();
};

/** Black and white squares that cameras follow in flight. */
export const checks = (columns: number, rows: number, dark = '#111214', light = '#f0ece4'): Draw => (pen, w, h) => {
  for (let column = 0; column < columns; column++) {
    for (let row = 0; row < rows; row++) {
      pen.fillStyle = (column + row) % 2 ? light : dark;
      pen.fillRect((column * w) / columns, (row * h) / rows, w / columns + 1, h / rows + 1);
    }
  }
};

export const block = (color: string): Draw => (pen, w, h) => { pen.fillStyle = color; pen.fillRect(0, 0, w, h); };

// ─── Flags ───────────────────────────────────────────────────

const stripes = (pen: Pen, colors: readonly string[], w: number, h: number) => colors.forEach((color, k) => {
  pen.fillStyle = color;
  pen.fillRect(0, (k * h) / colors.length, w, h / colors.length + 1);
});

function star(pen: Pen, x: number, y: number, r: number, color: string, lean = 0): void {
  pen.fillStyle = color;
  pen.beginPath();
  for (let k = 0; k < 10; k++) {
    const [angle, reach] = [(k * Math.PI) / 5 - Math.PI / 2 + lean, k % 2 ? r * 0.382 : r];
    pen.lineTo(x + Math.cos(angle) * reach, y + Math.sin(angle) * reach);
  }
  pen.fill();
}

function disc(pen: Pen, x: number, y: number, r: number, color: string): void {
  pen.fillStyle = color;
  pen.beginPath();
  pen.arc(x, y, r, 0, 2 * Math.PI);
  pen.fill();
}

/** The four groups of bars at the corners of the Korean flag; true is an unbroken bar. */
const TRIGRAMS: [x: number, y: number, turn: number, bars: boolean[]][] = [
  [-1, -1, -0.98, [true, true, true]], [1, 1, -0.98, [false, false, false]], [1, -1, 0.98, [false, true, false]], [-1, 1, 0.98, [true, false, true]],
];

export const FLAGS: Record<Flag, Draw> = {
  us: (pen, w, h) => {
    stripes(pen, Array.from({ length: 13 }, (_, k) => (k % 2 ? '#ffffff' : '#b31942')), w, h);
    pen.fillStyle = '#0a3161';
    pen.fillRect(0, 0, w * 0.4, (h * 7) / 13);
    for (let row = 0; row < 9; row++) {
      for (let k = 0; k < (row % 2 ? 5 : 6); k++) star(pen, (w * 0.4 * (k * 2 + (row % 2 ? 2 : 1))) / 12, (h * 7 * (row + 1)) / 130, h * 0.031, '#ffffff');
    }
  },
  cn: (pen, w, h) => {
    stripes(pen, ['#ee1c25'], w, h);
    star(pen, w / 6, h / 4, h * 0.15, '#ffff00');
    [[1 / 3, 0.1], [0.4, 0.2], [0.4, 0.35], [1 / 3, 0.45]].forEach(([x, y]) => star(pen, x * w, y * h, h * 0.05, '#ffff00', Math.atan2(h / 4 - y * h, w / 6 - x * w) + Math.PI / 2));
  },
  in: (pen, w, h) => {
    stripes(pen, ['#ff9933', '#ffffff', '#138808'], w, h);
    const r = h * 0.145;
    pen.strokeStyle = '#000080';
    pen.lineWidth = h * 0.014;
    pen.beginPath();
    pen.arc(w / 2, h / 2, r, 0, 2 * Math.PI);
    for (let k = 0; k < 24; k++) { pen.moveTo(w / 2, h / 2); pen.lineTo(w / 2 + Math.cos((k * Math.PI) / 12) * r, h / 2 + Math.sin((k * Math.PI) / 12) * r); }
    pen.stroke();
  },
  jp: (pen, w, h) => { stripes(pen, ['#ffffff'], w, h); disc(pen, w / 2, h / 2, h * 0.3, '#bc002d'); },
  ru: (pen, w, h) => stripes(pen, ['#ffffff', '#0039a6', '#d52b1e'], w, h),
  kr: (pen, w, h) => {
    stripes(pen, ['#ffffff'], w, h);
    const r = h / 4;
    pen.save();
    pen.translate(w / 2, h / 2);
    pen.save();
    pen.rotate(Math.atan2(2, 3));
    disc(pen, 0, 0, r, '#cd2e3a');
    pen.fillStyle = '#0047a0';
    pen.beginPath();
    pen.arc(0, 0, r, 0, Math.PI);
    pen.arc(-r / 2, 0, r / 2, Math.PI, 0, true);
    pen.fill();
    disc(pen, -r / 2, 0, r / 2, '#cd2e3a');
    disc(pen, r / 2, 0, r / 2, '#0047a0');
    pen.restore();
    pen.fillStyle = '#000000';
    for (const [x, y, turn, bars] of TRIGRAMS) {
      pen.save();
      pen.translate(x * h * 0.42, y * h * 0.28);
      pen.rotate(turn);
      bars.forEach((isWhole, k) => {
        const top = (k - 1) * h * 0.062 - h * 0.021;
        if (isWhole) pen.fillRect(-h / 8, top, h / 4, h * 0.042);
        else for (const left of [-h / 8, h * 0.01]) pen.fillRect(left, top, h * 0.115, h * 0.042);
      });
      pen.restore();
    }
    pen.restore();
  },
  il: (pen, w, h) => {
    stripes(pen, ['#ffffff'], w, h);
    pen.fillStyle = '#0038b8';
    pen.fillRect(0, h * 0.094, w, h * 0.156);
    pen.fillRect(0, h * 0.75, w, h * 0.156);
    pen.strokeStyle = '#0038b8';
    pen.lineWidth = h * 0.035;
    for (const lean of [0, Math.PI]) {
      pen.beginPath();
      for (let k = 0; k < 3; k++) pen.lineTo(w / 2 + Math.sin(lean + (k * 2 * Math.PI) / 3) * h * 0.17, h / 2 - Math.cos(lean + (k * 2 * Math.PI) / 3) * h * 0.17);
      pen.closePath();
      pen.stroke();
    }
  },
  ir: (pen, w, h) => stripes(pen, ['#239f40', '#ffffff', '#da0000'], w, h),
  eu: (pen, w, h) => {
    stripes(pen, ['#003399'], w, h);
    for (let k = 0; k < 12; k++) star(pen, w / 2 + Math.sin((k * Math.PI) / 6) * h * 0.33, h / 2 - Math.cos((k * Math.PI) / 6) * h * 0.33, h * 0.055, '#ffcc00');
  },
  kz: (pen, w, h) => { stripes(pen, ['#00abc2'], w, h); disc(pen, w / 2, h * 0.42, h * 0.17, '#ffec2d'); },
  br: (pen, w, h) => {
    stripes(pen, ['#009739'], w, h);
    pen.fillStyle = '#fedd00';
    pen.beginPath();
    [[0.085, 0.5], [0.5, 0.12], [0.915, 0.5], [0.5, 0.88]].forEach(([x, y]) => pen.lineTo(x * w, y * h));
    pen.fill();
    disc(pen, w / 2, h / 2, h * 0.25, '#012169');
  },
};
