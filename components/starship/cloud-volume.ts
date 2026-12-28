/**
 * cloud-volume.ts
 *
 * Loads the computed clouds and lays them out on the graphics card. One file is
 * one grey picture that holds, slice by slice, how thick the steam is, how much
 * light of the Sun, the sky and the fire scatters in it, how it moves, and how
 * far it is to the nearest cloud (scripts/starship/cloud/light.cpp).
 */

import * as THREE from 'three';
import { CLOUDS, cloudAt, cloudFile, type CloudMoment, type CloudName } from '@/lib/starship/clouds';

const SHEET_WIDTH = 1728;
/** The volumes in a file, in their order: how much coarser than the steam, and how many values they hold. */
const PARTS = [{ part: 'steam', coarser: 1, values: 1 }, { part: 'light', coarser: 2, values: 4 }, { part: 'motion', coarser: 4, values: 4 }, { part: 'clear', coarser: 4, values: 1 }] as const;
type Part = (typeof PARTS)[number]['part'];

/** One moment of a cloud on the graphics card. */
export type Volume = Record<Part, THREE.WebGL3DRenderTarget>;
interface Slot { key: string; volume: Volume; lastUsed: number }

/** Two moments that are shown, the next one, and one to spare. */
const SLOTS = 4;

const UNPACK = {
  vertexShader: 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }',
  fragmentShader: /* glsl */ `
    precision highp float;
    uniform sampler2D uSheet;
    uniform vec2 uCorner[4];
    uniform int uValues;
    out vec4 value;
    void main() {
      ivec2 at = ivec2(gl_FragCoord.xy);
      vec4 read = vec4(0.0);
      for (int c = 0; c < uValues; c++) read[c] = texelFetch(uSheet, ivec2(uCorner[c]) + at, 0).r;
      value = read;
    }`,
};

const keyOf = (name: CloudName, moment: number) => `${name} ${moment}`;

async function download(file: string): Promise<Blob> {
  const response = await fetch(file);
  if (!response.ok) throw new Error(`${file}: ${response.status}`);
  return response.blob();
}

export class CloudVolumes {
  private readonly files = new Map<string, Promise<Blob>>();
  private readonly slots: Slot[] = [];
  private readonly filling = new Map<string, Promise<void>>();
  private readonly corners = Array.from({ length: 4 }, () => new THREE.Vector2());
  private readonly material = new THREE.ShaderMaterial({
    ...UNPACK, glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, blending: THREE.NoBlending,
    uniforms: { uSheet: { value: null }, uCorner: { value: this.corners }, uValues: { value: 1 } },
  });
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.Camera();
  private clock = 0;
  private isGone = false;

  constructor(private readonly gl: THREE.WebGLRenderer) {
    const triangle = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    const mesh = new THREE.Mesh(triangle, this.material);
    mesh.frustumCulled = false;
    this.scene.add(mesh);
  }

  private fileOf(name: CloudName, moment: number): Promise<Blob> {
    const key = keyOf(name, moment);
    if (!this.files.has(key)) {
      this.files.set(key, download(cloudFile(name, moment)).catch(error => {
        this.files.delete(key); // the next time tries again
        throw error;
      }));
    }
    return this.files.get(key)!;
  }

  /** Downloads a whole cloud, a few files at once. */
  async fetchAll(name: CloudName): Promise<void> {
    this.isGone = false; // React may take a scene down and put it up again
    const moments = [...CLOUDS[name].times.keys()];
    await Promise.all(Array.from({ length: 4 }, async () => {
      for (let moment = moments.shift(); moment !== undefined && !this.isGone; moment = moments.shift()) await this.fileOf(name, moment).catch(() => {});
    }));
  }

  /** Makes sure that the cloud of a moment can be drawn. */
  async prepare(time: number): Promise<void> {
    const cloud = cloudAt(time);
    if (cloud) await Promise.all([this.fill(cloud.name, cloud.before), this.fill(cloud.name, cloud.after)]);
  }

  /** The two volumes for a moment, or null until they are there. Loads what comes next. */
  at(cloud: CloudMoment): [Volume, Volume] | null {
    const { name, before, after } = cloud;
    const [a, b] = [this.slotOf(name, before), this.slotOf(name, after)];
    if (!a || !b) void this.prepare(CLOUDS[name].times[before]).catch(() => {});
    else if (after + 1 < CLOUDS[name].times.length) void this.fill(name, after + 1).catch(() => {});
    return a && b ? [a.volume, b.volume] : null;
  }

  private slotOf(name: CloudName, moment: number): Slot | undefined {
    const slot = this.slots.find(({ key }) => key === keyOf(name, moment));
    if (slot) slot.lastUsed = ++this.clock;
    return slot;
  }

  private fill(name: CloudName, moment: number): Promise<void> {
    const key = keyOf(name, moment);
    if (this.slotOf(name, moment)) return Promise.resolve();
    if (!this.filling.has(key)) {
      this.filling.set(key, (async () => {
        const sheet = await createImageBitmap(await this.fileOf(name, moment), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
        if (!this.isGone) this.unpack(name, key, sheet);
        sheet.close();
      })().finally(() => this.filling.delete(key)));
    }
    return this.filling.get(key)!;
  }

  private newVolume(name: CloudName): Volume {
    const cells = CLOUDS[name].cells;
    return Object.fromEntries(PARTS.map(({ part, coarser, values }) => {
      const [x, y, z] = cells.map(count => count / coarser);
      const target = new THREE.WebGL3DRenderTarget(x, y, z, { depthBuffer: false });
      Object.assign(target.texture, { format: values === 1 ? THREE.RedFormat : THREE.RGBAFormat, type: THREE.UnsignedByteType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
      return [part, target];
    })) as Volume;
  }

  /** An empty slot of the right size, or the one that has not been used for the longest time. */
  private freeSlot(name: CloudName): Slot {
    const [x] = CLOUDS[name].cells;
    if (this.slots.length >= SLOTS) {
      const oldest = this.slots.reduce((a, b) => (a.lastUsed < b.lastUsed ? a : b));
      if (oldest.volume.steam.width === x) return oldest;
      PARTS.forEach(({ part }) => oldest.volume[part].dispose());
      this.slots.splice(this.slots.indexOf(oldest), 1);
    }
    const slot = { key: '', volume: this.newVolume(name), lastUsed: 0 };
    this.slots.push(slot);
    return slot;
  }

  private unpack(name: CloudName, key: string, picture: ImageBitmap): void {
    const { gl, material, corners } = this;
    const sheet = new THREE.Texture(picture as unknown as HTMLImageElement);
    Object.assign(sheet, { flipY: false, generateMipmaps: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, needsUpdate: true });
    material.uniforms.uSheet.value = sheet;
    const slot = this.freeSlot(name);
    const [target, autoClear] = [gl.getRenderTarget(), gl.autoClear];
    gl.autoClear = false;
    let top = 0;
    for (const { part, values } of PARTS) {
      const volume = slot.volume[part];
      const { width, height, depth } = volume;
      const columns = Math.floor(SHEET_WIDTH / width);
      material.uniforms.uValues.value = values;
      for (let slice = 0; slice < depth; slice++) {
        for (let value = 0; value < values; value++) {
          const tile = value * depth + slice;
          corners[value].set((tile % columns) * width, top + Math.floor(tile / columns) * height);
        }
        gl.setRenderTarget(volume, slice);
        gl.render(this.scene, this.camera);
      }
      top += Math.ceil((depth * values) / columns) * height;
    }
    gl.setRenderTarget(target);
    gl.autoClear = autoClear;
    sheet.dispose();
    slot.key = key;
    slot.lastUsed = ++this.clock;
  }

  dispose(): void {
    this.isGone = true;
    this.slots.forEach(({ volume }) => PARTS.forEach(({ part }) => volume[part].dispose()));
    this.slots.length = 0;
    this.material.dispose();
    this.scene.traverse(part => { if (part instanceof THREE.Mesh) part.geometry.dispose(); });
  }
}
