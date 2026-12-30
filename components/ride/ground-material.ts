/** Sunlight, clouds and air over the photographed ground: the globe's shader, with photos of far finer grain. */

import * as THREE from 'three';
import { ATMOSPHERE_GLSL } from '../scene/atmosphere-glsl';

const VERTEX = /* glsl */ `
  attribute vec2 globe; // place on a map of the whole Earth
  varying vec3 vToGround; // from the camera, scene axes
  varying vec3 vPlace;
  varying vec2 vUv;
  varying vec2 vGlobe;
  void main() {
    vUv = uv;
    vGlobe = globe;
    vec4 seen = modelViewMatrix * vec4(position, 1.0);
    vToGround = transpose(mat3(viewMatrix)) * seen.xyz;
    vPlace = (modelMatrix * vec4(position, 1.0)).xyz;
    gl_Position = projectionMatrix * seen;
  }
`;

const FRAGMENT = /* glsl */ `
  uniform sampler2D uPhoto;
  uniform vec3 uPhotoPart;    // scale, left and top of this square in the photo, which may be of a wider one
  uniform sampler2D uClouds;
  uniform vec3 uCloudPart;    // as uPhotoPart
  uniform float uHasClouds;
  uniform float uCloudShare;
  uniform sampler2D uLights;  // lamps at night
  uniform vec3 uLightsPart;   // as uPhotoPart
  uniform vec3 uMoonlight;    // towards the Moon, length = brightness
  uniform float uNight;       // 1 = the camera's eye is open for the night side
  uniform sampler2D uMasks;   // G = water
  uniform float uOpacity;
  uniform float uEvenSea;
  varying vec3 vToGround;
  varying vec3 vPlace;
  varying vec2 vUv;
  varying vec2 vGlobe;

  ${ATMOSPHERE_GLSL}

  const float HAZE_LEFT = 0.8;
  const vec3 LUMINANCE = vec3(0.2126, 0.7152, 0.0722);

  /** The mosaic is printed dark and flat, with some of the blue of the air left in it. */
  vec3 developPhoto(vec3 photo) {
    vec3 light = max(photo - vec3(0.0025, 0.0055, 0.0085), 0.0) * vec3(1.72, 1.62, 1.6);
    float grey = dot(light, LUMINANCE);
    return max(mix(vec3(grey), light, 1.18), 0.0);
  }

  /** As lib/cloud-mask.mjs: bright, colourless, and brighter than the ground is without clouds. */
  float cloudCover(vec3 today, vec3 clear) {
    vec3 seen = pow(today, vec3(1.0 / 2.2));
    vec3 ground = pow(clear, vec3(1.0 / 2.2));
    float darkest = min(seen.r, min(seen.g, seen.b));
    float brightest = max(seen.r, max(seen.g, seen.b));
    float whiteness = darkest * (1.0 - 0.8 * (brightest - darkest) / max(brightest, 0.01));
    float bare = min(ground.r, min(ground.g, ground.b));
    return smoothstep(0.0, 1.0, (whiteness - 0.3 - bare * 0.55) / 0.52);
  }

  float isOpenWater(vec3 photo) {
    return smoothstep(1.02, 1.25, photo.b / max(photo.r, 0.001)) * smoothstep(0.92, 1.2, photo.b / max(photo.g, 0.001)) * (1.0 - smoothstep(0.2, 0.35, photo.g));
  }

  const vec3 OPEN_SEA = vec3(0.012, 0.036, 0.062);
  /** Deep water in the photos of a single day. */
  const vec3 PRINTED_SEA = vec3(0.010, 0.013, 0.030);
  /** As far as a long exposure shows it. */
  const vec3 MOONLIGHT = vec3(0.13, 0.17, 0.25);
  /** NASA printed the lamps over a dim blue land, which is drawn here from the photo instead. */
  const vec3 PRINTED_LAND = vec3(0.007, 0.007, 0.016);
  const float LAMPS = 4.2;

  vec3 nightLight(vec3 ground, float clouds, float cloudShade, vec3 dir, vec3 normal, float water) {
    vec3 lamps = max(texture2D(uLights, vUv * uLightsPart.x + uLightsPart.yz).rgb - PRINTED_LAND, 0.0) * LAMPS;
    vec3 moonlit = MOONLIGHT * (max(0.0, dot(normal, uMoonlight)) + 0.05);
    vec3 halfway = normalize(normalize(uMoonlight) - dir);
    float facing = max(0.0, dot(normal, halfway));
    vec3 path = MOONLIGHT * length(uMoonlight) * water * (0.16 * pow(facing, 60.0) + 0.6 * pow(facing, 500.0));
    // Under a cloud the lamps of a city still shine through as a soft patch
    return mix(ground * moonlit + path + lamps, vec3(0.8) * cloudShade * moonlit + lamps * 0.16, clouds);
  }

  void main() {
    float eyeDistance = length(vToGround);
    vec3 dir = vToGround / eyeDistance;
    vec3 normal = normalize(vPlace);
    float sunHeight = dot(normal, uSunDirection);

    vec2 onPhoto = vUv * uPhotoPart.x + uPhotoPart.yz;
    vec3 photo = texture2D(uPhoto, onPhoto).rgb;
    vec3 ground = developPhoto(photo);
    // Deep water is blue and dark; shallows, sand and foam stay as photographed
    float sea = texture2D(uMasks, vGlobe).g;
    float isDeep = smoothstep(0.35, 0.65, sea) * smoothstep(1.0, 1.14, photo.b / max(photo.g, 0.001)) * (1.0 - smoothstep(0.3, 0.5, photo.g));
    // Far from the coast only a turquoise reef is real; grey squares are the haze of one day
    float isReef = smoothstep(1.6, 2.4, photo.g / max(photo.r, 0.001)) * smoothstep(0.07, 0.14, photo.g);
    isDeep = max(isDeep, smoothstep(0.8, 0.97, sea) * (1.0 - isReef));
    // Along a coast the mosaic is glued together from many days; the photo of the one day has the true colour of its water
    vec3 today = texture2D(uClouds, vUv * uCloudPart.x + uCloudPart.yz).rgb;
    vec3 seaToday = OPEN_SEA + uHasClouds * max(min(today, 0.12) - PRINTED_SEA, 0.0) * 1.35;
    // The map of the seas is too coarse for this: the colour tells water from land and snow, and the open sea from green lagoons
    float isShallow = isOpenWater(photo);
    if (uEvenSea > 0.0) {
      // One day's haze or glitter in the middle of the sea is a pale square: what lies around it tells what it is
      vec3 around = texture2D(uPhoto, onPhoto, 4.5).rgb;
      float isWet = smoothstep(1.02, 1.15, max(photo.b, photo.g) / max(photo.r, 0.001)) * smoothstep(0.8, 0.9, photo.b / max(photo.g, 0.001)) * (1.0 - smoothstep(0.25, 0.4, photo.g));
      isShallow = max(isShallow, isOpenWater(around) * isWet);
      ground = mix(ground, developPhoto(around), uEvenSea * 0.7 * isWet);
    }
    ground = mix(ground, seaToday, uEvenSea * max(isDeep, uHasClouds * isShallow) * 0.97);
    float clouds = uHasClouds * uCloudShare * cloudCover(today, photo);

    vec3 sunlight = SUN_POWER * sunTransmittance(vPlace);
    vec3 skylight = vec3(0.10, 0.16, 0.26) * smoothstep(-0.12, 0.35, sunHeight);
    vec3 radiance = ground / PI * (sunlight * max(0.0, sunHeight) + skylight);

    float water = smoothstep(0.35, 0.65, sea) * (1.0 - smoothstep(0.012, 0.05, photo.r));
    vec3 halfway = normalize(uSunDirection - dir);
    float facing = max(0.0, dot(normal, halfway));
    float fresnel = 0.02 + 0.98 * pow(1.0 - max(0.0, dot(-dir, halfway)), 5.0);
    radiance += sunlight * water * fresnel * (0.22 * pow(facing, 60.0) + 0.75 * pow(facing, 500.0)) * smoothstep(0.0, 0.1, sunHeight);

    // The photo of the clouds already has their own light and shade in it
    float shade = 0.45 + 0.75 * dot(today, LUMINANCE);
    vec3 cloudColor = vec3(0.95) * shade;
    radiance = mix(radiance, cloudColor / PI * (sunlight * smoothstep(-0.03, 1.0, sunHeight) + skylight), clouds);

    if (uNight > 0.0) radiance += uNight * (1.0 - smoothstep(-0.14, 0.02, sunHeight)) * nightLight(ground, clouds, shade, dir, normal, water);

    vec3 transmittance;
    // The photos were taken through the air as well, so a part of its blue is in them already
    vec3 haze = scatterAlong(cameraPosition, dir, eyeDistance, transmittance) * HAZE_LEFT;
    gl_FragColor = vec4(radiance * transmittance + haze, uOpacity);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const blank = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
blank.needsUpdate = true;

/** What all squares have in common. */
export const createGroundUniforms = (sunDirection: THREE.Vector3, moonlight: THREE.Vector3) => ({
  uSunDirection: { value: sunDirection },
  uMoonlight: { value: moonlight },
  uNight: { value: 0 },
  uThickness: { value: 1 },
  uCloudShare: { value: 0 },
  uMasks: { value: blank as THREE.Texture },
  uOpacity: { value: 1 },
  uEvenSea: { value: 0 },
});
export type GroundUniforms = ReturnType<typeof createGroundUniforms>;

export const createGroundMaterial = (shared: GroundUniforms, scatterSteps: number): THREE.ShaderMaterial => new THREE.ShaderMaterial({
  vertexShader: VERTEX,
  fragmentShader: FRAGMENT,
  defines: { SCATTER_STEPS: scatterSteps },
  uniforms: { ...shared, uPhoto: { value: blank }, uPhotoPart: { value: new THREE.Vector3(1, 0, 0) }, uClouds: { value: blank }, uCloudPart: { value: new THREE.Vector3(1, 0, 0) }, uHasClouds: { value: 0 }, uLights: { value: blank }, uLightsPart: { value: new THREE.Vector3(1, 0, 0) } },
  transparent: true,
});
