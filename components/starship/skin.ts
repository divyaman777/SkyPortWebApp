/**
 * skin.ts
 *
 * What the walls of a flying Starship look like: the steel and tiles of the
 * launch pad rockets, plus the frost that the cold propellant grows on them, and
 * the glow of the tiles on the way home.
 */

import * as THREE from 'three';
import { surface, type SurfaceName } from '../sites/models/rocket/surfaces';

export interface Skin {
  /** 0 = bare steel, 1 = as white as before a launch. */
  frost: THREE.IUniform<number>;
  /** Kelvins of the tiles where the air is stopped. */
  heat: THREE.IUniform<number>;
  /** The way it moves, on the axes of the drawing. */
  wind: THREE.IUniform<THREE.Vector3>;
}

export const newSkin = (): Skin => ({ frost: { value: 0 }, heat: { value: 0 }, wind: { value: new THREE.Vector3(1, 0, 0) } });

/** A stretch of wall with cold propellant behind it: from, to, and how thickly it freezes over. */
export type ColdWall = readonly [from: number, to: number, share: number];

const PLACE_VARYINGS = /* glsl */ `
  varying vec3 vOnBody;
  varying vec3 vOutward; // on the axes of the drawing`;

const NOISE = /* glsl */ `
  float grain(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float patches(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(grain(i), grain(i + vec2(1, 0)), f.x), mix(grain(i + vec2(0, 1)), grain(i + vec2(1, 1)), f.x), f.y);
  }`;

/** Frost is thickest where the tanks are, runs down in streaks and stays thin on ribs and joints. */
function frostGlsl(walls: readonly ColdWall[]): string {
  const cover = walls.map(([from, to, share]) =>
    `cold = max(cold, ${share.toFixed(2)} * smoothstep(${(from - 0.5).toFixed(2)}, ${(from + 0.7).toFixed(2)}, y) * (1.0 - smoothstep(${(to - 0.9).toFixed(2)}, ${(to + 0.4).toFixed(2)}, y)));`).join('\n    ');
  return /* glsl */ `
  float frostAt(vec3 at) {
    float y = at.y, cold = 0.0;
    ${cover}
    float around = atan(at.x, at.z) * 4.5;
    float streaks = patches(vec2(around * 2.2, y * 0.10)) * 0.55 + patches(vec2(around * 7.0, y * 0.35 + 9.0)) * 0.3 + patches(vec2(around * 23.0, y * 1.7)) * 0.15;
    float near = 1.0 - smoothstep(0.02, 0.5, length(at.xz) - 4.56);
    return clamp(cold * near * uFrost * (0.42 + 0.85 * streaks), 0.0, 1.0);
  }`;
}

const HEAT = /* glsl */ `
  /**
   * A black body, by Planck's law in red, green and blue light: 14,388 K um over the wavelengths 0.61, 0.55 and
   * 0.465 um. At 1590 K it is about two thirds as bright as white paper in the Sun, and a third cooler it is dark.
   */
  vec3 blackBody(float kelvin) {
    return vec3(1.5, 0.44, 0.045) * exp(-vec3(23587.0, 26160.0, 30942.0) * (1.0 / max(kelvin, 300.0) - 1.0 / 1590.0));
  }

  // Hottest where the air is stopped: straight ahead of the wind, and on every thin edge that stands in it
  vec3 glowAt(vec3 at, vec3 outward) {
    float facing = dot(normalize(outward), uWind);
    float slim = smoothstep(43.0, 51.5, at.y);
    float heating = pow(max(facing, 0.0), 1.3) * (0.78 + 0.22 * slim) + 0.12 * slim * smoothstep(-0.25, 0.5, facing);
    // A flap is hot along its outer edge, and cooler the farther the air has run over it
    if (IS_FLAP > 0.5) heating = max(facing, 0.0) * mix(0.3, 0.86, pow(smoothstep(0.0, 3.6, at.x), 1.6)) + 0.04;
    // Each tile sits a little higher or lower than its neighbours, and bands of rougher flow run along the hull
    vec2 place = IS_FLAP > 0.5 ? at.xy : vec2(atan(at.x, at.z) * 4.5, at.y);
    float uneven = 0.99 + 0.012 * grain(floor(place * 3.3)) + 0.03 * (patches(place * vec2(0.9, 0.16)) - 0.5);
    return blackBody(uHeat * pow(heating, 0.25) * uneven);
  }`;

/** A copy of one of the shared surfaces for one vehicle. */
function flyingSurface(name: SurfaceName, skin: Skin, walls: readonly ColdWall[], isFlap: boolean): THREE.MeshStandardMaterial {
  const material = surface(name).material.clone();
  material.defines = { ...material.defines, IS_FLAP: isFlap ? '1.0' : '0.0' };
  const isFrosty = name === 'steel' && walls.length > 0;
  const isHot = name === 'tiles';
  if (isHot) material.color.set('#b9c6dc'); // in daylight the glaze on the tiles looks blue-black
  if (!isFrosty && !isHot) return material;
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, { uFrost: skin.frost, uHeat: skin.heat, uWind: skin.wind });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>${PLACE_VARYINGS}`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvOnBody = position;\nvOutward = mat3(modelMatrix) * normal;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>${PLACE_VARYINGS}\nuniform float uFrost, uHeat;\nuniform vec3 uWind;${NOISE}${isFrosty ? frostGlsl(walls) : HEAT}`);
    if (isFrosty) {
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <map_fragment>', '#include <map_fragment>\nfloat frost = frostAt(vOnBody);')
        .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.66, 0.70), frost);')
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.95, frost);')
        .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor *= 1.0 - frost;');
    } else {
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nif (uHeat > 0.0) totalEmissiveRadiance += glowAt(vOnBody, vOutward) * clamp(0.6 + diffuseColor.g * 12.0, 0.6, 1.05);');
    }
  };
  material.customProgramCacheKey = () => `starship-${name}-${isFlap}-${JSON.stringify(walls)}`;
  return material;
}

/** Gives every part of a vehicle surfaces of its own. */
export function putOnSkin(vehicle: THREE.Object3D, skin: Skin, walls: readonly ColdWall[]): THREE.Material[] {
  const own = new Map<string, THREE.MeshStandardMaterial>();
  vehicle.traverse(part => {
    if (!(part instanceof THREE.Mesh) || Array.isArray(part.material)) return;
    const { name } = part.material as THREE.Material;
    if (!name) return;
    const isFlap = Boolean(part.parent?.userData.towardsLee ?? part.userData.towardsLee);
    const key = `${name}${isFlap ? ' of a flap' : ''}`;
    if (!own.has(key)) own.set(key, flyingSurface(name as SurfaceName, skin, isFlap ? [] : walls, isFlap));
    part.material = own.get(key)!;
  });
  return [...own.values()];
}
