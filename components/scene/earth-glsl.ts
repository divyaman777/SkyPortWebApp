/**
 * earth-glsl.ts
 *
 * The shaders of the photoreal Earth and its air. Kept apart from the scene
 * because the start picture (components/start/start-earth.ts) draws with them before
 * Three.js has loaded: with one source, the globe can take over unnoticed.
 */

import type { Quality } from '@/lib/view-store';
import { ATMOSPHERE_GLSL } from './atmosphere-glsl';

export const SCATTER_STEPS: Record<Quality, number> = { high: 10, low: 6 };
export const DETAIL_OCTAVES: Record<Quality, number> = { high: 5, low: 3 };
/** The limb is all air, so it takes finer steps than the ground below it. */
export const LIMB_EXTRA_STEPS = 4;
/** Exaggerated height of the atmosphere and aurora in the whole-globe view. */
export const GLOBE_VIEW_THICKNESS = 2.6;
export const SHELL_HEIGHT = 0.037; // 118 km: above both the air and the airglow
/** Brightness of the picture when looking at the whole Earth. */
export const OVERVIEW_EXPOSURE = 0.85;

export const WORLD_VERTEX = /* glsl */ `
  varying vec3 vWorldPosition;
  varying vec3 vGround; // on the unit sphere, turning with the Earth
  varying vec2 vUv;
  void main() {
    vUv = uv;
    vGround = normalize(position);
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorldPosition = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const DETAIL_GLSL = /* glsl */ `
  float hash(vec3 p) {
    p = fract(p * vec3(0.1031, 0.1030, 0.0973));
    p += dot(p, p.yxz + 33.33);
    return fract((p.x + p.y) * p.z);
  }

  float valueNoise(vec3 p) {
    vec3 cell = floor(p);
    vec3 f = p - cell;
    f = f * f * (3.0 - 2.0 * f);
    vec2 e = vec2(0.0, 1.0);
    return mix(
      mix(mix(hash(cell), hash(cell + e.yxx), f.x), mix(hash(cell + e.xyx), hash(cell + e.yyx), f.x), f.y),
      mix(mix(hash(cell + e.xxy), hash(cell + e.yxy), f.x), mix(hash(cell + e.xyy), hash(cell + e.yyy), f.x), f.y),
      f.z);
  }

  /** Structure from ~60 km down to ~2 km, about -0.5 to 0.5. Octaves finer than a pixel fade out. */
  float fineDetail(vec3 p, float pixel) {
    float frequency = 110.0;
    float weight = 0.5;
    float sum = 0.0;
    for (int i = 0; i < DETAIL_OCTAVES; i++) {
      float visible = 1.0 - smoothstep(0.12, 0.45, pixel * frequency);
      if (visible > 0.0) sum += weight * visible * (valueNoise(p * frequency) - 0.5);
      frequency *= 2.13;
      weight *= 0.6;
    }
    return sum;
  }
`;

export const SURFACE_FRAGMENT = /* glsl */ `
  uniform sampler2D uDay;
  uniform sampler2D uMasks;      // R = city lights, G = water, B = fallback clouds
  uniform sampler2D uLiveClouds;
  uniform float uLiveCloudBlend;
  uniform float uReady;
  uniform vec3 uMoonlight;       // towards the Moon, length = brightness
  uniform vec3 uSunOnGround;     // the Sun's direction in the turning Earth's own axes
  uniform float uNightVision;    // the eye adapts when it is close to the dark side
  varying vec3 vWorldPosition;
  varying vec3 vGround;
  varying vec2 vUv;

  ${ATMOSPHERE_GLSL}
  ${DETAIL_GLSL}

  const float CLOUD_SHADOW_REACH = 0.0016; // cloud height / Earth radius
  const vec3 CITY_LIGHT = vec3(1.0, 0.72, 0.38);
  const vec3 MOONLIGHT = vec3(0.055, 0.075, 0.12);

  float cloudsAt(vec2 uv) {
    return mix(texture2D(uMasks, uv).b, texture2D(uLiveClouds, uv).r, uLiveCloudBlend);
  }

  void main() {
    vec3 normal = normalize(vWorldPosition);
    vec3 fromEye = vWorldPosition - cameraPosition;
    float eyeDistance = length(fromEye);
    vec3 dir = fromEye / eyeDistance;
    float sunHeight = dot(normal, uSunDirection);

    vec4 masks = texture2D(uMasks, vUv);
    vec3 ground = texture2D(uDay, vUv).rgb;
    float clouds = cloudsAt(vUv);

    // Close up, the maps run out of pixels; break up their blur with noise
    float pixel = length(fwidth(vGround));
    float closeness = 1.0 - smoothstep(0.0012, 0.006, pixel);
    float grain = 0.0;
    float relief = 0.0;
    if (closeness > 0.0) {
      grain = fineDetail(vGround, pixel) * closeness;
      // Bumps catch the light on their sunward side
      vec3 sunward = uSunOnGround - vGround * dot(uSunOnGround, vGround);
      relief = grain - fineDetail(vGround + sunward * 0.0022, pixel) * closeness;
    }
    float eroded = smoothstep(0.1, 0.72, clouds + 1.5 * grain * smoothstep(0.02, 0.2, clouds));
    clouds = mix(clouds, eroded, closeness);
    ground *= 1.0 + (0.9 * grain + 0.8 * relief) * (1.0 - masks.g);
    vec3 cloudColor = vec3(0.8) * (1.0 + closeness * (0.35 * clouds - 0.35) + 0.5 * grain + 1.5 * relief);

    // Clouds cast their shadow away from the Sun
    float cosLat = max(0.05, length(normal.xz));
    vec3 east = vec3(normal.z, 0.0, -normal.x) / cosLat;
    vec3 north = cross(normal, east);
    vec2 towardsSun = vec2(dot(uSunDirection, east) / cosLat, dot(uSunDirection, north) * 2.0) / (2.0 * PI);
    float shadow = cloudsAt(vUv + towardsSun * CLOUD_SHADOW_REACH / max(0.2, sunHeight));

    // Direct sunlight, reddened by the air it crossed, plus light from the sky
    vec3 sunlight = SUN_POWER * sunTransmittance(vWorldPosition);
    float direct = max(0.0, sunHeight);
    vec3 skylight = vec3(0.10, 0.16, 0.26) * smoothstep(-0.12, 0.35, sunHeight);
    vec3 onGround = sunlight * direct * (1.0 - 0.55 * shadow) + skylight;
    vec3 onClouds = sunlight * smoothstep(-0.03, 1.0, sunHeight) + skylight;

    vec3 radiance = ground / PI * onGround;

    // Sun glint: a wind-roughened sea mirrors the Sun into a broad patch
    float water = masks.g;
    vec3 halfway = normalize(uSunDirection - dir);
    float facing = max(0.0, dot(normal, halfway));
    float fresnel = 0.02 + 0.98 * pow(1.0 - max(0.0, dot(-dir, halfway)), 5.0);
    float glint = (0.9 * pow(facing, 90.0) + 3.0 * pow(facing, 700.0)) * max(0.3, 1.0 + 2.5 * grain);
    radiance += sunlight * water * fresnel * glint * smoothstep(0.0, 0.1, sunHeight);

    radiance = mix(radiance, cloudColor / PI * onClouds, clouds);

    // City lights come on as the Sun sets, dimmed by cloud cover
    float night = 1.0 - smoothstep(-0.14, 0.02, sunHeight);
    float streets = mix(1.0, clamp(0.5 + 7.0 * grain, 0.0, 3.0), closeness);
    float cities = pow(max(0.0, masks.r - 0.06), 1.5) * 3.2 * streets * (1.0 - 0.8 * clouds)
      * smoothstep(0.0, 0.06, eyeDistance); // standing among them, the map's glow is all blur
    vec3 albedo = mix(ground, cloudColor, clouds);
    vec3 moonlit = albedo * MOONLIGHT * (max(0.0, dot(normal, uMoonlight)) + 0.06);
    radiance += (CITY_LIGHT * cities + moonlit * uNightVision) * night;

    vec3 transmittance;
    vec3 haze = scatterAlong(cameraPosition, dir, eyeDistance, transmittance);
    gl_FragColor = vec4((radiance * transmittance + haze) * uReady, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export const ATMOSPHERE_FRAGMENT = /* glsl */ `
  uniform float uNightVision;
  varying vec3 vWorldPosition;
  ${ATMOSPHERE_GLSL}

  const float AIRGLOW_ALTITUDE = 0.0298; // 95 km
  const float AIRGLOW_WIDTH = 0.0025;    // 8 km
  const vec3 AIRGLOW = vec3(0.028, 0.05, 0.022);

  /** The faint green shell astronauts see along the night horizon. */
  vec3 airglowAlong(vec3 dir) {
    float ahead = -dot(cameraPosition, dir);
    if (ahead < 0.0) return vec3(0.0);
    vec3 closest = cameraPosition + dir * ahead;
    float radius = length(closest);
    float offset = ((radius - EARTH_R) / uThickness - AIRGLOW_ALTITUDE) / AIRGLOW_WIDTH;
    float shell = exp(-offset * offset) + 0.05 * (1.0 - smoothstep(-1.0, 0.5, offset));
    float night = 1.0 - smoothstep(-0.25, 0.0, dot(closest / radius, uSunDirection));
    return AIRGLOW * shell * night;
  }

  void main() {
    vec3 dir = normalize(vWorldPosition - cameraPosition);
    vec3 transmittance;
    vec3 glow = scatterAlong(cameraPosition, dir, 1e9, transmittance);
    glow += airglowAlong(dir) * uNightVision;
    gl_FragColor = vec4(glow, 1.0 - dot(transmittance, vec3(1.0 / 3.0)));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;
