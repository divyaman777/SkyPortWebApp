/**
 * assembly.ts
 *
 * Builds structures out of beams, tubes, plates and lathed shells. Everything
 * of one paint ends up in one mesh, so a dish of a thousand beams costs a few
 * draw calls. Units are metres; y is up, x is east and z is south.
 */

import * as THREE from 'three';

export type Point = readonly [x: number, y: number, z: number];

// ─── Paints ──────────────────────────────────────────────────

export interface Finish {
  roughness?: number;
  metalness?: number;
  map?: THREE.Texture;
  opacity?: number;
  bothSides?: boolean;
}

const materials = new Map<string, THREE.MeshStandardMaterial>();

/** One shared material per look. They live as long as the page: there are only a few dozen. */
export function paint(color: string, { roughness = 0.6, metalness = 0, map, opacity = 1, bothSides = false }: Finish = {}): THREE.MeshStandardMaterial {
  const key = [color, roughness, metalness, map?.uuid, opacity, bothSides].join();
  let material = materials.get(key);
  if (!material) {
    material = new THREE.MeshStandardMaterial({
      color, roughness, metalness, map: map ?? null, opacity, transparent: opacity < 1, depthWrite: opacity === 1,
      side: bothSides ? THREE.DoubleSide : THREE.FrontSide,
    });
    materials.set(key, material);
  }
  return material;
}

export const WHITE = paint('#eceeed', { roughness: 0.55 });
export const STEEL = paint('#a3a9ac', { roughness: 0.5, metalness: 0.55 });
export const DARK = paint('#2f3336', { roughness: 0.6, metalness: 0.3 });
export const GREY = paint('#8b9094', { roughness: 0.7 });
export const CONCRETE = paint('#bdb8ad', { roughness: 0.95 });
export const GLASS = paint('#1d2a33', { roughness: 0.12, metalness: 0.6 });

// ─── Assembly ────────────────────────────────────────────────

interface Buffers {
  positions: number[];
  normals: number[];
  uvs: number[];
  indices: number[];
}

const from = new THREE.Vector3();
const to = new THREE.Vector3();
const along = new THREE.Vector3();
const side = new THREE.Vector3();
const across = new THREE.Vector3();
const corner = new THREE.Vector3();
const normalMatrix = new THREE.Matrix3();
const moved = new THREE.Vector3();

export class Assembly {
  private readonly parts = new Map<THREE.Material, Buffers>();

  private buffers(material: THREE.Material): Buffers {
    let part = this.parts.get(material);
    if (!part) this.parts.set(material, part = { positions: [], normals: [], uvs: [], indices: [] });
    return part;
  }

  /** Adds any three.js geometry. */
  add(material: THREE.Material, geometry: THREE.BufferGeometry, place: THREE.Matrix4 = new THREE.Matrix4()): this {
    const { positions, normals, uvs, indices } = this.buffers(material);
    const first = positions.length / 3;
    const { position, normal, uv } = geometry.attributes;
    normalMatrix.getNormalMatrix(place);
    for (let i = 0; i < position.count; i++) {
      moved.fromBufferAttribute(position, i).applyMatrix4(place);
      positions.push(moved.x, moved.y, moved.z);
      moved.fromBufferAttribute(normal, i).applyMatrix3(normalMatrix).normalize();
      normals.push(moved.x, moved.y, moved.z);
      uvs.push(uv ? uv.getX(i) : 0, uv ? uv.getY(i) : 0);
    }
    const { index } = geometry;
    for (let i = 0; i < (index?.count ?? position.count); i++) indices.push(first + (index ? index.getX(i) : i));
    geometry.dispose();
    return this;
  }

  at(material: THREE.Material, geometry: THREE.BufferGeometry, [x, y, z]: Point, turn = 0): this {
    return this.add(material, geometry, new THREE.Matrix4().makeRotationY(turn).setPosition(x, y, z));
  }

  /** A square beam between two points. */
  beam(material: THREE.Material, start: Point, end: Point, width: number): this {
    from.set(...start);
    to.set(...end);
    along.subVectors(to, from).normalize();
    side.set(0, 1, 0);
    if (Math.abs(along.y) > 0.9) side.set(1, 0, 0);
    side.cross(along).normalize();
    across.crossVectors(along, side);
    const { positions, normals, uvs, indices } = this.buffers(material);
    const half = width / 2;
    for (const outwards of [side, across]) {
      const sideways = outwards === side ? across : side;
      for (const sign of [1, -1]) {
        const first = positions.length / 3;
        for (const [end3, s] of [[from, -1], [to, -1], [to, 1], [from, 1]] as const) {
          corner.copy(end3).addScaledVector(outwards, sign * half).addScaledVector(sideways, s * half);
          positions.push(corner.x, corner.y, corner.z);
          normals.push(outwards.x * sign, outwards.y * sign, outwards.z * sign);
          uvs.push(0, 0);
        }
        // along x side = across and along x across = -side, which decides the winding
        if ((outwards === across) === (sign > 0)) indices.push(first, first + 1, first + 2, first, first + 2, first + 3);
        else indices.push(first, first + 2, first + 1, first, first + 3, first + 2);
      }
    }
    return this;
  }

  /** A round tube, or a cone when the radii differ. */
  tube(material: THREE.Material, start: Point, end: Point, radius: number, endRadius = radius, segments = 12): this {
    from.set(...start);
    to.set(...end);
    const length = from.distanceTo(to);
    const place = new THREE.Matrix4().compose(
      from.clone().add(to).multiplyScalar(0.5),
      new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize()),
      new THREE.Vector3(1, 1, 1),
    );
    return this.add(material, new THREE.CylinderGeometry(endRadius, radius, length, segments), place);
  }

  box(material: THREE.Material, [x, y, z]: Point, [width, height, depth]: Point, turn = 0): this {
    return this.at(material, new THREE.BoxGeometry(width, height, depth), [x, y, z], turn);
  }

  /** A surface of revolution about the vertical, from [radius, height] pairs listed from the bottom up. */
  lathe(material: THREE.Material, profile: readonly (readonly [number, number])[], centre: Point = [0, 0, 0], segments = 48): this {
    const points = profile.map(([r, y]) => new THREE.Vector2(Math.max(0, r), y));
    return this.at(material, new THREE.LatheGeometry(points, segments), centre);
  }

  /** A square lattice mast: four legs, rings and one diagonal per face and storey. */
  lattice(material: THREE.Material, base: Point, height: number, baseWidth: number, topWidth: number, storeys: number, legWidth: number): this {
    const corners = (level: number): Point[] => {
      const half = (baseWidth + (topWidth - baseWidth) * (level / storeys)) / 2;
      const y = base[1] + (height * level) / storeys;
      return [[-half, -half], [half, -half], [half, half], [-half, half]].map(([x, z]) => [base[0] + x, y, base[2] + z] as Point);
    };
    for (let level = 0; level < storeys; level++) {
      const [low, high] = [corners(level), corners(level + 1)];
      for (let k = 0; k < 4; k++) {
        const next = (k + 1) % 4;
        this.beam(material, low[k], high[k], legWidth);
        this.beam(material, high[k], high[next], legWidth * 0.6);
        this.beam(material, low[level % 2 ? k : next], high[level % 2 ? next : k], legWidth * 0.5);
      }
    }
    return this;
  }

  build(): THREE.Group {
    const group = new THREE.Group();
    for (const [material, { positions, normals, uvs, indices }] of this.parts) {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
      geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      geometry.setIndex(indices);
      const mesh = new THREE.Mesh(geometry, material);
      mesh.castShadow = mesh.receiveShadow = true;
      group.add(mesh);
    }
    return group;
  }
}

/** Points evenly spaced on a horizontal circle. */
export function ring(count: number, radius: number, y = 0, start = 0): Point[] {
  return Array.from({ length: count }, (_, k) => {
    const angle = start + (k / count) * 2 * Math.PI;
    return [Math.cos(angle) * radius, y, Math.sin(angle) * radius] as Point;
  });
}

export const midpoint = (a: Point, b: Point, share = 0.5): Point =>
  [a[0] + (b[0] - a[0]) * share, a[1] + (b[1] - a[1]) * share, a[2] + (b[2] - a[2]) * share];
