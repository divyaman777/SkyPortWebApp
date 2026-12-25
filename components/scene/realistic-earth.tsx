'use client';

/**
 * The photoreal Earth: NASA day and night maps, today's clouds, Sun glint on
 * water and a scattering atmosphere, all lit from the Sun's true direction.
 */

import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { loadEarthMaps, loadLiveClouds } from '@/lib/earth-textures';
import { getGMST } from '@/lib/satellite-engine';
import { getFrameDate } from '@/lib/sim-clock';
import { setLiveCloudDate, useView } from '@/lib/view-store';
import { ATMOSPHERE_GLSL } from './atmosphere-glsl';
import { frameState } from './frame-state';

const SCATTER_STEPS = { high: 10, low: 6 };
const DETAIL_OCTAVES = { high: 5, low: 3 };
const POLE = new THREE.Vector3(0, 1, 0);
const CLOUD_FADE_SECONDS = 1.5;

const WORLD_VERTEX = /* glsl */ `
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

const SURFACE_FRAGMENT = /* glsl */ `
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

const ATMOSPHERE_FRAGMENT = /* glsl */ `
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

const lightUniforms = () => ({
  uSunDirection: { value: frameState.sunDirection },
  uThickness: { value: 1 },
  uNightVision: { value: 1 },
});

const DARK_ADAPTED = 3;

/** How sensitive the eye is: 1 far away, more when low over the night side. */
function nightVision(camera: THREE.Camera): number {
  const distance = camera.position.length();
  const isClose = 1 - THREE.MathUtils.smoothstep(distance, 2.3, 4);
  const isNight = 1 - THREE.MathUtils.smoothstep(camera.position.dot(frameState.sunDirection) / distance, -0.35, 0);
  return THREE.MathUtils.lerp(1, DARK_ADAPTED, isClose * isNight);
}

function emptyTexture(): THREE.DataTexture {
  const texture = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
  texture.needsUpdate = true;
  return texture;
}

/** Lives inside the rotating Earth group. */
export function EarthSurface() {
  const { quality } = useView();
  const material = useMemo(() => new THREE.ShaderMaterial({
    vertexShader: WORLD_VERTEX,
    fragmentShader: SURFACE_FRAGMENT,
    defines: { SCATTER_STEPS: SCATTER_STEPS[quality], DETAIL_OCTAVES: DETAIL_OCTAVES[quality] },
    uniforms: {
      ...lightUniforms(),
      uDay: { value: emptyTexture() },
      uMasks: { value: emptyTexture() },
      uLiveClouds: { value: emptyTexture() },
      uLiveCloudBlend: { value: 0 },
      uReady: { value: 0 },
      uMoonlight: { value: frameState.moonlight },
      uSunOnGround: { value: new THREE.Vector3() },
    },
  }), [quality]);

  const cloudsLoaded = useRef(false);

  useEffect(() => {
    let cancelled = false;
    const owned: THREE.Texture[] = [];
    const { uniforms } = material;
    const replace = (name: string, texture: THREE.Texture) => {
      owned.push(texture);
      uniforms[name].value = texture;
    };

    loadEarthMaps(quality, maps => {
      if (cancelled) return;
      replace('uDay', maps.day);
      replace('uMasks', maps.masks);
    }).catch(err => console.warn('[SKYPORT] Earth maps failed to load:', err));

    loadLiveClouds().then(clouds => {
      if (cancelled || !clouds) return;
      replace('uLiveClouds', clouds.texture);
      cloudsLoaded.current = true;
      setLiveCloudDate(clouds.date);
    });

    return () => {
      cancelled = true;
      cloudsLoaded.current = false;
      owned.forEach(texture => texture.dispose());
      material.dispose();
    };
  }, [material, quality]);

  useFrame(({ camera }, delta) => {
    const { uniforms } = material;
    uniforms.uThickness.value = frameState.atmosphereThickness;
    uniforms.uNightVision.value = nightVision(camera);
    uniforms.uSunOnGround.value.copy(frameState.sunDirection).applyAxisAngle(POLE, -getGMST(getFrameDate()));
    const mapsReady = uniforms.uDay.value.image.width > 1;
    if (mapsReady) uniforms.uReady.value = Math.min(1, uniforms.uReady.value + delta);
    if (cloudsLoaded.current) {
      uniforms.uLiveCloudBlend.value = Math.min(1, uniforms.uLiveCloudBlend.value + delta / CLOUD_FADE_SECONDS);
    }
  });

  const [columns, rows] = quality === 'high' ? [360, 180] : [180, 90];
  return (
    <mesh material={material}>
      <sphereGeometry args={[2, columns, rows]} />
    </mesh>
  );
}

const SHELL_HEIGHT = 0.037; // 118 km: above both the air and the airglow

/** The glowing limb. Sits outside the rotating group: air has no features. */
export function Atmosphere() {
  const { quality } = useView();
  const mesh = useRef<THREE.Mesh>(null);
  const material = useMemo(() => new THREE.ShaderMaterial({
    vertexShader: WORLD_VERTEX,
    fragmentShader: ATMOSPHERE_FRAGMENT,
    defines: { SCATTER_STEPS: SCATTER_STEPS[quality] + 4 },
    uniforms: lightUniforms(),
    side: THREE.BackSide,
    transparent: true,
    depthWrite: false,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
  }), [quality]);
  useEffect(() => () => material.dispose(), [material]);

  useFrame(({ camera }) => {
    const thickness = frameState.atmosphereThickness;
    material.uniforms.uThickness.value = thickness;
    material.uniforms.uNightVision.value = nightVision(camera);
    mesh.current?.scale.setScalar(2 + SHELL_HEIGHT * thickness);
  });

  return (
    <mesh ref={mesh} material={material} renderOrder={1} raycast={() => null}>
      <sphereGeometry args={[1, 192, 96]} />
    </mesh>
  );
}
