/**
 * What rockets are made of. Each surface is one material with small tiling maps
 * (relief, roughness, shade) that are computed once and shared by all rockets;
 * the colour comes from the vertices, so that one material can carry a whole
 * livery. Reliefs are heights in metres on tiles of a stated size in metres:
 * the slopes a light picks out are therefore the real ones.
 */

import * as THREE from 'three';
import { layeredNoise, lines, noise } from './texture-noise';

export type SurfaceName =
  | 'paint' | 'riveted' | 'metal' | 'steel' | 'foam' | 'carbon' | 'blanket' | 'bell' | 'tiles' | 'flown';

interface Look {
  /** Width and height of one tile, metres. */
  tile: readonly [number, number];
  /** Size of the maps; `rows` if they are not square. */
  pixels: number;
  rows?: number;
  roughness: number;
  metalness: number;
  /** Height of the surface in metres at a place on the tile (0…1), or the surface that has the same relief and polish. */
  relief: ((u: number, v: number) => number) | SurfaceName;
  /** Share of the colour that is reflected, 0…1. */
  shade?: (u: number, v: number) => number;
  /** Multiplies the roughness, 0…1. */
  polish?: (u: number, v: number) => number;
}

const MILLIMETRE = 0.001;

/** Barrel panels of a tank: circumferential welds, and a lengthwise one that is offset from barrel to barrel. */
function tankWelds(u: number, v: number, barrels: number, halfWidth: number): number {
  const barrel = Math.floor(v * barrels) % 2;
  return Math.max(lines(v, barrels, halfWidth), lines(u + barrel * 0.25, 2, halfWidth));
}

function paintLook(): Look {
  const waves = layeredNoise(4, 4, 11, 2);
  const dirt = layeredNoise(24, 3, 12, 3);
  const grain = noise(256, 256, 13);
  return {
    tile: [5.6, 5.6], pixels: 1024, roughness: 0.46, metalness: 0,
    relief: (u, v) => waves(u, v) * 1.6 * MILLIMETRE + tankWelds(u, v, 2, 0.004) * 0.9 * MILLIMETRE + grain(u, v) * 0.02 * MILLIMETRE,
    shade: (u, v) => 0.965 + dirt(u, v) * 0.03 - tankWelds(u, v, 2, 0.0022) * 0.07,
    polish: (u, v) => 0.86 + dirt(u, v) * 0.13,
  };
}

/** Skirts and rings: sheet metal on frames, held by rows of fasteners. */
function rivetedLook(): Look {
  const waves = layeredNoise(6, 6, 21, 2);
  const dirt = layeredNoise(20, 4, 22, 3);
  const rivet = (u: number, v: number) => {
    const row = lines(v, 4, 0.006) * lines(u, 40, 0.006);
    const column = lines(u, 4, 0.006) * lines(v, 40, 0.006);
    return Math.max(row, column);
  };
  const edge = (u: number, v: number) => Math.max(lines(u + 0.02, 4, 0.0025), lines(v + 0.02, 4, 0.0025));
  return {
    tile: [2.4, 2.4], pixels: 1024, roughness: 0.5, metalness: 0,
    relief: (u, v) => waves(u, v) * 0.8 * MILLIMETRE + rivet(u, v) * 1.6 * MILLIMETRE - edge(u, v) * 1.6 * MILLIMETRE,
    shade: (u, v) => 0.965 + dirt(u, v) * 0.03 - edge(u, v) * 0.22 - rivet(u, v) * 0.1,
    polish: (u, v) => 0.86 + dirt(u, v) * 0.13,
  };
}

function metalLook(): Look {
  const brushed = noise(4, 512, 31);
  const stains = layeredNoise(5, 5, 32, 3);
  return {
    tile: [1.5, 1.5], pixels: 512, roughness: 0.44, metalness: 0.85,
    relief: (u, v) => brushed(u, v) * 0.03 * MILLIMETRE + stains(u, v) * 0.25 * MILLIMETRE,
    shade: (u, v) => 0.9 + stains(u, v) * 0.1,
    polish: (u, v) => 0.8 + stains(u, v) * 0.2,
  };
}

/** Rings of rolled sheet, 1.83 m tall, that pull the wall in a little where they are welded. */
export const STEEL_RING = 1.83;
function steelLook(): Look {
  const dents = layeredNoise(7, 6, 41, 2);
  const brushed = noise(6, 512, 42);
  const stains = layeredNoise(10, 5, 43, 3);
  const RINGS = 2;
  const weld = (v: number, halfWidth: number) => lines(v, RINGS, halfWidth);
  const seam = (u: number, v: number) => lines(u + (Math.floor(v * RINGS) % 2) * 0.37, 1, 0.0016);
  return {
    tile: [7.0686, STEEL_RING * RINGS], pixels: 1024, roughness: 0.34, metalness: 1,
    relief: (u, v) => dents(u, v) * (0.8 + 1.6 * weld(v, 0.16)) * MILLIMETRE - weld(v, 0.09) * 1.6 * MILLIMETRE
      + Math.max(weld(v, 0.0035), seam(u, v)) * 0.8 * MILLIMETRE + brushed(u, v) * 0.02 * MILLIMETRE,
    shade: (u, v) => 0.93 + stains(u, v) * 0.06 - weld(v, 0.012) * 0.16 - weld(v, 0.0035) * 0.12 - seam(u, v) * 0.14,
    polish: (u, v) => 0.8 + stains(u, v) * 0.18 + weld(v, 0.012) * 0.2,
  };
}

/** Insulation sprayed on in overlapping passes and trimmed by hand in places. */
function foamLook(): Look {
  const lumps = layeredNoise(14, 26, 51, 4);
  const pores = noise(256, 256, 52);
  const patches = layeredNoise(5, 7, 53, 3);
  const passes = noise(1, 72, 54);
  return {
    tile: [4.2, 4.2], pixels: 1024, roughness: 0.97, metalness: 0,
    relief: (u, v) => lumps(u, v) * 5 * MILLIMETRE + pores(u, v) * 0.6 * MILLIMETRE + passes(u, v) * 2 * MILLIMETRE,
    shade: (u, v) => 0.88 + patches(u, v) * 0.06 + lumps(u, v) * 0.05 + passes(u, v) * 0.035 + pores(u, v) * 0.03,
  };
}

function carbonLook(): Look {
  const waves = layeredNoise(5, 5, 61, 2);
  const plies = noise(3, 64, 62);
  const dust = layeredNoise(12, 6, 63, 3);
  return {
    tile: [2, 2], pixels: 512, roughness: 0.42, metalness: 0,
    relief: (u, v) => waves(u, v) * 0.5 * MILLIMETRE + plies(u, v) * 0.06 * MILLIMETRE,
    shade: (u, v) => 0.86 + dust(u, v) * 0.12 + plies(u, v) * 0.03,
    polish: (u, v) => 0.8 + dust(u, v) * 0.2,
  };
}

/** Quilted cloth, as laced around engine bays. */
function blanketLook(): Look {
  const folds = layeredNoise(7, 7, 71, 4);
  const stitch = (u: number, v: number) => Math.max(lines(u, 4, 0.05), lines(v, 4, 0.05));
  return {
    tile: [1.6, 1.6], pixels: 512, roughness: 0.92, metalness: 0,
    relief: (u, v) => folds(u, v) * 9 * MILLIMETRE - stitch(u, v) * 7 * MILLIMETRE,
    shade: (u, v) => 0.86 + folds(u, v) * 0.1 - stitch(u, v) * 0.14,
  };
}

/** The wall of a bell: cooling tubes or channels running from throat to exit. */
function bellLook(): Look {
  const TUBES = 48;
  const heat = layeredNoise(6, 4, 81, 3);
  return {
    tile: [1, 1], pixels: 512, roughness: 0.5, metalness: 0.8,
    relief: (u, v) => Math.abs(Math.sin(u * TUBES * Math.PI)) * 1.6 * MILLIMETRE + heat(u, v) * 0.6 * MILLIMETRE,
    shade: (u, v) => 0.8 + Math.abs(Math.sin(u * TUBES * Math.PI)) * 0.12 + heat(u, v) * 0.1,
    polish: (u, v) => 0.82 + heat(u, v) * 0.18,
  };
}

/** Six-sided tiles standing on a corner, with open joints between them. */
export const HEX_TILE = 0.29; // across the flats, metres
function tilesLook(): Look {
  const [ACROSS, ROWS] = [6, 4];
  const step = (HEX_TILE * Math.sqrt(3)) / 2;
  const tile = [ACROSS * HEX_TILE, ROWS * step] as const;
  const wear = noise(ACROSS, ROWS, 91);
  const blotches = layeredNoise(8, 8, 92, 3);
  /** Distance to the edge of the nearest tile, metres, and which tile that is. */
  const nearest = (u: number, v: number) => {
    const [x, y] = [u * tile[0], v * tile[1]];
    const row = Math.round(y / step);
    let best = { edge: -1, column: 0, row: 0 };
    for (const r of [row - 1, row, row + 1]) {
      const shift = r & 1 ? 0.5 : 0;
      const column = Math.round(x / HEX_TILE - shift);
      const [dx, dy] = [Math.abs(x - (column + shift) * HEX_TILE), Math.abs(y - r * step)];
      const edge = HEX_TILE / 2 - Math.max(dx, dx / 2 + (dy * Math.sqrt(3)) / 2);
      if (edge > best.edge) best = { edge, column, row: r };
    }
    return best;
  };
  const GAP = 0.006;
  return {
    tile, pixels: 512, roughness: 0.68, metalness: 0,
    relief: (u, v) => Math.min(1, Math.max(0, nearest(u, v).edge - GAP / 2) / 0.008) * 5 * MILLIMETRE,
    shade: (u, v) => {
      const { edge, column, row } = nearest(u, v);
      const own = wear(((column % ACROSS) + ACROSS) / ACROSS % 1, ((row % ROWS) + ROWS) / ROWS % 1);
      return edge < GAP / 2 ? 0.25 : 0.82 + own * 0.14 + blotches(u, v) * 0.05;
    },
    polish: (u, v) => 0.84 + blotches(u, v) * 0.16,
  };
}

/** Height of the wall that the 'flown' map covers: a whole booster, so that nothing repeats. */
export const FLOWN = { girth: 3.66 * Math.PI, height: 48, tanksMeet: 15.8, top: 41.2 };
/**
 * Paint of a booster that has come back through its own exhaust. After NASA's
 * photographs of Crew-4 (KSC-20220419-PH-SPX02_0002 and _0004): streaks along the
 * flight, a darker kerosene tank, and pale flakes under the interstage.
 */
function flownLook(): Look {
  const streaks = layeredNoise(48, 5, 101, 3);
  const clouds = layeredNoise(5, 14, 102, 4);
  const flakes = layeredNoise(26, 90, 103, 2);
  return {
    tile: [FLOWN.girth, FLOWN.height], pixels: 512, rows: 1024, roughness: 0.62, metalness: 0,
    relief: 'paint',
    shade: (u, v) => {
      const height = v * FLOWN.height;
      const tank = height > FLOWN.tanksMeet ? 0.33 : 0.2;
      const weld = lines((height - FLOWN.tanksMeet) / FLOWN.height, 1, 0.006) * 0.12;
      const scraped = Math.max(0, 1 - (FLOWN.top - height) / 3.4) * Math.max(0, Math.min(1, (flakes(u, v) - 0.12) * 5)) * 0.4;
      return Math.max(0.05, tank * (1 + streaks(u, v) * 0.55 + clouds(u, v) * 0.5) + weld + (height < FLOWN.top ? scraped : 0));
    },
  };
}

const LOOKS: Record<SurfaceName, () => Look> = {
  paint: paintLook, riveted: rivetedLook, metal: metalLook, steel: steelLook, foam: foamLook,
  carbon: carbonLook, blanket: blanketLook, bell: bellLook, tiles: tilesLook, flown: flownLook,
};

function mapOf(columns: number, rows: number, bytes: Uint8Array<ArrayBuffer>): THREE.DataTexture {
  const map = new THREE.DataTexture(bytes, columns, rows);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.anisotropy = 8;
  map.needsUpdate = true;
  return map;
}

type Pattern = (u: number, v: number) => number;

function sample(columns: number, rows: number, value: Pattern): Float32Array {
  const samples = new Float32Array(columns * rows);
  for (let row = 0, k = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) samples[k++] = value((column + 0.5) / columns, (row + 0.5) / rows);
  }
  return samples;
}

function normalMap(relief: Pattern, pixels: number, tile: Look['tile']): THREE.DataTexture {
  const heights = sample(pixels, pixels, relief);
  const bytes = new Uint8Array(pixels * pixels * 4);
  const [perU, perV] = tile.map(metres => pixels / (2 * metres));
  for (let row = 0; row < pixels; row++) {
    const [below, above] = [((row + pixels - 1) % pixels) * pixels, ((row + 1) % pixels) * pixels];
    for (let column = 0; column < pixels; column++) {
      const slopeU = (heights[row * pixels + ((column + 1) % pixels)] - heights[row * pixels + ((column + pixels - 1) % pixels)]) * perU;
      const slopeV = (heights[above + column] - heights[below + column]) * perV;
      const length = Math.hypot(slopeU, slopeV, 1);
      const at = (row * pixels + column) * 4;
      bytes[at] = 127.5 - (slopeU / length) * 127.5;
      bytes[at + 1] = 127.5 - (slopeV / length) * 127.5;
      bytes[at + 2] = 127.5 + 127.5 / length;
      bytes[at + 3] = 255;
    }
  }
  return mapOf(pixels, pixels, bytes);
}

const toByte = (value: number): number => Math.max(0, Math.min(255, value * 255));

/** A share of light or of roughness: plain numbers, so no colour space. */
function greyMap(columns: number, rows: number, value: Pattern): THREE.DataTexture {
  const bytes = new Uint8Array(columns * rows * 4);
  sample(columns, rows, value).forEach((sampled, k) => {
    bytes.fill(toByte(sampled), k * 4, k * 4 + 3);
    bytes[k * 4 + 3] = 255;
  });
  return mapOf(columns, rows, bytes);
}

export interface Surface {
  material: THREE.MeshStandardMaterial;
  /** Width and height of one tile of its maps, metres. */
  tile: readonly [number, number];
}

const made = new Map<SurfaceName, Surface>();

/** The same map on tiles of another size. The graphics card keeps one copy. */
function borrowed(map: THREE.Texture | null, from: Look['tile'], to: Look['tile']): THREE.Texture | null {
  if (!map) return null;
  const copy = map.clone();
  copy.repeat.set(to[0] / from[0], to[1] / from[1]);
  return copy;
}

export function surface(name: SurfaceName): Surface {
  let known = made.get(name);
  if (!known) {
    const { relief, shade, polish, pixels, rows = pixels, tile, roughness, metalness } = LOOKS[name]();
    const material = new THREE.MeshStandardMaterial({ name, vertexColors: true, roughness, metalness });
    if (typeof relief === 'string') {
      const lender = surface(relief);
      material.normalMap = borrowed(lender.material.normalMap, lender.tile, tile);
      material.roughnessMap = borrowed(lender.material.roughnessMap, lender.tile, tile);
    } else {
      material.normalMap = normalMap(relief, pixels, tile);
    }
    if (shade) material.map = greyMap(pixels, rows, shade);
    if (polish) material.roughnessMap = greyMap(pixels, rows, polish);
    known = { material, tile };
    made.set(name, known);
  }
  return known;
}
