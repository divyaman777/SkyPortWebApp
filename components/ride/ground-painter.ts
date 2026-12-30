/**
 * The ground below the ride: curved squares of photographed land, raised to
 * their measured heights. Squares are made shortly before they come into view
 * and thrown away behind it, because all of them at once would fill the memory
 * of a phone.
 */

import * as THREE from 'three';
import { EARTH_RADIUS, EARTH_RADIUS_KM, UNITS_PER_KM } from '@/lib/space-scale';
import { cloudKey, cloudsOver, fadePhotos, type Clouds } from '@/lib/ride/cloud-photos';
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

const CHECK_SHARED_EVERY = 30; // frames
/** Looks this often whether something that got lost can be had by now. */
const MEND_EVERY = 30; // frames

/** One photo so much wider serves 64 squares, until each has its own and wherever one gets lost. The second is for when the first is lost or late, too. */
const WIDE_ZOOMS_OUT = [3, 6];
const WIDE_PATIENCE_MS = 1000;
/** Share of the squares in view that may still be blurred when the film goes on: a single slow photo must not stop it. */
const MAY_BE_LATE = 0.1;
const LOOK_AGAIN_MS = 100;
/** Heights come from the slowest service. After this time a square is shown flat, and raised when they are there. */
const HEIGHTS_PATIENCE_MS = 3000;
/** A move by more than this, against the height of the camera, is a jump to another place. */
const JUMP = 1;
/** After a jump the globe alone is shown until there is land everywhere, but not for longer than this. */
const LONGEST_ARRIVAL_MS = 3000;

interface SharedPicture {
  coming: Promise<THREE.Texture | null>;
  /** Once it has come. */
  texture: THREE.Texture | null;
  lastWanted: number;
}

interface Square {
  mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  /** Of the photo that it shows; -1 = none yet. */
  photoZoom: number;
  /** The sharp one, which no other square uses. */
  ownPhoto: THREE.Texture | null;
  /** Its heights have not come yet. */
  isFlat: boolean;
  /** Which photos its clouds are from: see `cloudKey`. */
  clouds: string | null;
  /** -1 = none of those photos yet. */
  cloudZoom: number;
  hasLights: boolean;
  lastSeen: number;
  /** By the clock on the wall, ms. */
  lastWanted: number;
}

const heightTile = (tile: Tile): Tile => within(tile, Math.min(LAST_HEIGHT_ZOOM, Math.max(0, tile.z - HEIGHT_ZOOMS_OUT))).tile;

/** What lies over the bare land. */
export interface Cover {
  clouds: Clouds | null;
  /** The lamps of the night. */
  lights?: boolean;
}

const widerZooms = ({ z }: Tile): number[] => WIDE_ZOOMS_OUT.map(out => Math.max(0, z - out));
const isHilly = ({ z }: Tile): boolean => z >= FLAT_BELOW_ZOOM;

const cloudPieces = (tile: Tile, zoom: number, clouds: Clouds): GroundPiece[] => {
  const { tile: wider } = within(tile, zoom);
  return cloudsOver(wider, clouds).photos.map(photos => ({ layer: 'clouds', tile: wider, photos }));
};

/** The few files that many squares share. They are enough to have no holes anywhere. */
export function simplePiecesOf(tile: Tile, { clouds }: Cover): GroundPiece[] {
  return [
    { layer: 'photo', tile: within(tile, widerZooms(tile)[0]).tile },
    ...(isHilly(tile) ? [{ layer: 'heights' as const, tile: heightTile(tile) }] : []),
    ...(clouds ? cloudPieces(tile, FIRST_CLOUD_ZOOM, clouds) : []),
  ];
}

/** All files that a square needs. */
export function piecesOf(tile: Tile, cover: Cover): GroundPiece[] {
  const { clouds, lights } = cover;
  return [
    ...simplePiecesOf(tile, cover),
    { layer: 'photo', tile },
    ...(clouds ? cloudPieces(tile, LAST_CLOUD_ZOOM, clouds) : []),
    ...(lights ? [{ layer: 'lights' as const, tile: within(tile, LAST_LIGHTS_ZOOM).tile }] : []),
  ];
}

const nothingAfter = (ms: number): Promise<null> => new Promise(resolve => setTimeout(() => resolve(null), ms));

async function readTexture(picture: Blob | HTMLCanvasElement): Promise<THREE.Texture> {
  const texture = new THREE.Texture(await createImageBitmap(picture));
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
  /** Pictures that several squares share: wide photos, clouds and lamps. */
  private readonly shared = new Map<string, SharedPicture>();
  private readonly notUploaded: THREE.Texture[] = [];
  /** Every square that was ever to be made, and what was to lie over it. Others are not missed: while a rocket stands on its site, nobody sees the land. */
  private readonly asked = new Map<string, Cover>();
  /** Squares of views that are being prepared, and of how many. */
  private readonly held = new Map<string, number>();
  private readonly lastEye = new THREE.Vector3();
  /** When the camera last jumped, ms; null once the land there has been complete. */
  private jumpedAt: number | null = null;
  private frame = 0;
  private isDisposed = false;

  constructor(private readonly gl: Pick<THREE.WebGLRenderer, 'initTexture'>, private readonly uniforms: GroundUniforms, private readonly quality: 'high' | 'low') {}

  /** Null if they cannot be had just now: worth asking again later. */
  private readHeights(tile: Tile): Promise<Float32Array | null> {
    const key = tileKey(tile);
    const known = this.heights.get(key);
    if (known) return known;
    const heights = this.loader.file({ layer: 'heights', tile }, true).then(file => (file ? readHeights(file, (tileKm(tile) * 1000) / TILE_PIXELS) : null)).catch(() => null);
    this.heights.set(key, heights);
    void heights.then(there => { if (!there) this.heights.delete(key); });
    return heights;
  }

  /** Null if it cannot be had just now: worth asking again later. @param join makes one picture out of several files */
  private readShared(pieces: GroundPiece[], join?: (files: Blob[]) => Promise<HTMLCanvasElement>): Promise<THREE.Texture | null> {
    const key = pieces.map(pieceKey).join(' ');
    let shared = this.shared.get(key);
    if (!shared) {
      const coming = Promise.all(pieces.map(piece => this.loader.file(piece, true))).then(async answers => {
        const files = answers.filter(file => file !== null);
        if (files.length < pieces.length) return null;
        const texture = await readTexture(join ? await join(files) : files[0]);
        this.notUploaded.push(texture);
        return texture;
      }).catch(() => null);
      shared = { coming, texture: null, lastWanted: 0 };
      this.shared.set(key, shared);
      void coming.then(texture => {
        if (texture) shared!.texture = texture;
        else this.shared.delete(key);
      });
    }
    shared.lastWanted = performance.now();
    return shared.coming;
  }

  private squareGeometry(tile: Tile, heights: Float32Array | null) {
    return squareGeometry(tile, heights, this.quality === 'high' ? FINE_STEPS : COARSE_STEPS);
  }

  /** Bare and invisible at first. */
  private async squareFor(tile: Tile): Promise<Square | null> {
    const key = tileKey(tile);
    const heights = isHilly(tile) && !this.squares.has(key) ? await Promise.race([this.readHeights(heightTile(tile)), nothingAfter(HEIGHTS_PATIENCE_MS)]) : null;
    const known = this.squares.get(key);
    if (known || this.isDisposed) return known ?? null;
    const { geometry, centre } = this.squareGeometry(tile, heights);
    const mesh = new THREE.Mesh(geometry, createGroundMaterial(this.uniforms, this.quality === 'high' ? 12 : 8));
    mesh.position.copy(centre);
    mesh.renderOrder = tile.z;
    mesh.material.polygonOffset = true;
    mesh.visible = false;
    mesh.frustumCulled = false; // chosen by what is in view already
    this.group.add(mesh);
    const square: Square = {
      mesh, photoZoom: -1, ownPhoto: null, isFlat: isHilly(tile) && !heights, clouds: null, cloudZoom: -1, hasLights: false, lastSeen: this.frame, lastWanted: performance.now(),
    };
    this.squares.set(key, square);
    return square;
  }

  private async make(tile: Tile, cover: Cover): Promise<void> {
    void this.loader.file({ layer: 'photo', tile }, true); // side by side with the heights
    const square = await this.squareFor(tile);
    if (!square) return;
    await Promise.all([
      square.isFlat && this.raise(square, tile),
      this.addWidePhoto(square, tile),
      this.addSharpPhoto(square, tile),
      cover.clouds && this.addClouds(square, tile, cover.clouds),
      cover.lights && this.addLights(square, tile),
    ]);
  }

  private async raise(square: Square, tile: Tile): Promise<void> {
    const heights = await this.readHeights(heightTile(tile));
    if (!heights || !square.isFlat) return;
    square.isFlat = false;
    square.mesh.geometry.dispose();
    square.mesh.geometry = this.squareGeometry(tile, heights).geometry;
  }

  private async addWidePhoto(square: Square, tile: Tile): Promise<void> {
    for (const zoom of widerZooms(tile)) {
      const { tile: wider, scale, left, top } = within(tile, zoom);
      if (square.photoZoom >= wider.z) return;
      const coming = this.readShared([{ layer: 'photo', tile: wider }]);
      const photo = await Promise.race([coming, nothingAfter(WIDE_PATIENCE_MS)]);
      if (!photo) continue; // if it still comes, mending finds it
      if (square.photoZoom >= wider.z) return;
      square.photoZoom = wider.z;
      const { uniforms } = square.mesh.material;
      uniforms.uPhoto.value = photo;
      uniforms.uPhotoPart.value.set(scale, left, top);
      return;
    }
  }

  private async addSharpPhoto(square: Square, tile: Tile): Promise<void> {
    if (square.ownPhoto) return;
    const file = await this.loader.file({ layer: 'photo', tile }, true);
    if (!file || square.ownPhoto) return;
    const photo = await readTexture(file);
    if (square.ownPhoto || this.squares.get(tileKey(tile)) !== square) return photo.dispose(); // too late
    this.notUploaded.push(photo);
    square.ownPhoto = photo;
    square.photoZoom = tile.z;
    const { uniforms } = square.mesh.material;
    uniforms.uPhoto.value = photo;
    uniforms.uPhotoPart.value.set(1, 0, 0);
  }

  /** The coarse clouds as soon as they are there, then the fine ones. */
  private async addClouds(square: Square, tile: Tile, clouds: Clouds): Promise<void> {
    const key = cloudKey(clouds);
    if (square.clouds !== key) Object.assign(square, { clouds: key, cloudZoom: -1 });
    await Promise.all([FIRST_CLOUD_ZOOM, LAST_CLOUD_ZOOM].map(async zoom => {
      const { tile: wider, scale, left, top } = within(tile, zoom);
      if (wider.z <= square.cloudZoom) return;
      const pieces = cloudPieces(tile, zoom, clouds);
      const picture = await this.readShared(pieces, pieces.length > 1 ? files => fadePhotos(files, cloudsOver(wider, clouds).fade) : undefined);
      if (!picture || wider.z <= square.cloudZoom || square.clouds !== key) return;
      square.cloudZoom = wider.z;
      const { uniforms } = square.mesh.material;
      uniforms.uClouds.value = picture;
      uniforms.uCloudPart.value.set(scale, left, top);
      uniforms.uHasClouds.value = 1;
    }));
  }

  private async addLights(square: Square, tile: Tile): Promise<void> {
    if (square.hasLights) return;
    const { tile: wider, scale, left, top } = within(tile, LAST_LIGHTS_ZOOM);
    const lights = await this.readShared([{ layer: 'lights', tile: wider }]);
    if (!lights) return;
    square.hasLights = true;
    const { uniforms } = square.mesh.material;
    uniforms.uLights.value = lights;
    uniforms.uLightsPart.value.set(scale, left, top);
  }

  private isFinished(tile: Tile, { clouds, lights }: Cover): boolean {
    const square = this.squares.get(tileKey(tile));
    return square !== undefined && square.ownPhoto !== null && !square.isFlat
      && (!clouds || (square.clouds === cloudKey(clouds) && square.cloudZoom === Math.min(tile.z, LAST_CLOUD_ZOOM))) && (!lights || square.hasLights);
  }

  /** Downloads everything that this view needs, for later. */
  async fetch(view: GroundView, cover: Cover): Promise<void> {
    await Promise.all(chooseTiles(view).flatMap(tile => piecesOf(tile, cover)).map(piece => this.loader.file(piece)));
  }

  /** Downloads only what this view needs to have no holes. */
  async fetchSimple(view: GroundView, cover: Cover): Promise<void> {
    await Promise.all(chooseTiles(view).flatMap(tile => simplePiecesOf(tile, cover)).map(piece => this.loader.file(piece)));
  }

  /** Makes everything that this view needs. Resolves when it is there, or cannot be had just now. */
  async prepare(view: GroundView, cover: Cover): Promise<void> {
    const tiles = chooseTiles(view);
    await this.hold(tiles, this.finish(tiles, () => cover));
  }

  /** The same, but resolves as soon as the view has no holes and nearly all of it is sharp, or cannot get sharper for now. */
  async prepareNearly(view: GroundView, cover: Cover): Promise<void> {
    const tiles = chooseTiles(view);
    const everything = this.finish(tiles, () => cover).then(() => true);
    const isSharp = () => tiles.filter(tile => !this.isFinished(tile, cover)).length <= tiles.length * MAY_BE_LATE;
    const isGood = () => tiles.every(tile => this.isCovered(tile, cover.clouds !== null)) && (this.loader.isInTrouble || isSharp());
    const untilGood = async () => {
      while (!isGood() && !(await Promise.race([everything, nothingAfter(LOOK_AGAIN_MS)])));
    };
    await this.hold(tiles, untilGood());
  }

  /** Keeps the first squares of a view from being thrown away while the last ones are still on their way. */
  private async hold(tiles: Tile[], work: Promise<void>): Promise<void> {
    const keys = tiles.map(tileKey);
    for (const key of keys) this.held.set(key, (this.held.get(key) ?? 0) + 1);
    await work;
    for (const key of keys) {
      const others = this.held.get(key)! - 1;
      if (others > 0) this.held.set(key, others);
      else this.held.delete(key);
      const square = this.squares.get(key);
      if (square) square.lastWanted = performance.now();
    }
  }

  private async finish(tiles: Tile[], coverOf: (tile: Tile) => Cover): Promise<void> {
    for (const tile of tiles) {
      this.asked.set(tileKey(tile), coverOf(tile));
      const square = this.squares.get(tileKey(tile));
      if (square) Object.assign(square, { lastSeen: this.frame, lastWanted: performance.now() });
    }
    const unfinished = tiles.filter(tile => !this.isFinished(tile, coverOf(tile)));
    // What closes the holes stands in line before what makes them sharp
    for (const piece of unfinished.flatMap(tile => simplePiecesOf(tile, coverOf(tile)))) void this.loader.file(piece, true);
    await Promise.all(unfinished.map(tile => {
      const cover = coverOf(tile);
      const key = `${tileKey(tile)}+${cover.clouds ? cloudKey(cover.clouds) : ''}${cover.lights ? '+lights' : ''}`;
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

  /** The square itself, or a coarser one that holds it. */
  private showable(tile: Tile): { square: Square; zoom: number } | null {
    for (let zoom = tile.z; zoom >= 0; zoom--) {
      const square = this.squares.get(tileKey(within(tile, zoom).tile));
      if (square && square.photoZoom >= 0) return { square, zoom };
    }
    return null;
  }

  /** The finer squares inside it, as far as they are there: on the way up they were in view a moment ago. */
  private quartersOf({ z, x, y }: Tile): Square[] {
    return [[0, 0], [1, 0], [0, 1], [1, 1]].flatMap(([dx, dy]) => {
      const square = this.squares.get(tileKey({ z: z + 1, x: x * 2 + dx, y: y * 2 + dy }));
      return square && square.photoZoom >= 0 ? [square] : [];
    });
  }

  private reveal(square: Square, offset: number): void {
    square.mesh.visible = true;
    square.mesh.material.polygonOffsetFactor = offset;
    square.lastSeen = this.frame;
  }

  /** No hole there, neither in the land nor in the clouds. */
  private isCovered(tile: Tile, hasClouds: boolean): boolean {
    const square = this.showable(tile)?.square;
    return square !== undefined && (!hasClouds || square.cloudZoom >= 0);
  }

  /** True after a jump, as long as the land there would be a patchwork. */
  private isArriving({ eye }: GroundView, tiles: Tile[]): boolean {
    if (eye.distanceTo(this.lastEye) > JUMP * (eye.length() - EARTH_RADIUS_KM)) this.jumpedAt = performance.now();
    this.lastEye.copy(eye);
    if (this.jumpedAt === null) return false;
    const isWhole = tiles.every(tile => this.isCovered(tile, Boolean(this.showable(tile)?.square.clouds)));
    if (isWhole || performance.now() - this.jumpedAt > LONGEST_ARRIVAL_MS) this.jumpedAt = null;
    return this.jumpedAt !== null;
  }

  /** Shows the squares of this view; where one is missing, a coarser one stands in. */
  show(view: GroundView): void {
    this.frame++;
    for (const { mesh } of this.squares.values()) mesh.visible = false;
    const tiles = chooseTiles(view);
    this.hasGap = this.isArriving(view, tiles);
    if (!this.hasGap) {
      for (const tile of tiles) {
        const found = this.showable(tile);
        // A coarser square that stands in reaches under finer neighbours, which must stay on top
        if (found) this.reveal(found.square, tile.z - found.zoom);
        else {
          this.hasGap = true;
          for (const square of this.quartersOf(tile)) this.reveal(square, 0);
        }
      }
    }
    // A picture's way to the graphics chip takes time: a few in each frame, before they are seen
    for (const texture of this.notUploaded.splice(0, UPLOADS_PER_FRAME)) this.gl.initTexture(texture);
    // Each gets what it was made for: the next scene, which is being made ready already, may have other clouds
    if (this.frame % MEND_EVERY === 0) void this.finish(tiles.filter(tile => this.asked.has(tileKey(tile))), tile => this.asked.get(tileKey(tile))!);
    this.throwAway();
  }

  private throwAway(): void {
    const now = performance.now();
    for (const [key, square] of this.squares) {
      if (this.held.has(key) || this.frame - square.lastSeen <= KEEP_FRAMES || now - square.lastWanted <= KEEP_MS) continue;
      this.discard(square);
      this.squares.delete(key);
    }
    if (this.frame % CHECK_SHARED_EVERY === 0) this.throwSharedAway(now);
  }

  private throwSharedAway(now: number): void {
    const inUse = new Set([...this.squares.values()].flatMap(({ mesh: { material: { uniforms } } }) => [uniforms.uPhoto.value, uniforms.uClouds.value, uniforms.uLights.value]));
    for (const [key, { texture, lastWanted }] of this.shared) {
      if (!texture || inUse.has(texture) || now - lastWanted <= KEEP_MS) continue;
      texture.dispose();
      this.shared.delete(key);
    }
  }

  private discard({ mesh, ownPhoto }: Square): void {
    this.group.remove(mesh);
    mesh.geometry.dispose();
    ownPhoto?.dispose();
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
    for (const { coming } of this.shared.values()) void coming.then(texture => texture?.dispose());
  }
}
