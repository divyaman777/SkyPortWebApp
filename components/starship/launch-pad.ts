/**
 * launch-pad.ts
 *
 * Starbase's Pad 2 with its tower, whose arms move. The model is starship-blender
 * by CBL17 and contributors (MIT licence), made smaller by scripts/build-starbase-pad.mjs.
 */

import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { CATCHING_ARMS, HOSE_ARM, PAD_TURN, TRENCH, edgesOnMap, type PadEdges, type PadState } from '@/lib/starship/pad';
import { padInSite } from './stage-frame';

const FILE = '/models/starbase-pad-2.glb';

const NOISE = /* glsl */ `
  float grain3(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
  float cloudy(vec3 p) {
    vec3 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    vec4 low = mix(vec4(grain3(i), grain3(i + vec3(0, 1, 0)), grain3(i + vec3(0, 0, 1)), grain3(i + vec3(0, 1, 1))),
      vec4(grain3(i + vec3(1, 0, 0)), grain3(i + vec3(1, 1, 0)), grain3(i + vec3(1, 0, 1)), grain3(i + vec3(1, 1, 1))), f.x);
    vec2 rows = mix(low.xz, low.yw, f.y);
    return mix(rows.x, rows.y, f.z);
  }`;

/** Concrete: slabs with joints, stains, and dark where the exhaust has been. */
const STONE = /* glsl */ `
  {
    vec3 p = vOnPad;
    float stains = cloudy(p * 0.07) * 0.5 + cloudy(p * 0.31 + 7.0) * 0.3 + cloudy(p * 1.7) * 0.2;
    float shade = 0.52 + 0.50 * stains;
    float isFlat = smoothstep(0.7, 0.95, abs(vOutOfPad.y));
    vec2 slab = abs(fract(p.xz / 7.6) - 0.5) * 7.6;
    vec2 width = fwidth(p.xz) + 0.03;
    float joint = max(smoothstep(3.8 - width.x * 1.5, 3.8, slab.x) * (0.08 / width.x), smoothstep(3.8 - width.y * 1.5, 3.8, slab.y) * (0.08 / width.y));
    shade *= 1.0 - 0.45 * min(1.0, joint) * isFlat;
    float burnt = (1.0 - smoothstep(16.0, 74.0, length(p.xz) + (stains - 0.5) * 34.0)) * 0.42;
    float runs = (1.0 - isFlat) * cloudy(vec3(p.x * 1.3, p.y * 0.05, p.z * 1.3)) * 0.35;
    diffuseColor.rgb *= shade * (1.0 - burnt) * (1.0 - runs);
  }`;
const PAINT = /* glsl */ `
  diffuseColor.rgb *= 0.80 + 0.30 * cloudy(vOnPad * vec3(1.1, 0.25, 1.1)) + 0.1 * cloudy(vOnPad * 6.0);`;

const LOOKS: Record<string, { roughness: number; metalness: number; colour: string }> = {
  paint: { roughness: 0.62, metalness: 0.1, colour: PAINT },
  metal: { roughness: 0.55, metalness: 0.55, colour: PAINT },
  stone: { roughness: 0.93, metalness: 0, colour: STONE },
};

function materialFor(kind: string): THREE.MeshStandardMaterial {
  const { roughness, metalness, colour } = LOOKS[kind] ?? LOOKS.paint;
  const material = new THREE.MeshStandardMaterial({ name: `pad-${kind}`, vertexColors: true, roughness, metalness });
  material.onBeforeCompile = shader => {
    shader.uniforms.uPad = { value: padInSite };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uPad;\nvarying vec3 vOnPad;\nvarying vec3 vOutOfPad;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvOnPad = (modelMatrix * vec4(position, 1.0)).xyz - uPad;\nvOutOfPad = normal;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vOnPad;\nvarying vec3 vOutOfPad;${NOISE}`)
      .replace('#include <color_fragment>', `#include <color_fragment>${colour}`);
  };
  material.customProgramCacheKey = () => `pad-${kind}`;
  return material;
}

/** Puts a part on a pivot: it then turns around `at`, and points along x at 0. */
function pivoted(part: THREE.Object3D, at: THREE.Vector3, drawnAt = 0): THREE.Group {
  const [pivot, straight] = [new THREE.Group(), new THREE.Group()];
  pivot.position.copy(at);
  straight.rotation.y = -drawnAt;
  part.position.sub(at);
  straight.add(part);
  pivot.add(straight);
  return pivot;
}

/** The mirror image of an arm that points along x. */
function mirrored(part: THREE.Object3D): THREE.Group {
  const mirror = new THREE.Group();
  mirror.scale.z = -1;
  mirror.add(...part.clone(true).children);
  return mirror;
}

export class LaunchPad {
  /** On pad axes. */
  readonly root = new THREE.Group();
  readonly edges: PadEdges;
  private readonly lift = new THREE.Group();
  private readonly arms: { north: THREE.Group; south: THREE.Group };
  private readonly hose: THREE.Group;
  private readonly materials: THREE.Material[];

  constructor(scene: THREE.Object3D) {
    const materials = new Map<string, THREE.MeshStandardMaterial>();
    scene.traverse(part => {
      if (!(part instanceof THREE.Mesh)) return;
      const { name } = part.material as THREE.Material;
      if (!materials.has(name)) materials.set(name, materialFor(name));
      part.material = materials.get(name)!;
      part.castShadow = part.receiveShadow = true;
    });
    const part = (name: string): THREE.Object3D => {
      const found = scene.getObjectByName(name);
      if (!found) throw new Error(`The model of the pad has no ${name}`);
      return found;
    };
    this.edges = edgesOnMap(part('ground').userData as PadEdges);

    const { post, drawnAt, open } = CATCHING_ARMS;
    const north = pivoted(part('arm'), post, drawnAt);
    const south = new THREE.Group();
    south.position.copy(post);
    south.add(mirrored(north));
    north.rotation.y = open.north;
    south.rotation.y = open.south;
    this.arms = { north, south };
    this.lift.add(part('carriage'), north, south);
    this.hose = pivoted(part('hose-arm'), HOSE_ARM.hinge);

    const floor = new THREE.Mesh(new THREE.PlaneGeometry(TRENCH.halfWidth * 2, 60).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#4d4a45', roughness: 0.5 }));
    floor.position.y = TRENCH.floor;
    floor.rotation.y = Math.PI / 2 - (TRENCH.heading + PAD_TURN);
    floor.receiveShadow = true;
    this.root.add(part('tower'), part('mount'), part('buildings'), part('ground'), this.lift, this.hose, floor);
    this.root.rotation.y = PAD_TURN;
    this.materials = [...materials.values(), floor.material];
  }

  move({ grip, lowered, hose }: PadState): void {
    const { open, closed } = CATCHING_ARMS;
    this.lift.position.y = -lowered;
    this.arms.north.rotation.y = THREE.MathUtils.lerp(open.north, closed, grip);
    this.arms.south.rotation.y = THREE.MathUtils.lerp(open.south, closed, grip);
    this.hose.rotation.y = HOSE_ARM.swing * hose;
  }

  dispose(): void {
    this.root.traverse(part => { if (part instanceof THREE.Mesh) part.geometry.dispose(); });
    this.materials.forEach(material => material.dispose());
  }
}

/** A pad of its own for each visit: what one shows is thrown away with it. */
export async function loadLaunchPad(): Promise<LaunchPad> {
  const { scene } = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(FILE);
  return new LaunchPad(scene);
}
