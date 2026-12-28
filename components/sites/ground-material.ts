/**
 * ground-material.ts
 *
 * What the ground is painted with: a photo from above for its colour, scans of
 * real grass, soil, paving and rock for what is too fine for the photo, waves
 * where there is water, and the air between it and the eye.
 */

import * as THREE from 'three';
import { AIR_BETWEEN_GLSL, SKY_MAP_GLSL } from '@/lib/sites/atmosphere';

const FOLDER = '/textures/sites/';
const [LAYERS, LAYER_SIDE] = [4, 512];

/** Values every piece of ground shares; the sky and the detail fill in as they arrive. */
export const groundLook = {
  uSky: { value: null as THREE.Texture | null },
  uSunFlat: { value: new THREE.Vector2(1, 0) },
  uAirFoot: { value: 0 },
  uSeconds: { value: 0 },
  /** Height of the sea in the scene. */
  uSea: { value: -Infinity },
  uDetailColour: { value: null as THREE.Texture | null },
  uDetailShape: { value: null as THREE.Texture | null },
};

export function setAir(elevationM: number): void {
  groundLook.uSea.value = -elevationM;
  groundLook.uAirFoot.value = elevationM / 1000;
}

function layersOf(image: HTMLImageElement): THREE.DataArrayTexture {
  const canvas = document.createElement('canvas');
  canvas.width = LAYER_SIDE;
  canvas.height = LAYER_SIDE * LAYERS;
  const context = canvas.getContext('2d', { willReadFrequently: true })!;
  context.drawImage(image, 0, 0);
  const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
  const texture = new THREE.DataArrayTexture(new Uint8Array(data.buffer), LAYER_SIDE, LAYER_SIDE, LAYERS);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.anisotropy = 8;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

/** Evenly average ground, until the real thing has loaded. */
const plain = (bytes: readonly number[]) => {
  const texture = new THREE.DataArrayTexture(new Uint8Array(Array.from({ length: LAYERS }, () => bytes).flat()), 1, 1, LAYERS);
  texture.needsUpdate = true;
  return texture;
};

let isDetailWanted = false;
export function loadGroundDetail(): void {
  groundLook.uDetailColour.value ??= plain([128, 128, 128, 255]);
  groundLook.uDetailShape.value ??= plain([128, 128, 230, 255]);
  if (isDetailWanted) return;
  isDetailWanted = true;
  const loader = new THREE.ImageLoader();
  Promise.all(['ground-colour.webp', 'ground-shape.webp'].map(file => loader.loadAsync(FOLDER + file)))
    .then(([colour, shape]) => {
      groundLook.uDetailColour.value = layersOf(colour);
      groundLook.uDetailShape.value = layersOf(shape);
    })
    .catch(error => {
      isDetailWanted = false;
      console.warn('[SKYPORT] Ground detail unavailable:', error);
    });
}

/** The photos hold the share of light that the ground reflects, times this (scripts/sites/imagery.mjs). */
export const PHOTO_EXPOSURE = 1.7;

const VARIABLES = /* glsl */ `
  #ifndef SEA_SLACK
    #define SEA_SLACK 0.7 // metres above the sea that still count as water
  #endif
  varying vec3 vGround;
  uniform float uSeconds;
  uniform float uSea;
  uniform mediump sampler2DArray uDetailColour;
  uniform mediump sampler2DArray uDetailShape;
  ${SKY_MAP_GLSL}
  ${AIR_BETWEEN_GLSL}
  /** Undoes the exposure and the easing off towards white. */
  vec3 reflectance(vec3 photo) {
    vec3 soft = min(photo, vec3(0.985));
    // Snow and salt lie so close to white that a compressed photo's faint tints would grow into coloured patches
    float brightest = max(soft.r, max(soft.g, soft.b));
    soft = mix(soft, vec3(dot(soft, vec3(1.0 / 3.0))), smoothstep(0.8, 0.94, brightest));
    vec3 squared = soft * soft;
    return soft / sqrt(sqrt(1.0 - squared * squared)) / ${PHOTO_EXPOSURE};
  }
  vec3 groundNormal;
  vec4 made;       // shares of grass, soil, paving and rock
  float wet;
  vec3 detailShape; // slope east and south, roughness
  float openSky = 1.0; // share of the sky that reaches the spot

  void addDetail(float layer, float share, vec2 p, vec2 px, vec2 py, inout vec3 colour, inout vec3 shape) {
    if (share < 0.02) return;
    // Two sizes of the same scan, turned against each other, hide that it repeats
    vec2 q = mat2(0.8, -0.6, 0.6, 0.8) * p * 0.29;
    vec3 fine = textureGrad(uDetailColour, vec3(p, layer), px, py).rgb * 1.992;
    vec3 wide = textureGrad(uDetailColour, vec3(q, layer), px * 0.29, py * 0.29).rgb * 1.992;
    colour += share * fine * mix(vec3(1.0), wide, 0.55);
    vec3 s = textureGrad(uDetailShape, vec3(p, layer), px, py).rgb;
    shape += share * vec3((s.xy - 0.5) * vec2(2.0, -2.0), s.z);
  }

  /** Slopes of small waves from four crossing trains, each moving at the speed gravity gives its length. */
  vec2 waveSlope(vec2 p) {
    vec2 slope = vec2(0.0);
    float length_ = 5.2, turn = 0.4;
    for (int k = 0; k < 6; k++) {
      vec2 along = vec2(cos(turn), sin(turn));
      float number = 6.2831853 / length_;
      float phase = dot(p, along) * number - sqrt(9.81 * number) * uSeconds + float(k) * 1.7;
      float fade = 1.0 - smoothstep(0.3, 1.4, fwidth(phase));
      slope += along * cos(phase) * fade * 0.034;
      length_ *= 0.61;
      turn += 1.9;
    }
    return slope;
  }`;

const COLOUR = /* glsl */ `
  #include <map_fragment>
  #ifdef USE_MAP
    // Seen from above, a cliff is a few pixels wide: spread over its height they would be streaks
    float steep = smoothstep(0.6, 0.35, groundNormal.y);
    if (steep > 0.0) diffuseColor.rgb = mix(diffuseColor.rgb, texture2D(map, vMapUv, 4.0).rgb, steep);
    diffuseColor.rgb = reflectance(diffuseColor.rgb);
  #endif
  {
    vec3 n = groundNormal;
    #if !defined(HAS_KINDS) || defined(MELTS)
      float green = smoothstep(0.0, 0.18, (diffuseColor.g - max(diffuseColor.r, diffuseColor.b) * 0.93) / max(diffuseColor.g, 0.02));
      made = vec4(green, 1.0 - green, 0.0, 0.0);
    #endif
    #ifdef HAS_KINDS
      vec3 kinds = texture2D(uKinds, vKindsUv).rgb;
      float sum = kinds.r + kinds.g + kinds.b;
      wet = 1.0 - smoothstep(0.15, 0.6, sum);
      vec4 known = vec4(kinds / max(sum, 0.05), 0.0);
      #ifdef MELTS
        // The ground around has no map of what it is made of: towards the rim the colour has to tell here too
        vec2 out2 = abs(vKindsUv - 0.5) * 2.0;
        made = mix(known, made, smoothstep(MELTS, 1.0, max(out2.x, out2.y)));
      #else
        made = known;
      #endif
    #else
      // At the height of the sea and not greener or redder than water
      wet = (1.0 - smoothstep(SEA_SLACK * 0.4, SEA_SLACK, vGround.y - uSea)) * smoothstep(-0.004, 0.006, max(diffuseColor.g, diffuseColor.b) - diffuseColor.r);
      #ifdef KNOWS_WATER
        wet = mix(wet, knownWater.x, knownWater.y);
      #endif
    #endif
    float cliff = smoothstep(0.72, 0.5, n.y) * (1.0 - made.b);
    made = mix(made, vec4(0.0, 0.0, 0.0, 1.0), cliff);
    vec2 p = n.y > 0.6 ? vGround.xz : abs(n.x) > abs(n.z) ? vGround.zy : vGround.xy;
    vec2 flat2 = vGround.xz / 2.6;
    p /= 2.6;
    vec2 px = dFdx(flat2), py = dFdy(flat2);
    if (n.y <= 0.6) { px = vec2(length(dFdx(vGround)) / 2.6, 0.0); py = vec2(0.0, length(dFdy(vGround)) / 2.6); }
    vec3 colour = vec3(0.0);
    detailShape = vec3(0.0);
    addDetail(0.0, made.r, p, px, py, colour, detailShape);
    addDetail(1.0, made.g, p, px, py, colour, detailShape);
    addDetail(2.0, made.b, p, px, py, colour, detailShape);
    addDetail(3.0, made.a, p, px, py, colour, detailShape);
    #ifdef PATCH_SIZES
      // Patches between the pixels of the photo and the fine grain keep the ground from looking smooth
      vec3 patches = vec3(1.0);
      vec2 q = flat2;
      vec2 qx = px, qy = py;
      for (int k = 0; k < PATCH_SIZES; k++) {
        q = mat2(0.8, -0.6, 0.6, 0.8) * q * 0.21;
        qx *= 0.21;
        qy *= 0.21;
        float layer = made.r > 0.5 ? 0.0 : made.a > 0.5 ? 3.0 : 1.0;
        patches *= mix(vec3(1.0), textureGrad(uDetailColour, vec3(q, layer), qx, qy).rgb * 1.992, 0.75);
        vec2 lean = textureGrad(uDetailShape, vec3(q, layer), qx, qy).xy - 0.5;
        detailShape.xy += lean * vec2(0.9, -0.9);
      }
      colour *= mix(patches, vec3(1.0), 0.8 * made.b);
    #endif
    // Nothing else on the ground is this bright in every colour. Snow is smoother than soil
    float snow = smoothstep(0.55, 0.75, min(diffuseColor.r, min(diffuseColor.g, diffuseColor.b)));
    colour = mix(colour, vec3(1.0), 0.9 * snow);
    detailShape = mix(detailShape, vec3(0.12 * detailShape.xy, 0.9), snow);
    // Water mirrors the sky at its surface; the photo saw that too, so what comes from below it is less
    diffuseColor.rgb *= mix(colour, vec3(0.5), wet);
  }`;
const ROUGHNESS = /* glsl */ `
  // Leaves and stones too small for a pixel lean every way: from afar the ground scatters light and never shines
  float unseen = smoothstep(0.02, 0.35, length(fwidth(vGround))) * (1.0 - 0.5 * made.b);
  float roughnessFactor = mix(mix(clamp(detailShape.z, 0.45, 1.0), 1.0, unseen), 0.07, wet);`;
const NORMAL = /* glsl */ `
  {
    vec3 n = groundNormal;
    vec3 across = n.y > 0.6 ? vec3(1.0, 0.0, 0.0) : abs(n.x) > abs(n.z) ? vec3(0.0, 0.0, 1.0) : vec3(1.0, 0.0, 0.0);
    vec3 along = n.y > 0.6 ? vec3(0.0, 0.0, 1.0) : vec3(0.0, 1.0, 0.0);
    float bumpiness = 0.75 * made.r + 0.7 * made.g + 0.8 * made.b + 1.0 * made.a;
    n = normalize(n + (across * detailShape.x + along * detailShape.y) * bumpiness);
    if (wet > 0.02) {
      vec2 slope = waveSlope(vGround.xz);
      n = normalize(mix(n, vec3(-slope.x, 1.0, -slope.y), wet));
    }
    normal = normalize((viewMatrix * vec4(n, 0.0)).xyz);
  }`;
/** Light is lost on the way to the eye, and the lit air in between adds its own. */
const AIR = /* glsl */ `
  {
    vec3 ray = vGround - cameraPosition;
    vec3 through = airBetween(cameraPosition, vGround);
    vec3 towards = normalize(ray);
    towards.y = max(towards.y, 0.004);
    outgoingLight = outgoingLight * through + skyFrom(normalize(towards)) * (1.0 - through);
  }
  #include <opaque_fragment>`;

/** For ground that comes with a map of what it is made of. */
export const KINDS_VARIABLES = 'uniform sampler2D uKinds;\nvarying vec2 vKindsUv;';
export const KINDS_VERTEX = { vertexDeclare: 'varying vec2 vKindsUv;', vertexMain: 'vKindsUv = uv;' };

export interface GroundPaint {
  /** Name of the variant: materials with the same name share a program. */
  name: string;
  uniforms?: Record<string, THREE.IUniform>;
  defines?: Record<string, string>;
  /** Declarations, and code that runs after the photo's colour is known. */
  declare?: string;
  afterPhoto?: string;
  vertexDeclare?: string;
  vertexMain?: string;
  /** Sets `groundNormal` from somewhere better than the mesh. */
  normal?: string;
}

export function groundMaterial({ name, uniforms, defines, declare = '', afterPhoto = '', vertexDeclare = '', vertexMain = '', normal = 'normalize(vUp)' }: GroundPaint): THREE.MeshStandardMaterial {
  const material = new THREE.MeshStandardMaterial({ color: '#8a8578', roughness: 1, metalness: 0 });
  material.defines = { ...material.defines, ...defines };
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, groundLook, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vGround;\nvarying vec3 vUp;\n${vertexDeclare}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvGround = (modelMatrix * vec4(position, 1.0)).xyz;\nvUp = normal;\n${vertexMain}`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vUp;\n${VARIABLES}\n${declare}`)
      .replace('#include <map_fragment>', `groundNormal = ${normal};\n${COLOUR.replace('#include <map_fragment>', `#include <map_fragment>\n${afterPhoto}`)}`)
      .replace('#include <roughnessmap_fragment>', ROUGHNESS)
      .replace('#include <normal_fragment_maps>', NORMAL)
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.indirectDiffuse *= openSky;\nreflectedLight.indirectSpecular *= openSky;')
      .replace('#include <opaque_fragment>', AIR);
  };
  material.customProgramCacheKey = () => `ground-${name}`;
  return material;
}
