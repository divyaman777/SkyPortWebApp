/**
 * tracks.ts
 *
 * Railway tracks and fences along the lines that the map has for them. Gauge by
 * country, everything else in the usual sizes: sleepers 0.6 m apart, rails 15 cm
 * high, a bed of gravel, fence posts 3 m apart.
 */

import * as THREE from 'three';
import type { CloseGround } from '@/lib/sites/closeup';
import type { Offset } from '@/lib/sites/site-data';

const SLEEPER_M = { apart: 0.6, long: 2.6, high: 0.16, wide: 0.24 };
const RAIL_M = { high: 0.15, wide: 0.07 };
const BED_M = { high: 0.28, top: 3.2, foot: 4.5 };
const POST_M = { apart: 3, wide: 0.06 };
const BEND_STEP_M = 2;
const MESH_WIRE_M = 0.4;

interface Step { at: THREE.Vector3; ahead: THREE.Vector3; side: THREE.Vector3; along: number }

/** Points every `apart` metres along a line, on the ground, with the direction there. */
function stepsAlong(line: readonly Offset[], apart: number, ground: CloseGround): Step[] {
  const [middleEast, middleNorth] = ground.notes.at;
  const steps: Step[] = [];
  let walked = 0;
  let next = 0;
  for (let k = 0; k + 1 < line.length; k++) {
    const [[x1, y1], [x2, y2]] = [line[k], line[k + 1]];
    const length = Math.hypot(x2 - x1, y2 - y1);
    if (length < 1e-3) continue;
    const ahead = new THREE.Vector3((x2 - x1) / length, 0, -(y2 - y1) / length);
    const isLast = k + 2 === line.length;
    for (; next <= walked + length + (isLast ? 1e-6 : -1e-6); next += apart) {
      const share = (next - walked) / length;
      const [east, north] = [x1 + (x2 - x1) * share, y1 + (y2 - y1) * share];
      const height = ground.heightAt(east + middleEast, north + middleNorth);
      steps.push({ at: new THREE.Vector3(east, height, -north), ahead, side: new THREE.Vector3(-ahead.z, 0, ahead.x), along: next });
    }
    walked += length;
  }
  return steps;
}

/** A bar of any cross-section (sideways, up; counter-clockwise as seen from its start) drawn along the steps. */
class Bars {
  private readonly positions: number[] = [];
  private readonly uvs: number[] = [];
  private readonly indices: number[] = [];

  add(steps: readonly Step[], section: readonly (readonly [number, number])[], isClosed = true): void {
    const sides = isClosed ? section.length : section.length - 1;
    for (let s = 0; s < sides; s++) {
      const edge = [section[s], section[(s + 1) % section.length]];
      const first = this.positions.length / 3;
      for (const { at, side, along } of steps) {
        edge.forEach(([sideways, up], k) => {
          this.positions.push(at.x + side.x * sideways, at.y + up, at.z + side.z * sideways);
          this.uvs.push(along, k === 0 ? edge[0][1] : edge[1][1]);
        });
      }
      for (let k = 0; k + 1 < steps.length; k++) {
        const a = first + k * 2;
        this.indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
      }
    }
  }

  mesh(material: THREE.Material): THREE.Mesh {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(this.uvs, 2));
    geometry.setIndex(this.indices);
    geometry.computeVertexNormals();
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
  }
}

/** Posts or sleepers: one box at every step, turned with the line. */
function boxesAt(steps: readonly Step[], size: THREE.Vector3, foot: number, material: THREE.Material): THREE.InstancedMesh {
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(size.x, size.y, size.z).translate(0, foot + size.y / 2, 0), material, steps.length);
  const matrix = new THREE.Matrix4();
  const up = new THREE.Vector3(0, 1, 0);
  steps.forEach(({ at, ahead, side }, k) => mesh.setMatrixAt(k, matrix.makeBasis(side, up, ahead.clone().negate()).setPosition(at)));
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

/** Woven wire. Far away its mipmaps blend into the thin grey veil that a fence is from there. */
function wireTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const context = canvas.getContext('2d')!;
  context.strokeStyle = '#ffffff';
  context.lineWidth = 3;
  for (let k = -128; k <= 256; k += 32) {
    context.beginPath();
    context.moveTo(k, 0); context.lineTo(k + 128, 128);
    context.moveTo(k, 0); context.lineTo(k - 128, 128);
    context.stroke();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.setScalar(1 / MESH_WIRE_M);
  texture.anisotropy = 8;
  return texture;
}

const box = (middle: number, wide: number, foot: number, high: number) =>
  [[middle - wide / 2, foot], [middle + wide / 2, foot], [middle + wide / 2, foot + high], [middle - wide / 2, foot + high]] as const;

export function buildTracks(ground: CloseGround) {
  const { at, rails, fences = [] } = ground.notes;
  const wire = wireTexture();
  const materials = {
    gravel: new THREE.MeshStandardMaterial({ color: '#7d766b', roughness: 1 }),
    sleeper: new THREE.MeshStandardMaterial({ color: '#a19c92', roughness: 0.9 }),
    steel: new THREE.MeshStandardMaterial({ color: '#8a7a6e', roughness: 0.45, metalness: 0.7 }),
    post: new THREE.MeshStandardMaterial({ color: '#8f9493', roughness: 0.6, metalness: 0.4 }),
    wire: new THREE.MeshStandardMaterial({ color: '#9a9f9e', roughness: 0.6, metalness: 0.3, map: wire, transparent: true, side: THREE.DoubleSide, depthWrite: false }),
    wall: new THREE.MeshStandardMaterial({ color: '#b4b0a6', roughness: 0.9, side: THREE.DoubleSide }),
  };
  const object = new THREE.Group();
  object.position.set(at[0], 0, -at[1]);

  if (rails) {
    const [bed, steel] = [new Bars(), new Bars()];
    const sleepers: Step[] = [];
    const railFoot = BED_M.high + SLEEPER_M.high * 0.4;
    for (const line of rails.lines) {
      const steps = stepsAlong(line, BEND_STEP_M, ground);
      bed.add(steps, [[BED_M.foot / 2, -0.1], [BED_M.top / 2, BED_M.high], [-BED_M.top / 2, BED_M.high], [-BED_M.foot / 2, -0.1]], false);
      [-1, 1].forEach(side => steel.add(steps, box((side * (rails.gaugeM + RAIL_M.wide)) / 2, RAIL_M.wide, railFoot, RAIL_M.high)));
      sleepers.push(...stepsAlong(line, SLEEPER_M.apart, ground));
    }
    object.add(bed.mesh(materials.gravel), steel.mesh(materials.steel));
    object.add(boxesAt(sleepers, new THREE.Vector3(SLEEPER_M.long, SLEEPER_M.high, SLEEPER_M.wide), railFoot - SLEEPER_M.high, materials.sleeper));
  }

  for (const { line, height, isWall } of fences) {
    const [sheet, steps] = [new Bars(), stepsAlong(line, POST_M.apart, ground)];
    if (steps.length < 2) continue;
    if (isWall) sheet.add(steps, box(0, 0.2, -0.2, height + 0.2));
    else sheet.add(steps, [[0, 0], [0, height]], false);
    const mesh = sheet.mesh(isWall ? materials.wall : materials.wire);
    mesh.castShadow = isWall === true;
    object.add(mesh);
    if (!isWall) object.add(boxesAt(steps, new THREE.Vector3(POST_M.wide, height + 0.3, POST_M.wide), -0.2, materials.post));
  }

  return {
    object,
    dispose() {
      object.children.forEach(child => {
        (child as THREE.Mesh).geometry.dispose();
        if (child instanceof THREE.InstancedMesh) child.dispose();
      });
      Object.values(materials).forEach(material => material.dispose());
      wire.dispose();
    },
  };
}
