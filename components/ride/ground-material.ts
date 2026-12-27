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
  uniform sampler2D uClouds;
  uniform vec3 uCloudPart;    // scale, left and top of this square in the one with the clouds
  uniform float uHasClouds;
  uniform float uCloudShare;
  uniform sampler2D uMasks;   // G = water
  uniform float uOpacity;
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

  void main() {
    float eyeDistance = length(vToGround);
    vec3 dir = vToGround / eyeDistance;
    vec3 normal = normalize(vPlace);
    float sunHeight = dot(normal, uSunDirection);

    vec3 photo = texture2D(uPhoto, vUv).rgb;
    vec3 ground = developPhoto(photo);
    vec3 today = texture2D(uClouds, vUv * uCloudPart.x + uCloudPart.yz).rgb;
    float clouds = uHasClouds * uCloudShare * cloudCover(today, photo);

    vec3 sunlight = SUN_POWER * sunTransmittance(vPlace);
    vec3 skylight = vec3(0.10, 0.16, 0.26) * smoothstep(-0.12, 0.35, sunHeight);
    vec3 radiance = ground / PI * (sunlight * max(0.0, sunHeight) + skylight);

    float water = smoothstep(0.35, 0.65, texture2D(uMasks, vGlobe).g) * (1.0 - smoothstep(0.012, 0.05, photo.r));
    vec3 halfway = normalize(uSunDirection - dir);
    float facing = max(0.0, dot(normal, halfway));
    float fresnel = 0.02 + 0.98 * pow(1.0 - max(0.0, dot(-dir, halfway)), 5.0);
    radiance += sunlight * water * fresnel * (0.22 * pow(facing, 60.0) + 0.75 * pow(facing, 500.0)) * smoothstep(0.0, 0.1, sunHeight);

    // The photo of the clouds already has their own light and shade in it
    float shade = 0.45 + 0.75 * dot(today, LUMINANCE);
    vec3 cloudColor = vec3(0.95) * shade;
    radiance = mix(radiance, cloudColor / PI * (sunlight * smoothstep(-0.03, 1.0, sunHeight) + skylight), clouds);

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
export const createGroundUniforms = (sunDirection: THREE.Vector3) => ({
  uSunDirection: { value: sunDirection },
  uThickness: { value: 1 },
  uCloudShare: { value: 0 },
  uMasks: { value: blank as THREE.Texture },
  uOpacity: { value: 1 },
});
export type GroundUniforms = ReturnType<typeof createGroundUniforms>;

export const createGroundMaterial = (shared: GroundUniforms, photo: THREE.Texture, scatterSteps: number): THREE.ShaderMaterial => new THREE.ShaderMaterial({
  vertexShader: VERTEX,
  fragmentShader: FRAGMENT,
  defines: { SCATTER_STEPS: scatterSteps },
  uniforms: { ...shared, uPhoto: { value: photo }, uClouds: { value: blank }, uCloudPart: { value: new THREE.Vector3(1, 0, 0) }, uHasClouds: { value: 0 } },
  transparent: true,
});
