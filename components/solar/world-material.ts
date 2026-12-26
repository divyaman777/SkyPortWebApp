/**
 * Sunlight on a world: day and night, the darkening towards the edge, a rim of
 * air, shadows of moons on planets and of planets on moons (so eclipses happen
 * when they really do), and Saturn's ring shadow.
 */

import * as THREE from 'three';
import { RING_SHADER } from '@/lib/solar/ring-data';

export const MAX_SHADOWS = 4;

const VERTEX = /* glsl */ `
  uniform mat3 uTurn;    // body axes -> scene axes
  uniform vec3 uShape;   // half-axes in units of the largest one
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vFromCentre; // in units of the largest half-axis
  varying vec3 vToEye;
  #include <common>
  #include <logdepthbuf_pars_vertex>
  void main() {
    vUv = uv;
    vNormal = uTurn * normalize(position / uShape);
    vFromCentre = uTurn * (position * uShape);
    vec4 world = modelMatrix * vec4(position, 1.0);
    vToEye = -world.xyz; // the camera sits at the origin
    gl_Position = projectionMatrix * viewMatrix * world;
    #include <logdepthbuf_vertex>
  }
`;

const FRAGMENT = /* glsl */ `
  uniform sampler2D uMap;
  uniform float uHasMap;
  uniform vec3 uColor;
  uniform vec3 uSun;          // direction to the Sun
  uniform float uSunAngle;    // angular radius of the Sun, rad
  uniform float uLimb;        // Minnaert exponent: 0.5 flat like our Moon, 1 matte
  uniform vec3 uAir;          // colour and strength of the rim of air
  uniform vec4 uShadows[${MAX_SHADOWS}]; // centre and radius of what may block the Sun, same units as vFromCentre
  uniform int uShadowCount;
  uniform float uNight;       // light on the night side
  #ifdef EARTH
    uniform sampler2D uMasks; // R city lights, G water, B clouds
  #endif
  #ifdef RINGED
    uniform sampler2D uRings;
    uniform vec3 uRingNormal;
    uniform vec2 uRingSpan;   // inner and outer edge
    ${RING_SHADER}
  #endif
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vFromCentre;
  varying vec3 vToEye;
  #include <common>
  #include <logdepthbuf_pars_fragment>

  /** Share of the Sun's disc that stays uncovered. */
  float sunlight(vec3 point) {
    float light = 1.0;
    for (int i = 0; i < ${MAX_SHADOWS}; i++) {
      if (i >= uShadowCount) break;
      vec3 toBlocker = uShadows[i].xyz - point;
      float along = dot(toBlocker, uSun);
      if (along <= 0.0) continue;
      float aside = length(toBlocker - along * uSun);
      float sunWidth = along * uSunAngle;
      float radius = uShadows[i].w;
      // Between the full shadow and the outer edge of the half shadow
      float open = smoothstep(radius - sunWidth, radius + sunWidth, aside);
      // Too small to cover the Sun: the shadow never gets fully dark
      float covered = min(1.0, (radius * radius) / max(sunWidth * sunWidth, 1e-12));
      light *= mix(1.0 - covered, 1.0, open);
    }
    #ifdef RINGED
      float height = dot(uSun, uRingNormal);
      float t = -dot(point, uRingNormal) / height;
      float u = (length(point + t * uSun) - uRingSpan.x) / (uRingSpan.y - uRingSpan.x);
      float width = min(fwidth(u), 0.1);
      if (t > 0.0 && u > 0.0 && u < 1.0) light *= throughRings(uRings, u, width, max(abs(height), 0.02));
    #endif
    return light;
  }

  void main() {
    #include <logdepthbuf_fragment>
    vec3 normal = normalize(vNormal);
    vec3 toEye = normalize(vToEye);
    float sunHeight = dot(normal, uSun);
    float eyeHeight = max(dot(normal, toEye), 0.07);
    float airGlow = max(uAir.r, max(uAir.g, uAir.b));

    // Air bends light a little way past the edge of day
    float day = max(0.0, (sunHeight + airGlow * 0.08) / (1.0 + airGlow * 0.08));
    float shade = pow(day, uLimb) * pow(eyeHeight, uLimb - 1.0);
    float light = sunlight(vFromCentre);

    vec3 ground = mix(uColor, texture2D(uMap, vUv).rgb, uHasMap);
    vec3 color = ground * 2.1 * shade * light;

    #ifdef EARTH
      vec3 masks = texture2D(uMasks, vUv).rgb;
      vec3 halfway = normalize(uSun + toEye);
      float glint = pow(max(dot(normal, halfway), 0.0), 160.0) * masks.g * 0.35;
      color = ground * 1.7 * shade * light + vec3(1.0, 0.92, 0.8) * glint * light * step(0.0, sunHeight);
      color = mix(color, vec3(0.86) * shade * light, masks.b * 0.92);
      float night = 1.0 - smoothstep(-0.16, 0.02, sunHeight);
      color += vec3(1.0, 0.72, 0.38) * masks.r * night * 0.8 * (1.0 - masks.b * 0.7);
    #endif

    float rim = pow(1.0 - eyeHeight, 3.0);
    color += uAir * rim * day * light * 0.9;
    color += ground * uNight;
    gl_FragColor = vec4(color, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const blank = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
blank.needsUpdate = true;

export function createWorldMaterial(kind: 'plain' | 'earth' | 'ringed'): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    defines: kind === 'earth' ? { EARTH: '' } : kind === 'ringed' ? { RINGED: '' } : {},
    uniforms: {
      uTurn: { value: new THREE.Matrix3() },
      uShape: { value: new THREE.Vector3(1, 1, 1) },
      uMap: { value: blank }, uHasMap: { value: 0 }, uColor: { value: new THREE.Color(0.3, 0.3, 0.3) },
      uSun: { value: new THREE.Vector3(1, 0, 0) }, uSunAngle: { value: 0.0046 },
      uLimb: { value: 0.6 }, uAir: { value: new THREE.Color(0, 0, 0) },
      uShadows: { value: Array.from({ length: MAX_SHADOWS }, () => new THREE.Vector4()) }, uShadowCount: { value: 0 },
      uNight: { value: 0.004 },
      ...(kind === 'earth' && { uMasks: { value: blank } }),
      ...(kind === 'ringed' && { uRings: { value: blank }, uRingNormal: { value: new THREE.Vector3(0, 1, 0) }, uRingSpan: { value: new THREE.Vector2(1, 2) } }),
    },
  });
}
