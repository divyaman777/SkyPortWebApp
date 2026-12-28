/**
 * The ground below the ride: curved squares of photographed land, raised to
 * their measured heights. Squares are made shortly before they come into view
 * and thrown away behind it, because all of them at once would fill the memory
 * of a phone.
 */

import * as THREE from 'three';
import { EARTH_RADIUS, EARTH_RADIUS_KM, UNITS_PER_KM } from '@/lib/space-scale';
import { FIRST_CLOUD_ZOOM, GroundLoader, HEIGHT_ZOOMS_OUT, heightAt, LAST_CLOUD_ZOOM, LAST_HEIGHT_ZOOM, LAST_LIGHTS_ZOOM, pieceKey, readHeights, type GroundPiece } from '@/lib/ride/ground-loader';
import { chooseTiles, latitudeOf, longitudeOf, placeOnEarth, tileKey, tileKm, TILE_PIXELS, within, type GroundView, type Tile } from '@/lib/ride/ground-tiles';
import { createGroundMaterial, type GroundUniforms } from './ground-material';

const FLAT_BELOW_ZOOM = 7; // from so far away mountains have no height
const [FINE_STEPS, COARSE_STEPS] = [32, 16];
/** Neighbours of different sharpness leave thin gaps; a curtain hangs down from each edge to close them. */
const RELIEF_CURTAIN = 0.035; // of the width of a square
/** Squares are made up to four seconds before they are seen. A slow device needs longer for the frames of a video. */
const KEEP_MS = 5000;
const KEEP_FRAMES = 40;
const UPLOADS_PER_FRAME = 3;

const CHECK_COVERS_EVERY = 30; // frames

interface SharedPicture {
  coming: Promise<THREE.Texture | null>;
  /** Once it has come. */
  texture: THREE.Texture | null;
  lastWanted: number;
}

interface Square {
  mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  /** Which photos its clouds are from. */
  clouds: string | null;
  hasLights: boolean;
  lastSeen: number;
  /** By the clock on the wall, ms. */
  lastWanted: number;
}

const heightTile = (tile: Tile): Tile => within(tile, Math.min(LAST_HEIGHT_ZOOM, Math.max(0, tile.z - HEIGHT_ZOOMS_OUT))).tile;

/** What lies over the bare land. */
export interface Cover {
  /** Which photos of them: see `cloudPhotos`. */
  clouds: string | null;
  /** The lamps of the night. */
  lights?: boolean;
}

/** All files that a square needs. */
export function piecesOf(tile: Tile, { clouds, lights }: Cover): GroundPiece[] {
  return [
    { layer: 'photo', tile },
    ...(tile.z >= FLAT_BELOW_ZOOM ? [{ layer: 'heights' as const, tile: heightTile(tile) }] : []),
    ...(clouds ? [{ layer: 'clouds' as const, tile: within(tile, LAST_CLOUD_ZOOM).tile, photos: clouds }] : []),
    ...(lights ? [{ layer: 'lights' as const, tile: within(tile, LAST_LIGHTS_ZOOM).tile }] : []),
  ];
}

async function readTexture(file: Blob): Promise<THREE.Texture> {
  const texture = new THREE.Texture(await createImageBitmap(file));
  texture.flipY = false;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  texture.needsUpdate = true;
  return texture;
}

/** @param heights of a wider square that holds this one; null = sea level */
function squareGeometry(tile: Tile, heights: Float32Array | null, steps: number): { geometry: THREE.BufferGeometry; centre: THREE.Vector3 } {
  const { z, x, y } = tile;
  const part = within(tile, heightTile(tile).z);
  const centre = placeOnEarth(latitudeOf(y + 0.5, z), longitudeOf(x + 0.5, z), EARTH_RADIUS, new THREE.Vector3());
  const side = steps + 3; // with the curtain
  const [positions, uvs, globe] = [new Float32Array(side * side * 3), new Float32Array(side * side * 2), new Float32Array(side * side * 2)];
  const width = tileKm(tile);
  // Without relief, neighbours only differ in how closely they follow the curve of the Earth
  const curtainKm = heights ? width * RELIEF_CURTAIN : 0.005 + (width / steps) ** 2 / (4 * EARTH_RADIUS_KM);
  const point = new THREE.Vector3();
  for (let i = 0; i < side * side; i++) {
    const [column, row] = [(i % side) - 1, Math.floor(i / side) - 1];
    const isCurtain = column < 0 || row < 0 || column > steps || row > steps;
    const u = Math.min(1, Math.max(0, column / steps));
    const v = Math.min(1, Math.max(0, row / steps));
    const metres = heights ? heightAt(heights, part.left + u * part.scale, part.top + v * part.scale) : 0;
    const [lat, lon] = [latitudeOf(y + v, z), longitudeOf(x + u, z)];
    placeOnEarth(lat, lon, EARTH_RADIUS + (metres / 1000 - (isCurtain ? curtainKm : 0)) * UNITS_PER_KM, point).sub(centre).toArray(positions, i * 3);
    uvs.set([u, v], i * 2);
    globe.set([lon / (2 * Math.PI) + 0.5, lat / Math.PI + 0.5], i * 2);
  }
  const indices: number[] = [];
  for (let row = 0; row < side - 1; row++) {
    for (let column = 0; column < side - 1; column++) {
      const [a, b, c, d] = [row * side + column, row * side + column + 1, (row + 1) * side + column, (row + 1) * side + column + 1];
      indices.push(a, c, b, b, c, d);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geometry.setAttribute('globe', new THREE.BufferAttribute(globe, 2));
  geometry.setIndex(indices);
  return { geometry, centre };
}

export class GroundPainter {
  /** To be put into a group that turns with the Earth. */
  readonly group = new THREE.Group();
  readonly loader = new GroundLoader();
  /** True while some of the view has no square at all, not even a coarse one. */
  hasGap = true;
  private readonly squares = new Map<string, Square>();
  private readonly making = new Map<string, Promise<void>>();
  private readonly heights = new Map<string, Promise<Float32Array | null>>();
  /** Pictures that several squares share: clouds and lamps. */
  private readonly covers = new Map<string, SharedPicture>();
  private readonly notUploaded: THREE.Texture[] = [];
  private frame = 0;
  private isDisposed = false;

  constructor(private readonly gl: THREE.WebGLRenderer, private readonly uniforms: GroundUniforms, private readonly quality: 'high' | 'low') {}

  private readHeights(tile: Tile): Promise<Float32Array | null> {
    const key = tileKey(tile);
    let heights = this.heights.get(key);
    if (!heights) {
      heights = this.loader.file({ layer: 'heights', tile }).then(file => (file ? readHeights(file, (tileKm(tile) * 1000) / TILE_PIXELS) : null)).catch(() => null);
      this.heights.set(key, heights);
    }
    return heights;
  }

  private readCover(piece: GroundPiece): Promise<THREE.Texture | null> {
    const key = pieceKey(piece);
    let cover = this.covers.get(key);
    if (!cover) {
      const coming = this.loader.file(piece).then(async file => {
        if (!file) return null;
        const texture = await readTexture(file);
        this.notUploaded.push(texture);
        return texture;
      }).catch(() => null);
      cover = { coming, texture: null, lastWanted: 0 };
      this.covers.set(key, cover);
      void coming.then(texture => { cover!.texture = texture; });
    }
    cover.lastWanted = performance.now();
    return cover.coming;
  }

  private async make(tile: Tile, cover: Cover): Promise<void> {
    const key = tileKey(tile);
    if (!this.squares.has(key)) {
      const [file, heights] = await Promise.all([
        this.loader.file({ layer: 'photo', tile }), tile.z >= FLAT_BELOW_ZOOM ? this.readHeights(heightTile(tile)) : null,
      ]);
      if (!file || this.isDisposed) return;
      const photo = await readTexture(file);
      const { geometry, centre } = squareGeometry(tile, heights, this.quality === 'high' ? FINE_STEPS : COARSE_STEPS);
      const mesh = new THREE.Mesh(geometry, createGroundMaterial(this.uniforms, photo, this.quality === 'high' ? 12 : 8));
      mesh.position.copy(centre);
      mesh.renderOrder = tile.z;
      mesh.material.polygonOffset = true;
      mesh.visible = false;
      mesh.frustumCulled = false; // chosen by what is in view already
      this.group.add(mesh);
      this.notUploaded.push(photo);
      this.squares.set(key, { mesh, clouds: null, hasLights: false, lastSeen: this.frame, lastWanted: performance.now() });
    }
    const square = this.squares.get(key)!;
    await Promise.all([cover.clouds && this.addClouds(square, tile, cover.clouds), cover.lights && this.addLights(square, tile)]);
  }

  /** The coarse clouds as soon as they are there, then the fine ones. */
  private async addClouds(square: Square, tile: Tile, photos: string): Promise<void> {
    if (square.clouds === photos) return;
    square.clouds = photos;
    let shown = -1;
    await Promise.all([FIRST_CLOUD_ZOOM, LAST_CLOUD_ZOOM].map(async zoom => {
      const { tile: wider, scale, left, top } = within(tile, zoom);
      const clouds = await this.readCover({ layer: 'clouds', tile: wider, photos });
      if (!clouds || zoom < shown || square.clouds !== photos) return;
      shown = zoom;
      const { uniforms } = square.mesh.material;
      uniforms.uClouds.value = clouds;
      uniforms.uCloudPart.value.set(scale, left, top);
      uniforms.uHasClouds.value = 1;
    }));
  }

  private async addLights(square: Square, tile: Tile): Promise<void> {
    if (square.hasLights) return;
    square.hasLights = true;
    const { tile: wider, scale, left, top } = within(tile, LAST_LIGHTS_ZOOM);
    const lights = await this.readCover({ layer: 'lights', tile: wider });
    if (!lights) return;
    const { uniforms } = square.mesh.material;
    uniforms.uLights.value = lights;
    uniforms.uLightsPart.value.set(scale, left, top);
  }

  /** Downloads everything that this view needs, for later. */
  async fetch(view: GroundView, cover: Cover): Promise<void> {
    await Promise.all(chooseTiles(view).flatMap(tile => piecesOf(tile, cover)).map(piece => this.loader.file(piece)));
  }

  /** Makes everything that this view needs. Resolves when it is there. */
  async prepare(view: GroundView, cover: Cover): Promise<void> {
    await Promise.all(chooseTiles(view).map(tile => {
      const key = `${tileKey(tile)}+${cover.clouds ?? ''}${cover.lights ? '+lights' : ''}`;
      const square = this.squares.get(tileKey(tile));
      if (square) Object.assign(square, { lastSeen: this.frame, lastWanted: performance.now() });
      if (square && (square.clouds === cover.clouds || !cover.clouds) && (square.hasLights || !cover.lights)) return undefined;
      let making = this.making.get(key);
      if (!making) {
        making = this.make(tile, cover)
          .catch(err => console.warn(`[SKYPORT] No ground for ${key}:`, err))
          .finally(() => this.making.delete(key));
        this.making.set(key, making);
      }
      return making;
    }));
  }

  /** Shows the squares of this view; where one is missing, a coarser one stands in. */
  show(view: GroundView): void {
    this.frame++;
    this.hasGap = false;
    for (const { mesh } of this.squares.values()) mesh.visible = false;
    for (const tile of chooseTiles(view)) {
      let isCovered = false;
      for (let zoom = tile.z; zoom >= 0; zoom--) {
        const square = this.squares.get(tileKey(within(tile, zoom).tile));
        if (!square) continue;
        square.mesh.visible = true;
        square.lastSeen = this.frame;
        // A coarser square that stands in reaches under finer neighbours, which must stay on top
        square.mesh.material.polygonOffsetFactor = tile.z - zoom;
        isCovered = true;
        break;
      }
      this.hasGap ||= !isCovered;
    }
    // A picture's way to the graphics chip takes time: a few in each frame, before they are seen
    for (const texture of this.notUploaded.splice(0, UPLOADS_PER_FRAME)) this.gl.initTexture(texture);
    this.throwAway();
  }

  private throwAway(): void {
    const now = performance.now();
    for (const [key, square] of this.squares) {
      if (this.frame - square.lastSeen <= KEEP_FRAMES || now - square.lastWanted <= KEEP_MS) continue;
      this.discard(square);
      this.squares.delete(key);
    }
    if (this.frame % CHECK_COVERS_EVERY === 0) this.throwCoversAway(now);
  }

  private throwCoversAway(now: number): void {
    const inUse = new Set([...this.squares.values()].flatMap(({ mesh: { material: { uniforms } } }) => [uniforms.uClouds.value, uniforms.uLights.value]));
    for (const [key, { texture, lastWanted }] of this.covers) {
      if (!texture || inUse.has(texture) || now - lastWanted <= KEEP_MS) continue;
      texture.dispose();
      this.covers.delete(key);
    }
  }

  private discard({ mesh }: Square): void {
    this.group.remove(mesh);
    mesh.geometry.dispose();
    (mesh.material.uniforms.uPhoto.value as THREE.Texture).dispose();
    mesh.material.dispose();
  }

  /** Height of a place, km. Null if it is not known. */
  async groundHeight(lat: number, lon: number): Promise<number | null> {
    const count = 2 ** LAST_HEIGHT_ZOOM;
    const column = ((lon + 180) / 360) * count;
    const row = ((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2) * count;
    const heights = await this.readHeights({ z: LAST_HEIGHT_ZOOM, x: Math.floor(column), y: Math.floor(row) });
    return heights && heightAt(heights, column % 1, row % 1) / 1000;
  }

  dispose(): void {
    this.isDisposed = true;
    this.loader.dispose();
    for (const square of this.squares.values()) this.discard(square);
    this.squares.clear();
    for (const { coming } of this.covers.values()) void coming.then(texture => texture?.dispose());
  }
}
