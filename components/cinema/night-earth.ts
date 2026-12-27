/**
 * night-earth.ts
 *
 * The Earth at night from orbit: the real lights of its towns as the Suomi NPP
 * satellite photographed them (NASA Black Marble, 500 m to a pixel), under the
 * last light of the Sun, the airglow and the stars of that moment.
 *
 * Units: Earth radius 2, on Earth's scene axes, as the air's shader wants them.
 */

import * as THREE from 'three';
import { ATMOSPHERE_FRAGMENT, SHELL_HEIGHT, WORLD_VERTEX } from '@/components/scene/earth-glsl';
import { ATMOSPHERE_GLSL } from '@/components/scene/atmosphere-glsl';
import { eciToSceneAxes, j2000ToEci, sunPosition, type Vec3 } from '@/lib/frames';
import { getGMST } from '@/lib/satellite-engine';
import { createStars } from './stars';

const EARTH_R = 2;
const AIR_STEPS = 16;

const LIGHTS_URL = 'https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi?SERVICE=WMS&REQUEST=GetMap&VERSION=1.3.0&LAYERS=VIIRS_Black_Marble&STYLES=&CRS=EPSG:4326&FORMAT=image/jpeg&TIME=2016-01-01';

interface Area { south: number; north: number; west: number; east: number }

/** @param reach degrees north and south; as many km east and west */
function areaAround(lat: number, lon: number, reach: number): Area {
  const [south, north] = [Math.max(-90, lat - reach), Math.min(90, lat + reach)];
  const wide = Math.min(180, reach / Math.max(0.15, Math.cos(THREE.MathUtils.degToRad(Math.min(80, Math.abs(lat) + reach * 0.3)))));
  return { south, north, west: lon - wide, east: lon + wide };
}

/** The map service ends at the date line: what lies beyond is another picture. */
function splitAtDateLine({ south, north, west, east }: Area): Area[] {
  if (west < -180) return [{ south, north, west: west + 360, east: 180 }, { south, north, west: -180, east }];
  if (east > 180) return [{ south, north, west, east: 180 }, { south, north, west: -180, east: east - 360 }];
  return [{ south, north, west, east }];
}

const SURFACE = /* glsl */ `
  uniform sampler2D uLights;
  uniform float uCities;
  uniform float uIsMask;     // the site's own coarse map of lights, in place of a photo
  uniform float uEdge;       // 1 = fades out at its edges, where a coarser one lies below
  varying vec3 vWorldPosition;
  varying vec2 vUv;
  ${ATMOSPHERE_GLSL}
  void main() {
    vec3 fromEye = vWorldPosition - cameraPosition;
    float eyeDistance = length(fromEye);
    vec3 dir = fromEye / eyeDistance;
    vec3 photo = texture2D(uLights, vUv).rgb;
    photo = mix(photo, vec3(1.0, 0.8, 0.35) * photo.r * 0.8, uIsMask);
    float brightness = max(photo.r, photo.g);
    // The lamps in it are yellow or white; the bluish rest is land in moonlight
    float lamps = smoothstep(0.03, 0.2, photo.r - 0.55 * photo.b);
    vec3 land = photo * (1.0 - lamps) * vec3(0.5, 0.62, 0.8) * (1.0 - uIsMask);
    // The photo ends at white: how bright the heart of a large town is shows in how much light lies around it
    float around = max(textureLod(uLights, vUv, 5.0).r, 0.0);
    float power = 0.1 * brightness + 0.42 * brightness * brightness * brightness * (0.5 + 1.1 * around);
    vec3 glow = mix(vec3(1.0, 0.47, 0.13), vec3(1.0, 0.72, 0.4), smoothstep(0.2, 1.0, brightness * (0.6 + 0.6 * around)));
    vec3 radiance = land + glow * lamps * power * uCities;
    vec3 transmittance;
    vec3 haze = scatterAlong(cameraPosition, dir, eyeDistance, transmittance);
    vec2 rim = min(vUv, 1.0 - vUv);
    float shown = mix(1.0, smoothstep(0.0, 0.08, min(rim.x, rim.y)), uEdge);
    gl_FragColor = vec4(radiance * transmittance + haze, shown);
  }
`;

/** Part of the globe, turning with it. */
function patchOf({ south, north, west, east }: Area, height: number): THREE.SphereGeometry {
  const rad = THREE.MathUtils.degToRad;
  // Three.js counts its longitudes from -x, and its latitudes from the north pole
  return new THREE.SphereGeometry(EARTH_R + height, 160, 160, rad(west + 180), rad(east - west), rad(90 - north), rad(north - south));
}

const PATIENCE_MS = 20_000;

async function loadLights({ south, north, west, east }: Area, pixels: number): Promise<THREE.Texture> {
  const [wide, high] = [east - west, north - south];
  const scale = pixels / Math.max(wide, high);
  const url = `${LIGHTS_URL}&BBOX=${south},${west},${north},${east}&WIDTH=${Math.round(wide * scale)}&HEIGHT=${Math.round(high * scale)}`;
  const response = await fetch(url, { signal: AbortSignal.timeout(PATIENCE_MS) });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const file = URL.createObjectURL(await response.blob());
  try {
    return await new THREE.TextureLoader().loadAsync(file);
  } finally {
    URL.revokeObjectURL(file);
  }
}

/** A square of lights around a city: degrees each way, and pixels across. */
export interface Detail { reach: number; pixels: number }
/** For a camera a few hundred kilometres up. The coarsest first. */
export const FROM_ORBIT: Detail[] = [{ reach: 26, pixels: 3072 }, { reach: 6.5, pixels: 2912 }];

const WHOLE_EARTH: Area = { south: -90, north: 90, west: -180, east: 180 };
const COARSE_LIGHTS = '/textures/earth-masks-4k.jpg';
const CITY_POWER = 5;
const STAR_POWER = 2.4;

export interface NightEarthOrder {
  /** Maps are only ever asked for a listed city, never for where the visitor is. */
  city: { lat: number; lon: number };
  /** False if the picture must not give the place away. */
  hasLights: boolean;
  catalogue: Float32Array;
  at: Date;
  gl: THREE.WebGLRenderer;
  details?: Detail[];
}

export class NightEarth {
  readonly sky = new THREE.Scene();
  readonly ground = new THREE.Scene();
  private readonly turning = new THREE.Group();
  private readonly air: THREE.ShaderMaterial;
  private readonly surfaces: THREE.ShaderMaterial[] = [];
  private readonly sun = new THREE.Vector3(1, 0, 0);

  private constructor(stars: THREE.Points) {
    this.sky.add(stars);
    this.air = new THREE.ShaderMaterial({
      vertexShader: WORLD_VERTEX, fragmentShader: ATMOSPHERE_FRAGMENT, defines: { SCATTER_STEPS: AIR_STEPS + 8 },
      uniforms: { uSunDirection: { value: this.sun }, uThickness: { value: 1 }, uNightVision: { value: 2 } },
      side: THREE.BackSide, transparent: true, depthWrite: false,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    });
    const shell = new THREE.Mesh(new THREE.SphereGeometry(EARTH_R + SHELL_HEIGHT, 256, 128), this.air);
    shell.renderOrder = 2;
    shell.frustumCulled = false;
    this.ground.add(this.turning, shell);
  }

  static async open({ city, hasLights, catalogue, at, gl, details = FROM_ORBIT }: NightEarthOrder): Promise<NightEarth> {
    const earth = new NightEarth(createStars(catalogue, v => eciToSceneAxes(j2000ToEci(v, at)), 5, STAR_POWER));
    const parts = details.flatMap(({ reach, pixels }, k) => splitAtDateLine(areaAround(city.lat, city.lon, reach)).map(area => ({ area, pixels, level: k + 1 })));
    earth.addPatch(WHOLE_EARTH, 0, await new THREE.TextureLoader().loadAsync(COARSE_LIGHTS), hasLights, gl);
    if (hasLights) {
      await Promise.all(parts.map(async ({ area, pixels, level }) => {
        try {
          earth.addPatch(area, level, await loadLights(area, Math.min(pixels, gl.capabilities.maxTextureSize)), true, gl);
        } catch (err) {
          console.warn('[SKYPORT] The picture shows a coarser map of the city lights:', err);
        }
      }));
    }
    earth.setDate(at);
    return earth;
  }

  private addPatch(area: Area, level: number, lights: THREE.Texture, isLit: boolean, gl: THREE.WebGLRenderer): void {
    lights.colorSpace = level === 0 ? THREE.NoColorSpace : THREE.SRGBColorSpace;
    lights.anisotropy = gl.capabilities.getMaxAnisotropy();
    const material = new THREE.ShaderMaterial({
      vertexShader: WORLD_VERTEX, fragmentShader: SURFACE, defines: { SCATTER_STEPS: AIR_STEPS }, transparent: level > 0,
      uniforms: {
        uSunDirection: { value: this.sun }, uThickness: { value: 1 }, uLights: { value: lights }, uCities: { value: isLit ? CITY_POWER : 0 },
        uIsMask: { value: level === 0 ? 1 : 0 }, uEdge: { value: level > 0 ? 1 : 0 },
      },
    });
    this.surfaces.push(material);
    const mesh = new THREE.Mesh(patchOf(area, level * 1e-5), material);
    mesh.renderOrder = level;
    mesh.frustumCulled = false;
    this.turning.add(mesh);
  }

  setDate(at: Date): void {
    this.sun.set(...eciToSceneAxes(sunPosition(at) as Vec3)).normalize();
    this.turning.rotation.y = getGMST(at);
  }

  get sunDirection(): THREE.Vector3 {
    return this.sun;
  }

  /** @param camera on Earth's scene axes; it may be moved
   *  @param behind draws what stands between the sky and the Earth */
  draw(gl: THREE.WebGLRenderer, camera: THREE.PerspectiveCamera, behind?: () => void): void {
    const place = camera.position.clone();
    camera.position.set(0, 0, 0); // the stars are infinitely far away
    camera.updateMatrixWorld();
    gl.render(this.sky, camera);
    camera.position.copy(place);
    camera.updateMatrixWorld();
    behind?.();
    gl.clearDepth();
    gl.render(this.ground, camera);
  }

  close(): void {
    [this.sky, this.ground].forEach(scene => scene.traverse(part => {
      if (part instanceof THREE.Mesh || part instanceof THREE.Points) {
        part.geometry.dispose();
        (part.material as THREE.Material).dispose();
      }
    }));
    this.surfaces.forEach(({ uniforms }) => uniforms.uLights.value.dispose());
  }
}
